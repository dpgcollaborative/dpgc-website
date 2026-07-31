import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const build = spawnSync(process.execPath, ['scripts/build-site.mjs', 'all'], {
  cwd: root,
  encoding: 'utf8',
});

if (build.status !== 0) {
  process.stderr.write(build.stderr);
  process.exit(build.status || 1);
}

const outputDir = path.join(root, 'dist', 'site');
const proposalDir = path.join(outputDir, 'proposal');

async function assertFile(filename) {
  await access(filename);
}

async function assertMissing(filename) {
  try {
    await access(filename);
    throw new Error(`Expected ${filename} to be absent.`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function collectHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtml(entryPath));
    if (entry.isFile() && entry.name.endsWith('.html')) files.push(entryPath);
  }
  return files;
}

async function checkLocalReferences(filename, siteRoot) {
  const html = await readFile(filename, 'utf8');
  const references = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  if (new Set(ids).size !== ids.length) {
    throw new Error(`Duplicate id in ${filename}.`);
  }

  for (const reference of references) {
    if (/^(?:https?:|mailto:|tel:|data:)/.test(reference)) continue;
    const [pathname, hash] = reference.split('#');
    const target = !pathname
      ? filename
      : pathname.startsWith('/')
      ? path.join(siteRoot, pathname)
      : path.resolve(path.dirname(filename), pathname);
    await assertFile(target);
    if (hash && target.endsWith('.html')) {
      const targetHtml = target === filename ? html : await readFile(target, 'utf8');
      if (!targetHtml.includes(`id="${decodeURIComponent(hash)}"`)) {
        throw new Error(`Missing hash target for ${reference} in ${filename}.`);
      }
    }
  }

  if (html.includes('<!-- proposal:')) {
    throw new Error(`Unprocessed proposal marker in ${filename}.`);
  }
}

await assertMissing(path.join(outputDir, 'procurement.html'));
await assertMissing(path.join(outputDir, 'partners.html'));
await assertMissing(path.join(outputDir, 'case-studies.html'));
await assertFile(path.join(proposalDir, 'procurement.html'));
await assertFile(path.join(proposalDir, 'partners.html'));
await assertFile(path.join(proposalDir, 'case-studies.html'));

const currentHome = await readFile(path.join(outputDir, 'index.html'), 'utf8');
const proposalHome = await readFile(path.join(proposalDir, 'index.html'), 'utf8');
if (currentHome.includes('procurement.html')
  || currentHome.includes('partners.html')
  || currentHome.includes('case-studies.html')) {
  throw new Error('Current build exposes proposal-only pages.');
}
if (!proposalHome.includes('procurement.html')
  || !proposalHome.includes('partners.html')
  || !proposalHome.includes('case-studies.html')) {
  throw new Error('Proposal build is missing proposal-only navigation.');
}
if (!proposalHome.includes('name="robots" content="noindex,nofollow"')) {
  throw new Error('Proposal homepage is missing noindex metadata.');
}
if (currentHome.includes('name="robots" content="noindex,nofollow"')) {
  throw new Error('Current homepage should remain indexable.');
}

const emittedHtml = await collectHtml(outputDir);
const currentPages = emittedHtml
  .filter((filename) => !filename.startsWith(proposalDir))
  .map((filename) => path.relative(outputDir, filename))
  .sort();
const proposalPages = emittedHtml
  .filter((filename) => filename.startsWith(proposalDir))
  .map((filename) => path.relative(proposalDir, filename))
  .sort();
if (currentPages.join(',') !== 'index.html,journey.html') {
  throw new Error(`Unexpected current routes: ${currentPages.join(', ')}`);
}
if (proposalPages.join(',') !== 'case-studies.html,index.html,journey.html,partners.html,procurement.html') {
  throw new Error(`Unexpected proposal routes: ${proposalPages.join(', ')}`);
}

const procurement = await readFile(path.join(proposalDir, 'procurement.html'), 'utf8');
const partners = await readFile(path.join(proposalDir, 'partners.html'), 'utf8');
const caseStudies = await readFile(path.join(proposalDir, 'case-studies.html'), 'utf8');
if (!procurement.includes('<h1>Delivery guide</h1>')) {
  throw new Error('Delivery guide page must use the Delivery guide title.');
}
if ((procurement.match(/class="delivery-stage-tab/g) || []).length !== 5) {
  throw new Error('Delivery guide must contain five stage tabs.');
}
if ((procurement.match(/data-delivery-stage-panel="/g) || []).length !== 5) {
  throw new Error('Delivery guide must contain five stage panels.');
}
for (const requiredText of ['Government activities', 'Collaborative support', 'Stage outcome']) {
  if (!procurement.includes(requiredText)) {
    throw new Error(`Delivery guide is missing the ${requiredText} region.`);
  }
}
if (!procurement.includes('data-delivery-stage-panel="implement"')
  || !procurement.includes('Complete analysis and design')
  || !procurement.includes('People &amp; organisation guidance')) {
  throw new Error('Delivery guide must restore the methodology overview for the Implement stage.');
}
if (procurement.includes('<details class="stage"')) {
  throw new Error('Delivery guide should use the overview layout, not the accordion roadmap.');
}
if ((partners.match(/<article class="partner-card"/g) || []).length !== 8) {
  throw new Error('Partner directory must contain eight listings.');
}
const fictionalPartnerNames = [
  'Northstar Civic Labs',
  'Bluehaven Digital Services',
  'Meridian Health Commons',
  'Openfield Data Cooperative',
  'CivicBridge Payments Lab',
  'Archipelago Systems',
  'PublicStack Foundation',
  'Atlas Government Technology',
];
for (const name of fictionalPartnerNames) {
  if (!partners.includes(`<h3 class="partner-name">${name}</h3>`)) {
    throw new Error(`Missing fictional partner name: ${name}`);
  }
}
const replacedPartnerNames = [
  'HISP Centre',
  'Beyond Essential Systems',
  'Jembi Health Systems',
  'Ona',
  'OpenG2P Implementation Hub',
  'Newlogic',
  'eGovernments Foundation',
  'Thoughtworks Public Sector',
];
for (const name of replacedPartnerNames) {
  if (partners.includes(`<h3 class="partner-name">${name}</h3>`)) {
    throw new Error(`Real partner name remains in the proposal directory: ${name}`);
  }
}
if ((partners.match(/<aside class="concept-note"/g) || []).length !== 1) {
  throw new Error('Partner proposal must contain one concept banner.');
}
if ((partners.match(/<b>Base<\/b>/g) || []).length !== 8
  || (partners.match(/<b>Experience<\/b>/g) || []).length !== 8) {
  throw new Error('Partner cards must use normal Base and Experience labels.');
}
const partnerMainAndFooter = partners.match(/<main id="content">[\s\S]*?<\/footer>/)?.[0] || '';
if (/\b(?:illustrative|fictional|example|proposal|claimed)\b/i.test(partnerMainAndFooter)) {
  throw new Error('Proposal qualifiers must appear only in the top concept banner.');
}
if (partners.includes('class="card-status"') || partners.includes('class="status-pill"')) {
  throw new Error('Partner cards and page header must not repeat proposal status labels.');
}
if ((caseStudies.match(/<article class="case-study"/g) || []).length !== 2) {
  throw new Error('Country case studies page must contain two studies.');
}
for (const country of ['Tembala', 'Navira']) {
  if (!caseStudies.includes(country)) {
    throw new Error(`Missing fictional case-study country: ${country}`);
  }
}
for (const country of ['Sri Lanka', 'Philippines']) {
  if (caseStudies.includes(country)) {
    throw new Error(`Real country remains in the proposal case studies: ${country}`);
  }
}
if ((caseStudies.match(/<aside class="concept-note"/g) || []).length !== 1) {
  throw new Error('Country case studies proposal must contain one concept banner.');
}
const caseMainAndFooter = caseStudies.match(/<main id="content">[\s\S]*?<\/footer>/)?.[0] || '';
if (/\b(?:illustrative|fictional|example|proposal|claimed)\b/i.test(caseMainAndFooter)) {
  throw new Error('Case-study qualifiers must appear only in the top concept banner.');
}
if ((procurement.match(/href="case-studies\.html"/g) || []).length < 4) {
  throw new Error('Delivery guide must link its case-study resources to the case studies page.');
}

const sourceBase = await readFile(path.join(root, 'site', 'assets', 'css', 'base.css'), 'utf8');
for (const sourcePage of ['index.html', 'journey.html']) {
  const sourceHtml = await readFile(path.join(root, 'site', sourcePage), 'utf8');
  if (sourceHtml.includes('<!-- proposal:start -->') && !sourceHtml.includes('data-proposal-only')) {
    throw new Error(`Source preview page is missing proposal-only guards: ${sourcePage}.`);
  }
}
if (!sourceBase.includes('html:not([data-site-variant="proposal"]) [data-proposal-only]')) {
  throw new Error('Base styles must hide proposal-only blocks in direct source previews.');
}

for (const filename of emittedHtml) {
  const siteRoot = filename.startsWith(proposalDir) ? proposalDir : outputDir;
  await checkLocalReferences(filename, siteRoot);
  const html = await readFile(filename, 'utf8');
  if (!html.includes('https://dpgcollaborative.org/assets/img/og.png')) {
    throw new Error(`Page is missing the custom-domain social image URL: ${filename}`);
  }
  if (filename.startsWith(proposalDir)) {
    if (!html.includes('name="robots" content="noindex,nofollow"')) {
      throw new Error(`Proposal page is missing noindex metadata: ${filename}`);
    }
  }
}

const sitesBuild = spawnSync(process.execPath, ['scripts/build-sites-preview.mjs'], {
  cwd: root,
  encoding: 'utf8',
});
if (sitesBuild.status !== 0) {
  process.stderr.write(sitesBuild.stderr);
  process.exit(sitesBuild.status || 1);
}

const sitesWorkerPath = path.join(root, 'dist', 'server', 'index.js');
await assertMissing(path.join(root, 'dist', 'client', 'procurement.html'));
await assertMissing(path.join(root, 'dist', 'client', 'partners.html'));
await assertMissing(path.join(root, 'dist', 'client', 'case-studies.html'));
await assertFile(path.join(root, 'dist', 'client', 'proposal', 'procurement.html'));
await assertFile(path.join(root, 'dist', 'client', 'proposal', 'partners.html'));
await assertFile(path.join(root, 'dist', 'client', 'proposal', 'case-studies.html'));
await assertFile(sitesWorkerPath);

const worker = (await import(pathToFileURL(sitesWorkerPath))).default;
let forwardedUrl = '';
const request = new Request('https://preview.example/proposal/partners.html');
const response = await worker.fetch(request, {
  ASSETS: {
    fetch(forwardedRequest) {
      forwardedUrl = forwardedRequest.url;
      return new Response('ok');
    },
  },
});
if (forwardedUrl !== request.url || response.status !== 200) {
  throw new Error('Sites worker did not forward the request to the static asset binding.');
}

console.log('Verified both variants, route boundaries, local references, and the Sites package.');

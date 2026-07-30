import { cp, mkdir, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'site');
const distDir = path.join(root, 'dist');
const pagesByVariant = {
  current: new Set(['index.html', 'journey.html']),
  proposal: new Set([
    'index.html',
    'journey.html',
    'case-studies.html',
    'procurement.html',
    'partners.html',
  ]),
};
const variants = new Set(['current', 'proposal', 'all']);

const requestedVariant = process.argv[2] || 'current';
if (!variants.has(requestedVariant)) {
  throw new Error(`Unknown site version "${requestedVariant}". Use current, proposal, or all.`);
}

const proposalBlock = /<!-- proposal:start -->([\s\S]*?)<!-- proposal:end -->/g;

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await htmlFiles(entryPath));
    } else if (entry.name.endsWith('.html')) {
      files.push(entryPath);
    }
  }

  return files;
}

function transformHtml(html, variant) {
  let transformed = html.replace(
    proposalBlock,
    variant === 'proposal' ? '$1' : '',
  );

  transformed = transformed
    .replace('<html lang="en">', `<html lang="en" data-site-variant="${variant}">`)
    .replaceAll(
      /href="([^"]*)" data-proposal-href="([^"]+)"/g,
      variant === 'proposal' ? 'href="$2"' : 'href="$1"',
    );

  if (variant === 'proposal' && !transformed.includes('name="robots"')) {
    transformed = transformed.replace(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<meta name="robots" content="noindex,nofollow">',
    );
  }

  return transformed;
}

async function buildVariant(variant, outputDir, { clean = true } = {}) {
  if (clean) {
    await rm(outputDir, { recursive: true, force: true });
  }
  await mkdir(outputDir, { recursive: true });
  await cp(sourceDir, outputDir, { recursive: true });

  for (const filename of await htmlFiles(outputDir)) {
    const relativeFilename = path.relative(outputDir, filename);
    if (!pagesByVariant[variant].has(relativeFilename)) {
      await unlink(filename);
      continue;
    }
    const html = await readFile(filename, 'utf8');
    await writeFile(filename, transformHtml(html, variant));
  }

  const robots = variant === 'proposal'
    ? 'User-agent: *\nDisallow: /\n'
    : 'User-agent: *\nAllow: /\n';
  await writeFile(path.join(outputDir, 'robots.txt'), robots);
}

if (requestedVariant === 'all') {
  const outputDir = path.join(distDir, 'site');
  await buildVariant('current', outputDir);
  await buildVariant('proposal', path.join(outputDir, 'proposal'));
  console.log('Built current site at dist/site and proposal site at dist/site/proposal.');
} else {
  const outputDir = path.join(distDir, requestedVariant);
  await buildVariant(requestedVariant, outputDir);
  console.log(`Built ${requestedVariant} site at dist/${requestedVariant}.`);
}

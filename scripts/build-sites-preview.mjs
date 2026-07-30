import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

await rm(distDir, { recursive: true, force: true });

const build = spawnSync(process.execPath, ['scripts/build-site.mjs', 'all'], {
  cwd: root,
  encoding: 'utf8',
});
if (build.status !== 0) {
  process.stderr.write(build.stderr);
  process.exit(build.status || 1);
}

await rename(path.join(distDir, 'site'), path.join(distDir, 'client'));
await mkdir(path.join(distDir, 'server'), { recursive: true });
await writeFile(
  path.join(distDir, 'server', 'index.js'),
  `export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
`,
);

console.log('Built the realistic site with its proposal preview for Sites at dist/client.');

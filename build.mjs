import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';

const common = { logLevel: 'error', bundle: true, target: 'es2022', legalComments: 'none', minify: true };

// Browser <script src>: one self-contained IIFE per page.
for (const name of ['tip', 't', 'proof', 'price', 'wow', 'profile', 'giveaway']) {
  await build({ ...common, entryPoints: [`src/pages/${name}.ts`], format: 'iife', outfile: `dist/x-${name}.js` });
}
// Helpers only (no DOM at module top level), for tests and other tools.
await build({ ...common, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.mjs' });
execFileSync('npx', ['tsc', '-p', 'tsconfig.build.json'], { stdio: 'inherit' });

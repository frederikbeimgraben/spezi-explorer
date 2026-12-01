/**
 * Bundle the runner and the compare script of the parity check (spec 000118) with esbuild from
 * frontend/node_modules, so that Node runs the TypeScript of the app without a new dependency.
 *
 * Usage: node build.mjs <out-dir> [--check-module <file>]
 * With --check-module, the imports of `spezi/check` take this file (a stub for a test).
 */
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const require = createRequire(join(root, 'frontend/package.json'));
const esbuild = require('esbuild');

const args = process.argv.slice(2);
const out = args[0];
const stubAt = args.indexOf('--check-module');
const stub = stubAt >= 0 ? resolve(args[stubAt + 1]) : null;
if (!out) {
  process.stderr.write('usage: node build.mjs <out-dir> [--check-module <file>]\n');
  process.exit(2);
}

const plugins = stub
  ? [
      {
        name: 'check-stub',
        setup(build) {
          build.onResolve({ filter: /\/spezi\/check$/ }, () => ({ path: stub }));
        },
      },
    ]
  : [];

await esbuild.build({
  entryPoints: [join(here, 'compare.ts'), join(here, 'runner.ts')],
  outdir: out,
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  logLevel: 'warning',
  absWorkingDir: root,
  nodePaths: [join(root, 'frontend/node_modules')],
  plugins,
});

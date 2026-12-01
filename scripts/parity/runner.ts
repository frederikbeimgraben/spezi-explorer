/**
 * The command line of the runner of the parity check (spec 000118). The runner itself is in
 * `frontend/src/testing/parity-runner.ts`, so that the unit tests use it too.
 *
 * Usage: node runner.cjs [--needed] <checkout>
 */
import { runApp } from '../../frontend/src/testing/parity-runner';

export { type AppResult, runApp } from '../../frontend/src/testing/parity-runner';

function main(argv: readonly string[]): void {
  const needed = argv.includes('--needed');
  const roots = argv.filter((a) => a !== '--needed');
  if (roots.length !== 1) {
    process.stderr.write('usage: node runner.cjs [--needed] <checkout>\n');
    process.exit(2);
  }
  process.stdout.write(`${JSON.stringify(runApp(roots[0], needed), null, 2)}\n`);
}

if (/runner\.[cm]?[jt]s$/.test(process.argv[1] ?? '')) main(process.argv.slice(2));

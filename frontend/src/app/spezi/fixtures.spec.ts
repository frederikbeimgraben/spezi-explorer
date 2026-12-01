/** The port of spezi on the test repositories of the parity check (spec 000118). */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { EXPECTED, materialize } from '../../testing/fixture-repo';
import { runApp } from '../../testing/parity-runner';
import type { Finding, Listed } from './api';

/** The result of spezi for a fixture, as `scripts/parity/run.sh --record` writes it. */
interface Expected {
  readonly check: { specs: number; upstream: number; errors: Finding[]; warnings: Finding[] };
  readonly list: Listed[];
}

const FIXTURES = join(__dirname, '../../testing/fixtures');
const NAMES = readdirSync(FIXTURES)
  .filter((n) => statSync(join(FIXTURES, n)).isDirectory())
  .sort();

describe('port', () => {
  let temp = '';
  beforeAll(() => {
    temp = mkdtempSync(join(tmpdir(), 'spezi-port-'));
  });
  afterAll(() => rmSync(temp, { recursive: true, force: true }));

  it.each(NAMES)('fixtureParity: the check and the list of %s agree with spezi (spec 000118)', (name) => {
    const want = JSON.parse(readFileSync(join(FIXTURES, name, EXPECTED), 'utf8')) as Expected;
    const dir = join(temp, name);
    mkdirSync(dir);
    materialize(join(FIXTURES, name), dir);
    for (const needed of [false, true]) {
      const got = runApp(dir, needed);
      expect(got.check).toEqual({
        specs: want.check.specs,
        upstream: want.check.upstream,
        errors: want.check.errors,
        warnings: want.check.warnings,
      });
      expect(got.list).toEqual(want.list);
    }
  });
});

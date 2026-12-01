/** The block with the rules for agents in `AGENTS.md` (kit rule 000079). A port of `agents.py`. */
import { row } from './index-text';
import { Spec, byKey } from './project';
import { escape, splitlines } from './py';

export const AGENTS = 'AGENTS.md';
export const BEGIN = '<!-- spezi:begin (written by spezi install, do not edit) -->';
const OLD_BEGIN = '<!-- specs:begin (written by specs check --write, do not edit) -->';
export const END = '<!-- spezi:end -->';
const BLOCK = new RegExp(`^(?:${escape(BEGIN)}|${escape(OLD_BEGIN)})\\n[\\s\\S]*?^${escape(END)}\\n?`, 'm');
const PREFIXES = new Set(['A', 'W']);
const MARKERS = new Map([
  [BEGIN, 'begin'],
  [OLD_BEGIN, 'begin'],
  [END, 'end'],
]);
const ORDER = ['begin', 'end'];
const PREAMBLE = [
  '## Rules for agents',
  '',
  'The rules for agents (A) and the workflow rules (W) that apply to this project. Before a' +
    ' task, read each rule in this table that applies to the task. A rule wins over other text' +
    ' in this file. The ID links to the rule.',
];

function rules(specs: readonly Spec[]): Spec[] {
  return specs.filter((s) => PREFIXES.has(s.prefix) && s.status === 'approved');
}

/** The block with the rules for agents, with its marker lines. */
export function block(specs: readonly Spec[], upstream: readonly Spec[]): string {
  const all = [...byKey(rules(specs), (s) => s.fullId), ...byKey(rules(upstream), (s) => s.order)];
  const table = ['| ID | Title | Status |', '| --- | --- | --- |', ...all.map((s) => row(s, false))];
  return [BEGIN, ...PREAMBLE, '', ...(all.length ? table : ['No rules.']), END, ''].join('\n');
}

/** The error of broken block markers, or null when they are correct. */
export function markerError(text: string | undefined): string | null {
  const markers = splitlines(text ?? '')
    .map((line, i) => [i + 1, MARKERS.get(line.replace(/\s+$/, ''))] as const)
    .filter((m): m is readonly [number, string] => m[1] !== undefined);
  const kinds = markers.map(([, k]) => k);
  const bad = kinds.findIndex((k, i) => i >= ORDER.length || k !== ORDER[i]);
  const wrong = bad >= 0 ? bad : kinds.length === 1 ? 0 : null;
  return wrong === null
    ? null
    : `${AGENTS}:${markers[wrong][0]}: the block needs one begin marker and one end marker after it; fix the markers (000354)`;
}

/** The text of `AGENTS.md` with the new block. */
export function merge(current: string | undefined, next: string): string {
  if (current === undefined) return next;
  if (BLOCK.test(current)) return current.replace(BLOCK, () => next);
  return current.trim() ? `${current.replace(/\s+$/, '')}\n\n${next}` : next;
}

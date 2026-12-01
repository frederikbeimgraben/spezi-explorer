/**
 * References to rules in a text: `(spec <ref>)` (kit rule 000017). A port of `refs.py` of the kit.
 */
import { AT_REF, KIT_REPO, LONG_LOCAL, NUMBER, PREFIXES, REPO } from './project';
import { finditer, fullmatch, sub } from './py';

export const SPEC_REF = /\(spec ([^()\n]*)\)/g;
export const ITEM = new RegExp(`(?:${AT_REF}|${REPO}:)?${NUMBER}`);
export const LOOSE_ITEM = new RegExp(`(?:${AT_REF}(?=${NUMBER})|${REPO}:)?(?:${LONG_LOCAL}|${NUMBER})`);
const OLD_REF = new RegExp(
  `§ ?((?:${REPO}:)?(?:(?:${PREFIXES})/[a-z0-9/-]+/)?${NUMBER})(?![0-9])`,
  'g',
);
const WORD = String.raw`\p{L}\p{N}_`;
const BARE_REF = new RegExp(
  `(?<![${WORD}/.:§@-])((?:${AT_REF}|${REPO}:)?${NUMBER})(?![${WORD}-])`,
  'gu',
);
const FRONT_MATTER = /^---\n[\s\S]*?^---$/m;
export const FENCE = /^ *(```|~~~)[^\n]*\n[\s\S]*?^ *\1[^\n]*$/gm;
export const INLINE_CODE = /`[^`\n]*`/g;
const TABLE_ROW = /^\|.*$/gm;
export const BLOCK = /^<!-- (?:spezi|specs):begin [\s\S]*?^<!-- (?:spezi|specs):end -->$/gm;

/** One item of a `(spec ...)` reference. */
export interface Item {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

function blank(text: string, pattern: RegExp): string {
  return sub(text, pattern, (m) => m[0].replace(/[^\n]/g, ' '));
}

function blankFirst(text: string, pattern: RegExp): string {
  const m = pattern.exec(text);
  return m && m.index === 0 ? m[0].replace(/[^\n]/g, ' ') + text.slice(m[0].length) : text;
}

/**
 * The text of a Markdown file without the parts that the rule does not cover: the front matter,
 * the code blocks, the text in backticks and the tables that `spezi` writes.
 */
export function prose(text: string, rel = ''): string {
  const plain = blank(blank(blankFirst(text, FRONT_MATTER), FENCE), INLINE_CODE);
  switch (rel) {
    case 'specs/README.md':
      return blank(plain, TABLE_ROW);
    case 'AGENTS.md':
      return blank(plain, BLOCK);
    default:
      return plain;
  }
}

function partsOf(inner: string, offset: number): [string, number][] {
  const seps = [...inner.matchAll(/, /g)].map((m) => m.index ?? 0);
  const starts = [0, ...seps.map((s) => s + 2)];
  const ends = [...seps, inner.length];
  return starts.map((s, i) => [inner.slice(s, ends[i]), offset + s]);
}

/** The items of each `(spec ...)` reference in a text, in the order of the text. */
export function items(text: string): Item[] {
  return finditer(text, SPEC_REF).flatMap((m) =>
    partsOf(m[1], (m.index ?? 0) + 6).map(([part, start]) => ({
      text: part,
      start,
      end: start + part.length,
    })),
  );
}

/** Each `(spec ...)` reference with a rule number and more than short forms. */
export function badReferences(text: string): string[] {
  return finditer(text, SPEC_REF)
    .filter(
      (m) => /[0-9]{6}/.test(m[1]) && !partsOf(m[1], 0).every(([p]) => fullmatch(ITEM, p) !== null),
    )
    .map((m) => m[0]);
}

/** The short form of each item that is a short form. */
export function references(text: string): string[] {
  return items(text)
    .filter((i) => fullmatch(ITEM, i.text) !== null)
    .map((i) => i.text);
}

/** Each rule ID after a `§`. */
export function oldReferences(text: string): string[] {
  return finditer(text, OLD_REF).map((m) => m[1]);
}

/** Each rule number outside a `(spec ...)` reference. */
export function bareNumbers(text: string): string[] {
  return finditer(blank(text, SPEC_REF), BARE_REF).map((m) => m[1]);
}

function foreign(item: string): string {
  if (fullmatch(ITEM, item) === null) return item;
  if (item.startsWith('@')) return `${KIT_REPO}${item}`;
  if (item.includes(':')) return item;
  return `${KIT_REPO}:${item}`;
}

/** Give each local item of each `(spec ...)` reference the repository of the kit. */
export function kitForm(text: string): string {
  return sub(text, SPEC_REF, (m) => `(spec ${partsOf(m[1], 0).map(([p]) => foreign(p)).join(', ')})`);
}

/** A text of the kit for a project: with the foreign short form when the kit is an upstream. */
export function forProject(upstream: ReadonlyMap<string, unknown>, text: string): string {
  return upstream.has(KIT_REPO) ? kitForm(text) : text;
}

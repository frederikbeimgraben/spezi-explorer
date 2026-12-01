/**
 * Check the rules of ASD-STE100 in the text of a spec (kit rule 000093). A port of
 * `ste.py` of the kit.
 */
import { finditer, fullmatch, isUpper, lstrip, splitlines, splitWords, sub } from './py';
import { STE_LISTS } from './ste-data';

const MAX_WORDS = 25;
const FENCE = /^\s*(`{3,}|~{3,})/;
const HEADING = /^\s{0,3}#/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const LIST_ITEM = /^\s*(?:[-*+]|[0-9]{1,9}[.)])\s+/;
const INLINE_CODE = /`+[^`]*`+/g;
const LINK_TARGET = /\]\([^)]*\)/g;
const HTML = /<!--.*?-->|<[A-Za-z][A-Za-z0-9+.-]*:[^<>\s]*>/g;
const TOKEN = /\S+/g;
const WORD_CHAR = /[\p{L}\p{N}]/u;
const SENTENCE_END = /[.!?]["'”’)\]*_]*$/;
const OPENERS = '"\'“‘([*_';
const DOTTED = /(?:[a-z]\.){2,}/i;
const SIGNAL = /\b(?:must(?:\s+not)?|do\s+not|never|shall)\b/gi;
const ING = /\b(?:a|an|the)\s+(\p{L}+ing)\b/giu;

/** One warning of the check. */
export interface Finding {
  readonly line: number;
  readonly message: string;
}

interface Piece {
  readonly line: number;
  readonly text: string;
}

interface Sentence {
  readonly line: number;
  readonly text: string;
}

const cache = new Map<string, readonly string[]>();

function words(name: string): readonly string[] {
  let found = cache.get(name);
  if (!found) {
    found = splitWords(STE_LISTS[name] ?? '');
    cache.set(name, found);
  }
  return found;
}

let groupsCache: readonly (readonly string[])[] | undefined;

function groups(): readonly (readonly string[])[] {
  groupsCache ??= splitlines(STE_LISTS['verbs.txt'] ?? '')
    .filter((line) => line.trim())
    .map(splitWords);
  return groupsCache;
}

let passiveCache: RegExp | undefined;

function passive(): RegExp {
  passiveCache ??= new RegExp(
    String.raw`\b(?:is|are|was|were|been|being)\s+(?:\w+ed|` +
      words('participles.txt').join('|') +
      String.raw`)\b(?!\s+(?:to|for|by)\s+\w+ing)`,
    'gi',
  );
  return passiveCache;
}

function ingWords(text: string): string[] {
  const not = words('not-ing.txt');
  return finditer(text, ING)
    .filter((m) => !not.includes(m[1].toLowerCase()))
    .map((m) => m[0]);
}

function mask(text: string): string {
  return [INLINE_CODE, LINK_TARGET, HTML].reduce(
    (acc, pattern) => sub(acc, pattern, (m) => ' '.repeat(m[0].length)),
    text,
  );
}

interface State {
  readonly texts: readonly (readonly Piece[])[];
  readonly current: readonly Piece[];
  readonly fence: string;
}

function close(state: State): State {
  return {
    texts: state.current.length ? [...state.texts, state.current] : state.texts,
    current: [],
    fence: state.fence,
  };
}

function cells(line: number, text: string): Piece[][] {
  const row = mask(text).trim().replace(/^\|+/, '').replace(/\|+$/, '');
  return row
    .split('|')
    .filter((cell) => cell.trim())
    .map((cell) => [{ line, text: cell }]);
}

function step(state: State, line: number, text: string): State {
  const fence = FENCE.exec(text);
  if (state.fence === '' && fence === null) {
    if (!text.trim() || HEADING.test(text)) return close(state);
    if (TABLE_RULE.test(text) && text.includes('-')) return close(state);
    if (lstrip(text).startsWith('|')) {
      const closed = close(state);
      return { texts: [...closed.texts, ...cells(line, text)], current: [], fence: '' };
    }
    if (LIST_ITEM.test(text)) {
      const closed = close(state);
      return { texts: closed.texts, current: [{ line, text: mask(text.replace(LIST_ITEM, '')) }], fence: '' };
    }
    return { texts: state.texts, current: [...state.current, { line, text: mask(text) }], fence: '' };
  }
  if (state.fence === '') {
    return { texts: close(state).texts, current: [], fence: fence ? fence[1][0].repeat(3) : '' };
  }
  if (text.trim().startsWith(state.fence)) return { texts: state.texts, current: [], fence: '' };
  return state;
}

/** The prose texts of a body: paragraphs, list items and table cells. */
export function texts(body: string): (readonly Piece[])[] {
  const end = splitlines(body).reduce<State>((s, text, i) => step(s, i + 1, text), {
    texts: [],
    current: [],
    fence: '',
  });
  return [...close(end).texts];
}

function ends(token: string, following: string): boolean {
  const end = SENTENCE_END.exec(token);
  const core = end ? lstrip(token.slice(0, end.index + 1), OPENERS) : '';
  return Boolean(
    end &&
      !words('abbreviations.txt').includes(core.toLowerCase()) &&
      !(fullmatch(DOTTED, core) && !isUpper(lstrip(following, OPENERS).slice(0, 1))),
  );
}

function sentences(text: readonly Piece[]): Sentence[] {
  const tokens = text.flatMap((piece) => finditer(piece.text, TOKEN).map((m) => [piece.line, m[0]] as const));
  const starts = [
    0,
    ...tokens
      .slice(0, -1)
      .map((t, i) => [i, ends(t[1], tokens[i + 1][1])] as const)
      .filter(([, e]) => e)
      .map(([i]) => i + 1),
  ];
  const stops = [...starts.slice(1), tokens.length];
  return starts
    .map((start, i) => [start, stops[i]] as const)
    .filter(([start]) => start < tokens.length)
    .map(([start, end]) => ({
      line: tokens[start][0],
      text: tokens
        .slice(start, end)
        .map(([, t]) => t)
        .join(' '),
    }));
}

function count(text: string): number {
  return splitWords(text).filter((t) => WORD_CHAR.test(t)).length;
}

function sentenceFindings(sentence: Sentence): Finding[] {
  const n = count(sentence.text);
  const signals = finditer(sentence.text, SIGNAL).length;
  const messages = [
    ...(n > MAX_WORDS ? [`a sentence has ${n} words, more than 25 (000093)`] : []),
    ...finditer(sentence.text, passive()).map((m) => `possible passive voice: '${m[0]}' (000093)`),
    ...(signals > 1 ? [`a sentence has ${signals} instructions (000093)`] : []),
    ...ingWords(sentence.text).map((w) => `possible -ing form as a noun or an adjective: '${w}' (000093)`),
  ];
  return messages.map((message) => ({ line: sentence.line, message }));
}

function first(all: readonly Sentence[], verb: string): [number, number, string] | null {
  const pattern = new RegExp(String.raw`\b${verb}(?:s|es|ed|d|ing)?\b`, 'i');
  for (let i = 0; i < all.length; i += 1) {
    const m = pattern.exec(all[i].text);
    if (m) return [i, all[i].line, m[0]];
  }
  return null;
}

function comparePlace(a: [number, number, string], b: [number, number, string]): number {
  return a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
}

function synonymFindings(all: readonly Sentence[]): Finding[] {
  return groups().flatMap((group) => {
    const places = group
      .map((v) => first(all, v))
      .filter((p): p is [number, number, string] => p !== null)
      .sort(comparePlace);
    if (!places.length) return [];
    const [, , firstWord] = places[0];
    return places.slice(1).map(([, line, written]) => ({
      line,
      message: `one word for one thing: '${written}' and '${firstWord}' have one meaning (000093)`,
    }));
  });
}

/** The warnings of the rules of ASD-STE100 for one body, in the order of the lines. */
export function findings(body: string): Finding[] {
  const all = texts(body).flatMap(sentences);
  const found = [...all.flatMap(sentenceFindings), ...synonymFindings(all)];
  return found.sort((a, b) => a.line - b.line);
}

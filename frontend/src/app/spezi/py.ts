/**
 * Small helpers that give the results of Python built-ins, so that the port of the kit gives the
 * same text as `spezi` (spec 000118).
 */

const LINE_BREAKS = /\r\n|[\n\r\v\f\x1c\x1d\x1e\x85\u2028\u2029]/;

/** `str.splitlines()` of Python. */
export function splitlines(text: string): string[] {
  if (text === '') return [];
  const parts = text.split(LINE_BREAKS);
  return LINE_BREAKS.test(text.slice(-1)) || text.endsWith('\r\n') ? parts.slice(0, -1) : parts;
}

/** `repr(str)` of Python, as `{value!r}` writes it. */
export function repr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  const body = Array.from(value)
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      if (ch === '\\') return '\\\\';
      if (ch === quote) return `\\${quote}`;
      if (ch === '\n') return '\\n';
      if (ch === '\r') return '\\r';
      if (ch === '\t') return '\\t';
      if (code < 0x20 || code === 0x7f) return `\\x${code.toString(16).padStart(2, '0')}`;
      if (!isPrintable(ch)) {
        if (code <= 0xff) return `\\x${code.toString(16).padStart(2, '0')}`;
        if (code <= 0xffff) return `\\u${code.toString(16).padStart(4, '0')}`;
        return `\\U${code.toString(16).padStart(8, '0')}`;
      }
      return ch;
    })
    .join('');
  return `${quote}${body}${quote}`;
}

const NOT_PRINTABLE = /^[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Zs}]$/u;

/** `str.isprintable()` of Python for one character. */
export function isPrintable(ch: string): boolean {
  return ch === ' ' || !NOT_PRINTABLE.test(ch);
}

/** `str.isprintable()` of Python. */
export function printable(text: string): boolean {
  return Array.from(text).every(isPrintable);
}

/** `str.strip(chars)` of Python. */
export function strip(text: string, chars?: string): string {
  return lstrip(rstrip(text, chars), chars);
}

/** `str.lstrip(chars)` of Python. */
export function lstrip(text: string, chars?: string): string {
  if (chars === undefined) return text.replace(/^\s+/u, '');
  let start = 0;
  while (start < text.length && chars.includes(text[start])) start += 1;
  return text.slice(start);
}

/** `str.rstrip(chars)` of Python. */
export function rstrip(text: string, chars?: string): string {
  if (chars === undefined) return text.replace(/\s+$/u, '');
  let end = text.length;
  while (end > 0 && chars.includes(text[end - 1])) end -= 1;
  return text.slice(0, end);
}

/** `str.isupper()` of Python for a text of one character or more. */
export function isUpper(text: string): boolean {
  return /\p{Lu}|\p{Lt}/u.test(text) && text === text.toUpperCase() && text !== text.toLowerCase();
}

/** `str.split()` of Python without a separator. */
export function splitWords(text: string): string[] {
  return text.split(/\s+/u).filter((part) => part !== '');
}

/** The text with each match of a global pattern replaced by the result of a function. */
export function sub(text: string, pattern: RegExp, by: (match: RegExpExecArray) => string): string {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const global = new RegExp(pattern.source, flags);
  let out = '';
  let last = 0;
  for (const m of text.matchAll(global)) {
    const index = m.index ?? 0;
    out += text.slice(last, index) + by(m as RegExpExecArray);
    last = index + m[0].length;
  }
  return out + text.slice(last);
}

/** Each match of a pattern, as `re.finditer` of Python gives it. */
export function finditer(text: string, pattern: RegExp): RegExpExecArray[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  return Array.from(text.matchAll(new RegExp(pattern.source, flags))) as RegExpExecArray[];
}

/** `re.findall` of Python: the whole match, the one group, or the tuple of the groups. */
export function findall(text: string, pattern: RegExp): (string | string[])[] {
  return finditer(text, pattern).map((m) =>
    m.length === 1 ? m[0] : m.length === 2 ? (m[1] ?? '') : m.slice(1).map((g) => g ?? ''),
  );
}

/** A pattern that must match the whole text, as `re.fullmatch` of Python. */
export function fullmatch(pattern: RegExp, text: string): RegExpExecArray | null {
  const flags = pattern.flags.replace(/[gy]/g, '');
  return new RegExp(`^(?:${pattern.source})$`, flags).exec(text);
}

/** `re.escape` for a pattern of JavaScript. */
export function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
}

/** The count of a character in a part of a text, as `str.count(ch, 0, end)` of Python. */
export function countBefore(text: string, ch: string, end: number): number {
  let count = 0;
  for (let i = 0; i < end && i < text.length; i += 1) if (text[i] === ch) count += 1;
  return count;
}

/** Sort by a key, stable, with the order of Python for texts (code points). */
export function sortedBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  return [...items].sort((a, b) => compare(key(a), key(b)));
}

/** Compare two texts by code points, as Python does. */
export function compare(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) {
    const d = (x[i].codePointAt(0) ?? 0) - (y[i].codePointAt(0) ?? 0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

/** `sorted()` of Python for texts. */
export function sorted(items: Iterable<string>): string[] {
  return [...items].sort(compare);
}

/** The items without a second copy, in their first order, as `dict.fromkeys` of Python. */
export function unique<T>(items: Iterable<T>): T[] {
  return [...new Set(items)];
}

/** `PurePosixPath(path).parts` of Python. */
export function parts(path: string): string[] {
  const absolute = path.startsWith('/');
  const rest = path.split('/').filter((p) => p !== '' && p !== '.');
  return absolute ? ['/', ...rest] : rest;
}

/** `PurePosixPath(path).name`. */
export function basename(path: string): string {
  const p = parts(path);
  return p.length ? p[p.length - 1] : '';
}

/** `PurePosixPath(path).parent.as_posix()`, with `.` for the root. */
export function dirname(path: string): string {
  const p = parts(path);
  return p.length > 1 ? p.slice(0, -1).join('/') : '.';
}

/** `PurePosixPath(path).suffix`. */
export function suffix(path: string): string {
  const name = basename(path);
  const dot = name.lastIndexOf('.');
  return dot > 0 && dot < name.length - 1 ? name.slice(dot) : '';
}

/** Compare two paths part by part, as Python sorts `Path` objects. */
export function pathCompare(a: string, b: string): number {
  const x = a.split('/');
  const y = b.split('/');
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) {
    const d = compare(x[i], y[i]);
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

/** Find a line break inside a sentence of a Markdown file (kit rule 000405). A port of `breaks.py`. */
import { splitlines, strip } from './py';
import { prose } from './refs';

const END = /[.!?:][)\]"'*_]*$/;
const OTHER = /^(?:#|\||<|>)/;
const ITEM = /^(?:[-*+]|[0-9]+[.)])\s/;

function isText(line: string): boolean {
  return Boolean(line) && !OTHER.test(line);
}

function broken(line: string, following: string): boolean {
  const here = strip(line);
  const there = strip(following);
  return isText(here) && isText(there) && !ITEM.test(there) && !END.test(here);
}

/** The number of each line that stops inside a sentence, from 1. */
export function breaks(text: string, rel = ''): number[] {
  const lines = splitlines(prose(text, rel));
  return lines
    .slice(0, -1)
    .map((line, i) => [i + 1, broken(line, lines[i + 1])] as const)
    .filter(([, bad]) => bad)
    .map(([n]) => n);
}

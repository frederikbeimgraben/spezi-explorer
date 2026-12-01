/**
 * The link badges of the references in the text of a spec (spec 000117): each item of a
 * `(spec ...)` reference becomes a link with the text of the reference in code style.
 */
import { resolve, type Scope } from './catalog';
import { placeUrl } from './place';
import { ITEM, items, prose } from './spezi/refs';

const EXACT = new RegExp(`^${ITEM.source}$`);

/** The Markdown of a body with a link badge for each reference to a rule. */
export function withBadges(body: string, owner: string, scope: Scope): string {
  const found = items(prose(body)).filter((i) => EXACT.test(i.text));
  return found.reduceRight((text, item) => {
    const place = resolve(item.text, owner, scope).place;
    if (place === null) return text;
    const badge = `[\`${item.text}\`](${placeUrl(place)})`;
    return text.slice(0, item.start) + badge + text.slice(item.end);
  }, body);
}

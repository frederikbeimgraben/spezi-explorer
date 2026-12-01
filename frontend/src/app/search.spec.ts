import { repoHits } from './search';

const texts = { open: 'Open', yours: 'Yours' };
const repos = [
  { fullName: 'me/spezi', private: false },
  { fullName: 'me/secret', private: true },
  { fullName: 'org/Spezi-Kit', private: false },
];

describe('search', () => {
  it('repoHits: first the typed repository, then the repositories of the user that hold the text (spec 000003)', () => {
    const hits = repoHits('me/spezi', repos as never, texts);
    expect(hits.map((h) => [h.kind, h.title])).toEqual([['Open', 'me/spezi']]);
    expect(hits[0].link.commands).toEqual(['/', 'x', 'github.com', 'me', 'spezi', '~', 'specs']);
    const found = repoHits('SPEZI', repos as never, texts);
    expect(found.map((h) => h.title)).toEqual(['me/spezi', 'org/Spezi-Kit']);
    expect(repoHits('secret', repos as never, texts).map((h) => [h.title, h.icon, h.sub])).toEqual([
      ['me/secret', 'lock', 'private'],
    ]);
    expect(repoHits('https://gitlab.com/g/s/r', [], texts).map((h) => [h.title, h.sub])).toEqual([['g/s/r', 'gitlab.com']]);
  });
});

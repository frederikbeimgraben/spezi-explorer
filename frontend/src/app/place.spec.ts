import { parsePlace, placeFromInput, placeUrl, type Place } from './place';

const spezi: Place = {
  host: 'github.com',
  owner: 'frederikbeimgraben',
  repo: 'spezi',
  ref: null,
  page: 'specs',
  id: null,
  item: null,
};

describe('place', () => {
  it('reads each example of the URL form (spec 000009)', () => {
    expect(parsePlace('/github.com/frederikbeimgraben/spezi@v0.1.0:000017')).toEqual({
      ...spezi,
      ref: 'v0.1.0',
      id: '000017',
    });
    expect(
      parsePlace('/github.com/a/spezi-explorer@abc/specs:github.com/frederikbeimgraben/spezi:000017'),
    ).toEqual({
      ...spezi,
      owner: 'a',
      repo: 'spezi-explorer',
      ref: 'abc',
      id: 'github.com/frederikbeimgraben/spezi:000017',
    });
    expect(parsePlace('/github.com/a/b@abc/structures:000098/Spec.status')).toMatchObject({
      page: 'structures',
      id: '000098',
      item: 'Spec.status',
    });
    expect(parsePlace('/github.com/a/b@abc/references:000005/backend/app/github.py/42')).toMatchObject({
      page: 'references',
      id: '000005',
      item: 'backend/app/github.py/42',
    });
    expect(parsePlace('/gitlab.com/group/subgroup/repo@abc/issues')).toEqual({
      ...spezi,
      host: 'gitlab.com',
      owner: 'group/subgroup',
      repo: 'repo',
      ref: 'abc',
      page: 'issues',
    });
  });

  it('opens the default branch and the page specs without a ref', () => {
    expect(parsePlace('/github.com/frederikbeimgraben/spezi')).toEqual(spezi);
    expect(parsePlace('/github.com/frederikbeimgraben/spezi:000017')).toEqual({ ...spezi, id: '000017' });
    expect(parsePlace('/gitlab.com/g/s/r')).toMatchObject({ owner: 'g/s', repo: 'r', ref: null });
  });

  it('reads a page only after the ref', () => {
    expect(parsePlace('/github.com/a/b/issues')).toMatchObject({ owner: 'a/b', repo: 'issues' });
    expect(parsePlace('/github.com/a/b@main/nothing')).toBeNull();
    expect(parsePlace('/github.com/a/b@main/issues/more')).toBeNull();
  });

  it('refuses an unknown host, a short path and a bad ID', () => {
    expect(parsePlace('/example.com/a/b')).toBeNull();
    expect(parsePlace('/github.com/b')).toBeNull();
    expect(parsePlace('/github.com/a/b@main:17')).toBeNull();
    expect(parsePlace('/github.com/a/b@:000017')).toBeNull();
  });

  it('encodes a slash in the ref and in an element name as %2F', () => {
    const place: Place = { ...spezi, ref: 'claude/x', page: 'structures', id: '000098', item: 'a/b' };
    const url = placeUrl(place);
    expect(url).toBe('/github.com/frederikbeimgraben/spezi@claude%2Fx/structures:000098/a%2Fb');
    expect(parsePlace(url)).toEqual(place);
  });

  it('writes and reads each place in the same form', () => {
    const places: Place[] = [
      spezi,
      { ...spezi, ref: 'v0.1.0', id: '000017' },
      { ...spezi, ref: 'abc', page: 'issues' },
      { ...spezi, ref: 'abc', page: 'references', id: '000005', item: 'backend/app/a b.py/42' },
      { ...spezi, ref: 'abc', id: 'github.com/frederikbeimgraben/spezi-python:000003' },
      { ...spezi, host: 'gitlab.com', owner: 'g/s', ref: 'abc', page: 'structures' },
    ];
    places.forEach((p) => expect(parsePlace(placeUrl(p))).toEqual(p));
    expect(placeUrl({ ...spezi, ref: 'v0.1.0', id: '000017' })).toBe(
      '/github.com/frederikbeimgraben/spezi@v0.1.0:000017',
    );
  });

  it('reads the field of the start page (spec 000008)', () => {
    expect(placeFromInput('frederikbeimgraben/spezi')).toEqual(spezi);
    expect(placeFromInput(' github.com/frederikbeimgraben/spezi@v0.1.0:000017 ')).toMatchObject({
      ref: 'v0.1.0',
      id: '000017',
    });
    expect(placeFromInput('https://github.com/frederikbeimgraben/spezi')).toEqual(spezi);
    expect(placeFromInput('https://github.com/frederikbeimgraben/spezi.git')).toEqual(spezi);
    expect(placeFromInput('https://github.com/frederikbeimgraben/spezi/tree/main/src')).toEqual(spezi);
    expect(placeFromInput('https://gitlab.com/g/s/r/-/tree/main')).toMatchObject({
      host: 'gitlab.com',
      owner: 'g/s',
      repo: 'r',
    });
    expect(placeFromInput('https://codeberg.org/o/r/src/branch/main')).toMatchObject({
      host: 'codeberg.org',
      repo: 'r',
    });
    expect(placeFromInput('spezi')).toBeNull();
    expect(placeFromInput('https://example.com/a/b')).toBeNull();
  });
});

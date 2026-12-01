import { PARALLEL, mapLimit } from './pool';

describe('mapLimit', () => {
  it('runs at most 8 downloads at the same time and keeps the order', async () => {
    let running = 0;
    let most = 0;
    const items = Array.from({ length: 30 }, (_, i) => i);
    const result = await mapLimit(items, PARALLEL, async (i) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, (i * 7) % 5));
      running -= 1;
      return i * 2;
    });
    expect(PARALLEL).toBe(8);
    expect(most).toBe(8);
    expect(result).toEqual(items.map((i) => i * 2));
  });

  it('stops new work after the first error', async () => {
    const started: number[] = [];
    const work = mapLimit([1, 2, 3, 4], 1, (i) => {
      started.push(i);
      return i === 2 ? Promise.reject(new Error('fail')) : Promise.resolve(i);
    });
    await expect(work).rejects.toThrow('fail');
    expect(started).toEqual([1, 2]);
  });

  it('gives an empty list for no items', async () => {
    expect(await mapLimit([], 8, () => Promise.resolve(1))).toEqual([]);
  });
});

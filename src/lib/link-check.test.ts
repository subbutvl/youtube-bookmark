import { describe, expect, it } from 'vitest';
import { checkWebLinks, classifyAnswer, liveProblems, mergeCheck, type CheckRecord, type HttpAnswer } from './link-check';
import { availabilityOf, YouTubeApi } from './youtube-api';

const ans = (status: number | null, failure: HttpAnswer['failure'] = null): HttpAnswer => ({ status, finalUrl: 'https://x.test/', failure, error: null });

describe('classifyAnswer', () => {
  it('treats working and app-blocking answers as fine', () => {
    for (const s of [200, 204, 301, 401, 403, 429]) expect(classifyAnswer(ans(s))).toBeNull();
  });
  it('marks missing pages and vanished sites as gone', () => {
    expect(classifyAnswer(ans(404))?.state).toBe('dead');
    expect(classifyAnswer(ans(410))?.state).toBe('dead');
    expect(classifyAnswer(ans(null, 'dns'))?.state).toBe('dead');
  });
  it('marks errors and timeouts as worth trying again', () => {
    expect(classifyAnswer(ans(503))?.state).toBe('unreachable');
    expect(classifyAnswer(ans(null, 'timeout'))?.state).toBe('unreachable');
    expect(classifyAnswer(ans(400))?.state).toBe('unreachable');
  });
});

describe('checkWebLinks', () => {
  it('checks every link and reports only problems, even when a call throws', async () => {
    const items = [
      { id: 'a', url: 'https://ok.test/' },
      { id: 'b', url: 'https://gone.test/' },
      { id: 'c', url: 'https://boom.test/' },
    ];
    const seen: number[] = [];
    const res = await checkWebLinks(items, async (url) => {
      if (url.includes('boom')) throw new Error('nope');
      return ans(url.includes('gone') ? 404 : 200);
    }, (d) => seen.push(d));
    expect(res.checked).toBe(3);
    expect(res.problems.map((p) => [p.id, p.state])).toEqual([['b', 'dead'], ['c', 'unreachable']]);
    expect(seen).toEqual([1, 2, 3]);
  });
  it('stops when asked', async () => {
    const ctl = new AbortController();
    const items = Array.from({ length: 30 }, (_, i) => ({ id: String(i), url: `https://${i}.test/` }));
    const res = await checkWebLinks(items, async () => ans(200), (d) => d === 6 && ctl.abort(), ctl.signal);
    expect(res.checked).toBeLessThan(30);
  });
});

describe('records', () => {
  const base: CheckRecord = { checkedAt: null, checked: 0, problems: [{ id: 'a', state: 'dead', reason: '' }, { id: 'b', state: 'dead', reason: '' }], kept: ['b'] };
  it('a partial check replaces only what it looked at', () => {
    const r = mergeCheck(base, ['a'], [], false);
    expect(r.problems.map((p) => p.id)).toEqual(['b']);
    expect(r.checkedAt).toBeNull();
  });
  it('a full check sets the time and count', () => {
    const r = mergeCheck(base, ['a', 'b', 'c'], [{ id: 'c', state: 'dead', reason: '' }], true, '2026-12-26T00:00:00Z');
    expect(r.problems.map((p) => p.id)).toEqual(['c']);
    expect(r.checked).toBe(3);
    expect(r.checkedAt).toBe('2026-12-26T00:00:00Z');
  });
  it('hides kept and deleted items', () => {
    expect(liveProblems(base, (id) => id !== 'zzz').map((p) => p.id)).toEqual(['a']);
    expect(liveProblems(base, () => false)).toEqual([]);
  });
});

describe('YouTube availability', () => {
  it('reads the status part', () => {
    expect(availabilityOf(undefined)).toBe('removed');
    expect(availabilityOf({ privacyStatus: 'private' })).toBe('private');
    expect(availabilityOf({ privacyStatus: 'public', uploadStatus: 'rejected' })).toBe('removed');
    expect(availabilityOf({ privacyStatus: 'unlisted', uploadStatus: 'processed' })).toBe('ok');
  });
  it('asks in batches and marks ids YouTube no longer knows', async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => {
      const u = new URL(url);
      calls.push(u.pathname.split('/').pop()!);
      const ids = (u.searchParams.get('id') ?? '').split(',');
      const items = ids.filter((id) => !id.startsWith('gone')).map((id) => ({ id, status: { privacyStatus: id.startsWith('priv') ? 'private' : 'public' } }));
      return new Response(JSON.stringify({ items }), { status: 200 });
    }) as typeof fetch;
    const api = new YouTubeApi('k', fake);
    const out = await api.availability([
      { type: 'video', youtubeId: 'okvideo0001' },
      { type: 'short', youtubeId: 'gonevideo01' },
      { type: 'video', youtubeId: 'privvideo01' },
      { type: 'playlist', youtubeId: 'goneList' },
      { type: 'channel', youtubeId: 'UC' + 'a'.repeat(22) },
    ]);
    expect(out.get('video:okvideo0001')).toBe('ok');
    expect(out.get('short:gonevideo01')).toBe('removed');
    expect(out.get('video:privvideo01')).toBe('private');
    expect(out.get('playlist:goneList')).toBe('removed');
    expect(out.get(`channel:UC${'a'.repeat(22)}`)).toBe('ok');
    expect(calls).toEqual(['videos', 'playlists', 'channels']);
  });
});

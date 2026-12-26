import { describe, expect, it } from 'vitest';
import { duplicateIds, googleNewsFeed, isMuted, knownFeedFor, linkKey, matches, priorityRule, readFilters, redditFeed, type RssRule } from './rss-filters';
import type { RssItem } from './rss-types';

const item = (id: string, title: string, extra: Partial<RssItem> = {}): RssItem => ({
  id,
  feedId: 'f1',
  guid: id,
  title,
  url: `https://site.test/${id}`,
  summary: '',
  author: '',
  publishedAt: null,
  imageUrl: '',
  read: false,
  starred: false,
  later: false,
  boards: [],
  note: '',
  highlights: [],
  fetchedAt: '2026-12-26T00:00:00.000Z',
  ...extra,
});
const rule = (kind: RssRule['kind'], text: string, feedId = ''): RssRule => ({ id: text, kind, text, feedId });

describe('mute and priority words', () => {
  it('match whole words in the title or summary, ignoring case and accents', () => {
    expect(matches(rule('mute', 'AI'), item('1', 'New AI model released'))).toBe(true);
    expect(matches(rule('mute', 'AI'), item('2', 'He said no'))).toBe(false);
    expect(matches(rule('mute', 'cafe'), item('3', 'x', { summary: 'The Café opened' }))).toBe(true);
    expect(matches(rule('mute', 'open source'), item('4', 'Open-source tools of 2026'))).toBe(true);
  });

  it('can be limited to one feed', () => {
    expect(matches(rule('priority', 'tauri', 'f2'), item('1', 'Tauri 3 is out'))).toBe(false);
    expect(priorityRule([rule('priority', 'tauri', 'f1')], item('1', 'Tauri 3 is out'))?.text).toBe('tauri');
    expect(isMuted([rule('priority', 'tauri')], item('1', 'Tauri 3 is out'))).toBe(false);
  });

  it('read saved settings safely', () => {
    expect(readFilters(null)).toEqual({ rules: [], hideDuplicates: true, notify: false });
    expect(readFilters('not json').hideDuplicates).toBe(true);
    expect(readFilters(JSON.stringify({ rules: [rule('mute', 'x'), { kind: 'bad', text: 'y' }], hideDuplicates: false, notify: true }))).toEqual({
      rules: [rule('mute', 'x')],
      hideDuplicates: false,
      notify: true,
    });
  });
});

describe('duplicates', () => {
  it('spots the same link without tracking parameters, or the same long title', () => {
    expect(linkKey('https://www.site.test/a/?utm_source=x&id=3')).toBe(linkKey('http://site.test/a?id=3'));
    const list = [
      item('a', 'Big launch of the new rocket today', { url: 'https://one.test/x?utm_medium=rss' }),
      item('b', 'Something else', { url: 'https://one.test/x' }),
      item('c', 'Big Launch of the New Rocket, Today!', { url: 'https://two.test/y' }),
      item('d', 'Short title', { url: 'https://three.test/1' }),
      item('e', 'Short title', { url: 'https://three.test/2' }),
    ];
    expect([...duplicateIds(list)]).toEqual(['b', 'c']);
  });
});

describe('topic feeds', () => {
  it('builds Google News, Reddit and YouTube feed addresses', () => {
    expect(googleNewsFeed('kerala rains')).toBe('https://news.google.com/rss/search?q=kerala%20rains&hl=en-IN&gl=IN&ceid=IN:en');
    expect(redditFeed('r/selfhosted')).toBe('https://www.reddit.com/r/selfhosted/.rss');
    expect(redditFeed('selfhosted')).toBe('https://www.reddit.com/r/selfhosted/.rss');
    expect(knownFeedFor('https://www.reddit.com/r/rust/')).toBe('https://www.reddit.com/r/rust/.rss');
    expect(knownFeedFor('https://www.youtube.com/channel/UCxxxxxxxxxxxxxxxxxxxxxx')).toBe('https://www.youtube.com/feeds/videos.xml?channel_id=UCxxxxxxxxxxxxxxxxxxxxxx');
    expect(knownFeedFor('https://www.youtube.com/playlist?list=PL123abc')).toBe('https://www.youtube.com/feeds/videos.xml?playlist_id=PL123abc');
    expect(knownFeedFor('https://example.com/blog')).toBeNull();
  });
});

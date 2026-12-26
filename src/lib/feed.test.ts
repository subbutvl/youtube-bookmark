import { describe, expect, it } from 'vitest';
import { discoverFeeds, looksLikeFeed, parseFeed, parseOpml, toOpml } from './feed';
import { RssStore, type TextFetcher } from './rss-store';
import { exportRssBackup, mergeFilters, parseRssBackup, savedToHtml, savedToMarkdown } from './rss-export';
import { feedHealth } from './rss-health';
import { MemoryStorage } from './storage';

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>Example &amp; Co</title>
  <link>https://example.com/</link>
  <description>News from Example</description>
  <item>
    <title><![CDATA[First <post>]]></title>
    <link>https://example.com/1</link>
    <guid isPermaLink="false">id-1</guid>
    <pubDate>Mon, 26 Oct 2026 08:00:00 GMT</pubDate>
    <dc:creator>Ann</dc:creator>
    <description><![CDATA[<p>Hello <b>world</b></p><img src="/pic.jpg">]]></description>
  </item>
  <item>
    <title>Second</title>
    <link>/2</link>
    <enclosure url="https://cdn.example.com/2.png" type="image/png" length="1"/>
  </item>
</channel>
</rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom Blog</title>
  <link href="https://blog.test/" rel="alternate"/>
  <link href="https://blog.test/atom.xml" rel="self"/>
  <entry>
    <title type="html">Entry &lt;one&gt;</title>
    <link rel="alternate" href="https://blog.test/one"/>
    <id>tag:blog.test,2026:1</id>
    <updated>2026-10-20T10:00:00Z</updated>
    <author><name>Bo</name></author>
    <summary>Short text</summary>
  </entry>
</feed>`;

describe('feed parsing', () => {
  it('reads RSS 2.0', () => {
    expect(looksLikeFeed(RSS)).toBe(true);
    const f = parseFeed(RSS, 'https://example.com/feed');
    expect(f).toMatchObject({ title: 'Example & Co', siteUrl: 'https://example.com/', description: 'News from Example' });
    expect(f.items).toHaveLength(2);
    expect(f.items[0]).toMatchObject({ guid: 'id-1', title: 'First', url: 'https://example.com/1', summary: 'Hello world', author: 'Ann', imageUrl: 'https://example.com/pic.jpg', publishedAt: '2026-10-26T08:00:00.000Z' });
    expect(f.items[1]).toMatchObject({ guid: 'https://example.com/2', url: 'https://example.com/2', imageUrl: 'https://cdn.example.com/2.png', publishedAt: null });
  });

  it('reads Atom', () => {
    const f = parseFeed(ATOM, 'https://blog.test/atom.xml');
    expect(f).toMatchObject({ title: 'Atom Blog', siteUrl: 'https://blog.test/' });
    expect(f.items[0]).toMatchObject({ guid: 'tag:blog.test,2026:1', title: 'Entry', url: 'https://blog.test/one', author: 'Bo', summary: 'Short text', publishedAt: '2026-10-20T10:00:00.000Z' });
  });

  it('refuses a web page', () => {
    expect(() => parseFeed('<html><head></head></html>', 'https://x.com')).toThrow(/feed/);
  });

  it('finds feeds a page links to', () => {
    const html = `<html><head>
      <link rel="alternate" type="application/rss+xml" title="Posts" href="/feed.xml">
      <link rel="alternate" type="application/rss+xml" title="Comments" href="/comments.xml">
      <link rel="stylesheet" href="/s.css">
    </head><body></body></html>`;
    expect(discoverFeeds(html, 'https://site.com/blog/')).toEqual(['https://site.com/feed.xml']);
  });

  it('reads and writes OPML with folders', () => {
    const opml = `<opml version="2.0"><body>
      <outline text="Tech"><outline type="rss" text="A" xmlUrl="https://a.com/rss" htmlUrl="https://a.com"/></outline>
      <outline type="rss" title="B" xmlUrl="https://b.com/feed"/>
    </body></opml>`;
    const feeds = parseOpml(opml);
    expect(feeds).toEqual([
      { url: 'https://a.com/rss', title: 'A', siteUrl: 'https://a.com', folder: 'Tech' },
      { url: 'https://b.com/feed', title: 'B', siteUrl: '', folder: '' },
    ]);
    expect(parseOpml(toOpml(feeds))).toEqual(feeds);
  });
});

describe('RssStore', () => {
  const pages: Record<string, string> = {
    'https://example.com/': '<html><head><link rel="alternate" type="application/rss+xml" href="/feed"></head></html>',
    'https://example.com/feed': RSS,
  };
  const fetcher: TextFetcher = async (url) => {
    if (!(url in pages)) throw new Error('404');
    return { finalUrl: url, contentType: '', body: pages[url] };
  };

  it('follows a site through its feed, keeps read marks on refresh, and survives a reload', async () => {
    const storage = new MemoryStorage();
    const store = new RssStore(storage.rss, fetcher);
    await store.init();
    const { feed, existed } = await store.follow('example.com');
    expect(existed).toBe(false);
    expect(feed).toMatchObject({ url: 'https://example.com/feed', title: 'Example & Co' });
    expect(store.unreadCount()).toBe(2);
    // The feed's text is searchable, beyond the summary.
    expect([...(await store.searchText(['WORLD']))]).toHaveLength(1);
    expect((await store.searchText(['world', 'missing'])).size).toBe(0);
    const first = store.getSnapshot().items.find((i) => i.guid === 'id-1')!;
    await store.setRead([first.id], true);
    await store.setStarred(first.id, true);
    const second = store.getSnapshot().items.find((i) => i.guid !== 'id-1')!;
    await store.setLater(second.id, true);
    expect(await store.refresh(feed.id)).toBe(0);
    expect(store.unreadCount()).toBe(1);
    expect((await store.follow('https://example.com/feed')).existed).toBe(true);

    const again = new RssStore(storage.rss, fetcher);
    await again.init();
    const kept = again.getSnapshot().items.find((i) => i.guid === 'id-1')!;
    expect(kept).toMatchObject({ read: true, starred: true, later: false });
    expect(again.getSnapshot().items.find((i) => i.id === second.id)).toMatchObject({ later: true });
    // Boards, notes and highlights stay with the article and keep it from being cleared.
    await again.setBoards(kept.id, ['Research', 'Research', ' AI ']);
    await again.setNote(kept.id, 'Worth citing');
    await again.addHighlight(kept.id, '  Hello\n world ');
    let k = again.getSnapshot().items.find((i) => i.id === kept.id)!;
    expect(k).toMatchObject({ boards: ['Research', 'AI'], note: 'Worth citing', highlights: ['Hello world'] });
    await again.renameBoard('Research', 'Reading');
    await again.removeHighlight(kept.id, 'Hello world');
    k = again.getSnapshot().items.find((i) => i.id === kept.id)!;
    expect(k).toMatchObject({ boards: ['Reading', 'AI'], highlights: [] });
    await again.renameBoard('AI', '');
    expect(again.getSnapshot().items.find((i) => i.id === kept.id)!.boards).toEqual(['Reading']);
    await again.markAllRead();
    expect(again.unreadCount()).toBe(0);
    // Unfollowing keeps the saved article (and the feed, out of the list); the rest go.
    // The starred one and the one saved for later.
    expect(await again.unfollow(feed.id)).toBe(2);
    expect(again.getSnapshot().items.map((i) => i.id).sort()).toEqual([kept.id, second.id].sort());
    expect(again.getSnapshot().feeds[0].unfollowedAt).toBeTruthy();
    expect(again.isFollowing(feed.url)).toBe(false);
    expect(await again.refresh(feed.id)).toBe(0);
    // Following it again reads it.
    const back = await again.follow('https://example.com/feed');
    expect(back).toMatchObject({ existed: false, feed: { id: feed.id, unfollowedAt: null } });
    expect(again.getSnapshot().items).toHaveLength(2);
    // A feed with nothing saved goes entirely.
    await again.setStarred(kept.id, false);
    await again.renameBoard('Reading', '');
    await again.setNote(kept.id, '');
    await again.setLater(second.id, false);
    expect(await again.unfollow(feed.id)).toBe(0);
    expect(again.getSnapshot()).toEqual({ feeds: [], items: [] });
  });

  it('keeps a feed unfollowed when a refresh under way finishes after it', async () => {
    const storage = new MemoryStorage();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let slow = false;
    const store = new RssStore(storage.rss, async (url) => {
      if (slow) await gate;
      return fetcher(url);
    });
    await store.init();
    const { feed } = await store.follow('https://example.com/feed');
    const first = store.getSnapshot().items.find((i) => i.guid === 'id-1')!;
    await store.setStarred(first.id, true);
    slow = true;
    const refreshing = store.refresh(feed.id);
    const unfollowing = store.unfollow(feed.id);
    release();
    await Promise.all([refreshing, unfollowing]);
    expect(store.getSnapshot().feeds[0].unfollowedAt).toBeTruthy();
    expect(store.getSnapshot().items.map((i) => i.id)).toEqual([first.id]);
    expect((await storage.rss.load()).feeds[0].unfollowedAt).toBeTruthy();
  });

  it('marks only older articles read', async () => {
    const storage = new MemoryStorage();
    const store = new RssStore(storage.rss, fetcher);
    await store.init();
    await store.follow('https://example.com/feed');
    const items = store.getSnapshot().items;
    // id-1 is dated 26 Oct 2026; the other has no date, so it counts from when it came in (now).
    const n = await store.markReadBefore(items.map((i) => i.id), Date.parse('2026-11-01T00:00:00Z'));
    expect(n).toBe(1);
    expect(store.getSnapshot().items.find((i) => i.guid === 'id-1')!.read).toBe(true);
    expect(store.unreadCount()).toBe(1);
  });

  it('backs up feeds and saved articles and restores them into another library', async () => {
    const a = new RssStore(new MemoryStorage().rss, fetcher);
    await a.init();
    const { feed } = await a.follow('https://example.com/feed', 'News');
    const first = a.getSnapshot().items.find((i) => i.guid === 'id-1')!;
    await a.setStarred(first.id, true);
    await a.setNote(first.id, 'Mine');
    await a.addHighlight(first.id, 'Hello');
    const text = exportRssBackup(a.getSnapshot(), { filters: { rules: [{ id: 'r', kind: 'mute', text: 'ads', feedId: feed.id }], hideDuplicates: true, notify: false }, boards: ['Later'] });
    const parsed = parseRssBackup(text);
    expect(parsed.feeds).toHaveLength(1);
    expect(parsed.items).toHaveLength(1);

    const b = new RssStore(new MemoryStorage().rss, fetcher);
    await b.init();
    const r = await b.importBackup(text);
    expect(r).toMatchObject({ articles: 1, merged: 0 });
    expect(r.feeds[0]).toMatchObject({ url: 'https://example.com/feed', folder: 'News' });
    expect(b.getSnapshot().items[0]).toMatchObject({ starred: true, note: 'Mine', highlights: ['Hello'] });
    const rules = mergeFilters({ rules: [], hideDuplicates: true, notify: false }, parsed.prefs.filters, r.feedIdFor).rules;
    expect(rules).toMatchObject([{ kind: 'mute', text: 'ads', feedId: r.feeds[0].id }]);
    // Restoring again changes nothing; reading the feed doesn't make a second copy.
    await b.refresh(r.feeds[0].id);
    expect(b.getSnapshot().items).toHaveLength(2);
    expect(await b.importBackup(text)).toMatchObject({ articles: 0, merged: 0, feeds: [] });
    expect(() => parseRssBackup('{"bookmarks": []}')).toThrow(/isn’t an RSS backup/);
  });

  it('exports saved articles as Markdown and HTML', () => {
    const feeds = [{ id: 'f', url: 'https://x.test/feed', title: 'X', siteUrl: '', description: '', folder: '', lastFetchedAt: null, lastError: null, createdAt: '' }];
    const item = { id: 'i', feedId: 'f', guid: 'g', title: 'A [b] <c>', url: 'https://x.test/a', summary: '', author: '', publishedAt: '2026-12-01T00:00:00Z', imageUrl: '', read: true, starred: true, later: false, boards: ['AI'], note: 'Think', highlights: ['Quote <here>'], fetchedAt: '' };
    const md = savedToMarkdown([item], feeds, 'Starred');
    expect(md).toContain('## [A \\[b\\] <c>](<https://x.test/a>)');
    expect(md).toContain('Starred · Board: AI');
    expect(md).toContain('> Quote <here>');
    const html = savedToHtml([{ ...item, url: 'javascript:alert(1)' }], feeds, 'Starred');
    expect(html).toContain('A [b] &lt;c&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('<blockquote>Quote &lt;here&gt;</blockquote>');
  });

  it('tells failing and quiet feeds apart', () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    const base = { url: '', title: '', siteUrl: '', description: '', folder: '', createdAt: '2026-01-01T00:00:00Z' };
    const lib = {
      feeds: [
        { ...base, id: 'ok', lastFetchedAt: '2026-12-25T00:00:00Z', lastError: null },
        { ...base, id: 'quiet', lastFetchedAt: '2026-12-25T00:00:00Z', lastError: null },
        { ...base, id: 'broken', lastFetchedAt: '2026-12-25T00:00:00Z', lastError: '404', failingSince: '2026-12-20T00:00:00Z' },
        { ...base, id: 'dead', lastFetchedAt: '2026-12-25T00:00:00Z', lastError: '404', failingSince: '2026-11-01T00:00:00Z' },
        { ...base, id: 'off', lastFetchedAt: null, lastError: null, unfollowedAt: '2026-12-01T00:00:00Z' },
      ],
      items: [
        { id: '1', feedId: 'ok', guid: '1', title: '', url: '', summary: '', author: '', publishedAt: '2026-12-20T00:00:00Z', imageUrl: '', read: false, starred: false, later: false, boards: [], note: '', highlights: [], fetchedAt: '2026-12-20T00:00:00Z' },
        { id: '2', feedId: 'quiet', guid: '2', title: '', url: '', summary: '', author: '', publishedAt: '2026-06-01T00:00:00Z', imageUrl: '', read: false, starred: true, later: false, boards: [], note: '', highlights: [], fetchedAt: '2026-06-01T00:00:00Z' },
      ],
    };
    const h = Object.fromEntries(feedHealth(lib, now).map((x) => [x.feed.id, x]));
    expect(Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v.status]))).toEqual({ ok: 'ok', quiet: 'quiet', broken: 'broken', dead: 'dead', off: 'unfollowed' });
    expect(h.ok.lastMonth).toBe(1);
    expect(h.quiet.saved).toBe(1);
  });

  it('files feeds under categories and renames them', async () => {
    const storage = new MemoryStorage();
    const store = new RssStore(storage.rss, fetcher);
    await store.init();
    const { feed } = await store.follow('https://example.com/feed', 'Coding');
    expect(feed.folder).toBe('Coding');
    expect(store.isFollowing('https://example.com/feed/')).toBe(true);
    await store.renameCategory('Coding', 'Dev');
    expect(store.getSnapshot().feeds[0].folder).toBe('Dev');
  });

  it('records a failed refresh on the feed', async () => {
    const storage = new MemoryStorage();
    const store = new RssStore(storage.rss, fetcher);
    await store.init();
    const { feed } = await store.follow('https://example.com/feed');
    delete pages['https://example.com/feed'];
    await store.refreshAll();
    expect(store.getSnapshot().feeds[0]).toMatchObject({ id: feed.id, lastError: '404' });
    const since = store.getSnapshot().feeds[0].failingSince;
    expect(since).toBeTruthy();
    // It stays the first failure's time until a refresh works.
    await store.refreshAll();
    expect(store.getSnapshot().feeds[0].failingSince).toBe(since);
    pages['https://example.com/feed'] = RSS;
  });
});

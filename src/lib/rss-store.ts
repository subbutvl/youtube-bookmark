import { discoverFeeds, guessFeedUrls, looksLikeFeed, parseFeed, parseOpml, toOpml, type ParsedFeed } from './feed';
import { TEXT_LIMIT } from './feed';
import { knownFeedFor } from './rss-filters';
import { isFollowed, isKept, ITEMS_PER_FEED, type RssFeed, type RssItem, type RssLibrary } from './rss-types';
import { parseRssBackup, type RssBackup } from './rss-export';
import type { RssStorage } from './storage';

/** Downloads a feed or page as text; injected so tests and the browser preview can stub it. */
export type TextFetcher = (url: string) => Promise<{ finalUrl: string; contentType: string; body: string }>;

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
/** Feeds refreshed at once. */
const CONCURRENCY = 4;

function normalizeInput(input: string): string {
  const t = input.trim();
  if (!t) throw new Error('Paste a feed or site address.');
  const raw = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t.replace(/^feed:(\/\/)?/i, 'https://') : `https://${t}`;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('That isn’t a web address.');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('That isn’t a web address.');
  return u.toString();
}

const urlKey = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
const sameUrl = (a: string, b: string) => urlKey(a) === urlKey(b);
function hostOrUrl(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
}

/** The RSS tab's feeds and articles, kept in memory and written through to storage. */
export class RssStore {
  private lib: RssLibrary = { feeds: [], items: [] };
  private listeners = new Set<() => void>();
  /** Feeds being refreshed right now. */
  refreshing = new Set<string>();
  /** Called with the articles a refresh brought in (not those of a newly followed feed). */
  onNewItems?: (items: RssItem[], feed: RssFeed) => void;
  /** Articles whose feed text was stored this session; others get it on their next refresh. */
  private indexed = new Set<string>();
  /** Refreshes under way, by feed. */
  private inflight = new Map<string, Promise<number>>();
  /** Called with each deleted feed and its saved articles (for the Trash). */
  onRemoved?: (feed: RssFeed, items: RssItem[]) => void | Promise<void>;
  onRestored?: (ids: string[]) => void;

  constructor(private readonly storage: RssStorage, private readonly fetchText: TextFetcher) {}

  async init() {
    this.lib = await this.storage.load();
    this.emit();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.lib;

  private emit() {
    this.lib = { ...this.lib };
    for (const fn of this.listeners) fn();
  }

  unreadCount(feedId?: string): number {
    let n = 0;
    for (const i of this.lib.items) if (!i.read && (!feedId || i.feedId === feedId)) n++;
    return n;
  }

  /** Finds the feed behind a feed or site address and follows it. Returns the feed (an existing one if already followed). */
  async follow(input: string, folder = ''): Promise<{ feed: RssFeed; existed: boolean }> {
    // Subreddits and YouTube channels or playlists have feeds at known addresses.
    const url = knownFeedFor(input) ?? normalizeInput(input);
    const known = this.lib.feeds.find((f) => sameUrl(f.url, url) || (f.siteUrl && sameUrl(f.siteUrl, url)));
    if (known) return known.unfollowedAt ? { feed: await this.refollow(known.id), existed: false } : { feed: known, existed: true };
    const { feedUrl, finalUrl, parsed } = await this.locate(url);
    const again = this.lib.feeds.find((f) => sameUrl(f.url, feedUrl) || sameUrl(f.url, finalUrl));
    if (again) {
      // Followed earlier under its redirected address: remember the one given, so it's recognized next time.
      if (!sameUrl(again.url, feedUrl)) await this.updateFeedUrl(again.id, feedUrl);
      if (again.unfollowedAt) return { feed: await this.refollow(again.id), existed: false };
      return { feed: this.lib.feeds.find((f) => f.id === again.id)!, existed: true };
    }
    const feed: RssFeed = {
      id: uid(),
      url: feedUrl,
      title: parsed.title || new URL(feedUrl).hostname.replace(/^www\./, ''),
      siteUrl: parsed.siteUrl,
      description: parsed.description,
      folder,
      lastFetchedAt: now(),
      lastError: null,
      createdAt: now(),
    };
    await this.storage.saveFeeds([feed]);
    this.lib.feeds = [...this.lib.feeds, feed];
    await this.merge(feed, parsed);
    this.emit();
    return { feed, existed: false };
  }

  /** The feed for an address: the address itself, a feed its page names, or a usual feed path on the site. */
  private async locate(url: string): Promise<{ feedUrl: string; finalUrl: string; parsed: ParsedFeed }> {
    const page = await this.fetchText(url);
    // Keep the address as given (redirects are followed on every refresh), so it matches catalogs and OPML.
    if (looksLikeFeed(page.body)) return { feedUrl: url, finalUrl: page.finalUrl || url, parsed: parseFeed(page.body, page.finalUrl || url) };
    const candidates = [...discoverFeeds(page.body, page.finalUrl || url), ...guessFeedUrls(page.finalUrl || url)];
    for (const c of candidates) {
      try {
        const res = await this.fetchText(c);
        if (looksLikeFeed(res.body)) return { feedUrl: c, finalUrl: res.finalUrl || c, parsed: parseFeed(res.body, res.finalUrl || c) };
      } catch {
        // Try the next one.
      }
    }
    throw new Error('Couldn’t find a feed on that site. Paste the feed’s own address if you know it.');
  }

  /** Adds new articles and updates changed ones, keeping read and starred marks. Returns how many were new. */
  private async merge(feed: RssFeed, parsed: ParsedFeed): Promise<RssItem[]> {
    const mine = this.lib.items.filter((i) => i.feedId === feed.id);
    const byGuid = new Map(mine.map((i) => [i.guid, i]));
    const changed: RssItem[] = [];
    const texts: { id: string; text: string }[] = [];
    const added: RssItem[] = [];
    const at = now();
    for (const { text, ...p } of parsed.items) {
      if (!p.guid || (!p.url && !p.title)) continue;
      const old = byGuid.get(p.guid);
      if (old) {
        if (old.title !== p.title || old.summary !== p.summary || old.url !== p.url || old.imageUrl !== p.imageUrl) {
          const next = { ...old, title: p.title, summary: p.summary, url: p.url, imageUrl: p.imageUrl || old.imageUrl, author: p.author, publishedAt: p.publishedAt ?? old.publishedAt };
          byGuid.set(p.guid, next);
          changed.push(next);
          if (text) texts.push({ id: old.id, text });
        } else if (text && !this.indexed.has(old.id)) {
          // Articles from before full-text search, or whose text was never stored, get it now.
          texts.push({ id: old.id, text });
        }
        continue;
      }
      const item: RssItem = { id: uid(), feedId: feed.id, ...p, read: false, starred: false, later: false, boards: [], note: '', highlights: [], fetchedAt: at };
      byGuid.set(p.guid, item);
      changed.push(item);
      if (text) texts.push({ id: item.id, text });
      added.push(item);
    }
    if (changed.length) await this.storage.saveItems(changed);
    if (texts.length) await this.storage.saveTexts(texts);
    for (const t of texts) this.indexed.add(t.id);
    // Keep the newest articles; starred, saved and annotated ones always stay.
    const all = [...byGuid.values()].sort((a, b) => (b.publishedAt ?? b.fetchedAt).localeCompare(a.publishedAt ?? a.fetchedAt));
    const drop = all.slice(ITEMS_PER_FEED).filter((i) => !isKept(i)).map((i) => i.id);
    if (drop.length) await this.storage.deleteItems(drop);
    const dropped = new Set(drop);
    this.lib.items = [...this.lib.items.filter((i) => i.feedId !== feed.id), ...all.filter((i) => !dropped.has(i.id))];
    return added;
  }

  /** Reads one feed again. Failures are kept on the feed, not thrown. */
  async refresh(feedId: string): Promise<number> {
    const feed = this.lib.feeds.find((f) => f.id === feedId);
    if (!feed || feed.unfollowedAt || this.refreshing.has(feedId)) return 0;
    const run = this.readFeed(feed);
    this.inflight.set(feedId, run);
    try {
      return await run;
    } finally {
      this.inflight.delete(feedId);
    }
  }

  /** Waits for refreshes of these feeds that are under way, so they can't undo a change. */
  private async settle(ids: string[]) {
    await Promise.all(ids.map((id) => this.inflight.get(id)?.catch(() => 0)));
  }

  private async readFeed(feed: RssFeed): Promise<number> {
    const feedId = feed.id;
    this.refreshing.add(feedId);
    this.emit();
    let added = 0;
    let next: RssFeed;
    try {
      const res = await this.fetchText(feed.url);
      // Unfollowed or deleted while it was being read: drop what came in.
      if (!this.isLive(feedId)) return this.dropRefresh(feedId);
      const parsed = parseFeed(res.body, res.finalUrl || feed.url);
      const fresh = await this.merge(feed, parsed);
      added = fresh.length;
      if (fresh.length) this.onNewItems?.(fresh, feed);
      next = { ...feed, siteUrl: feed.siteUrl || parsed.siteUrl, description: feed.description || parsed.description, lastFetchedAt: now(), lastError: null, failingSince: null };
    } catch (e) {
      next = { ...feed, lastFetchedAt: now(), lastError: e instanceof Error ? e.message : String(e), failingSince: feed.failingSince ?? now() };
    }
    if (!this.isLive(feedId)) return this.dropRefresh(feedId);
    await this.storage.saveFeeds([next]);
    this.lib.feeds = this.lib.feeds.map((f) => (f.id === feedId ? next : f));
    this.refreshing.delete(feedId);
    this.emit();
    return added;
  }

  /** Still here and followed. */
  private isLive(feedId: string) {
    const f = this.lib.feeds.find((x) => x.id === feedId);
    return !!f && !f.unfollowedAt;
  }

  private dropRefresh(feedId: string) {
    this.refreshing.delete(feedId);
    this.emit();
    return 0;
  }

  /** Reads every feed (or those not read for `olderThanMs`). Returns how many new articles came in. */
  async refreshAll(olderThanMs = 0): Promise<number> {
    const cutoff = Date.now() - olderThanMs;
    const queue = this.lib.feeds.filter((f) => isFollowed(f) && (!olderThanMs || !f.lastFetchedAt || Date.parse(f.lastFetchedAt) < cutoff)).map((f) => f.id);
    let added = 0;
    const work = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) added += await this.refresh(id);
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, work));
    return added;
  }

  private async patchItems(ids: string[], patch: (i: RssItem) => RssItem | null) {
    const want = new Set(ids);
    const changed: RssItem[] = [];
    const items = this.lib.items.map((i) => {
      if (!want.has(i.id)) return i;
      const next = patch(i);
      if (!next) return i;
      changed.push(next);
      return next;
    });
    if (!changed.length) return;
    await this.storage.saveItems(changed);
    this.lib.items = items;
    this.emit();
  }

  setRead(ids: string[], read: boolean) {
    return this.patchItems(ids, (i) => (i.read === read ? null : { ...i, read }));
  }

  /** Marks these articles read, if they were published (or came in) before `before`. Returns how many changed. */
  async markReadBefore(ids: string[], before: number): Promise<number> {
    const want = new Set(ids);
    const hit = this.lib.items.filter((i) => want.has(i.id) && !i.read && Date.parse(i.publishedAt ?? i.fetchedAt) < before).map((i) => i.id);
    await this.setRead(hit, true);
    return hit.length;
  }

  /** Marks every article read, or those of one feed. */
  markAllRead(feedId?: string) {
    return this.setRead(this.lib.items.filter((i) => !i.read && (!feedId || i.feedId === feedId)).map((i) => i.id), true);
  }

  setStarred(id: string, starred: boolean) {
    return this.patchItems([id], (i) => (i.starred === starred ? null : { ...i, starred }));
  }

  setLater(id: string, later: boolean) {
    return this.patchItems([id], (i) => (!!i.later === later ? null : { ...i, later }));
  }

  /** Puts the article on exactly these boards. */
  setBoards(id: string, boards: string[]) {
    const next = [...new Set(boards.map((b) => b.trim()).filter(Boolean))];
    return this.patchItems([id], (i) => (JSON.stringify(i.boards ?? []) === JSON.stringify(next) ? null : { ...i, boards: next }));
  }

  /** Renames a board on every article, or takes it off them when `to` is empty. */
  renameBoard(from: string, to: string) {
    const name = to.trim();
    const ids = this.lib.items.filter((i) => i.boards?.includes(from)).map((i) => i.id);
    return this.patchItems(ids, (i) => ({ ...i, boards: [...new Set((i.boards ?? []).flatMap((b) => (b === from ? (name ? [name] : []) : [b])))] }));
  }

  setNote(id: string, note: string) {
    return this.patchItems([id], (i) => ((i.note ?? '') === note ? null : { ...i, note }));
  }

  addHighlight(id: string, passage: string) {
    const text = passage.replace(/\s+/g, ' ').trim();
    if (!text) return Promise.resolve();
    return this.patchItems([id], (i) => ((i.highlights ?? []).includes(text) ? null : { ...i, highlights: [...(i.highlights ?? []), text] }));
  }

  removeHighlight(id: string, passage: string) {
    return this.patchItems([id], (i) => ({ ...i, highlights: (i.highlights ?? []).filter((h) => h !== passage) }));
  }

  /** Keeps the text the reader view found, so search covers the whole article. */
  saveText(id: string, text: string) {
    return this.storage.saveTexts([{ id, text: text.slice(0, TEXT_LIMIT) }]);
  }

  /** Articles whose full text has every word. */
  async searchText(words: string[]): Promise<Set<string>> {
    return new Set(words.length ? await this.storage.searchTexts(words) : []);
  }

  async updateFeed(id: string, patch: Partial<Pick<RssFeed, 'title' | 'folder'>>) {
    const feed = this.lib.feeds.find((f) => f.id === id);
    if (!feed) return;
    const next = { ...feed, ...patch };
    await this.storage.saveFeeds([next]);
    this.lib.feeds = this.lib.feeds.map((f) => (f.id === id ? next : f));
    this.emit();
  }

  private async updateFeedUrl(id: string, url: string) {
    const feed = this.lib.feeds.find((f) => f.id === id);
    if (!feed || this.lib.feeds.some((f) => f.id !== id && sameUrl(f.url, url))) return;
    const next = { ...feed, url };
    await this.storage.saveFeeds([next]);
    this.lib.feeds = this.lib.feeds.map((f) => (f.id === id ? next : f));
    this.emit();
  }

  /** Moves every feed in category `from` to `to` ('' for none). */
  async renameCategory(from: string, to: string) {
    const changed = this.lib.feeds.filter((f) => f.folder === from).map((f) => ({ ...f, folder: to.trim() }));
    if (!changed.length) return;
    await this.storage.saveFeeds(changed);
    const byId = new Map(changed.map((f) => [f.id, f]));
    this.lib.feeds = this.lib.feeds.map((f) => byId.get(f.id) ?? f);
    this.emit();
  }

  /** True when a feed with this address is already followed. */
  isFollowing(url: string) {
    return this.lib.feeds.some((f) => isFollowed(f) && sameUrl(f.url, url));
  }

  /**
   * Stops following feeds. A feed with starred, saved or annotated articles is kept, unread
   * and out of the feed list, so those articles stay; the rest of its articles go. Returns how
   * many saved articles were kept.
   */
  async unfollow(ids: string | string[]): Promise<number> {
    const want = new Set(typeof ids === 'string' ? [ids] : ids);
    await this.settle([...want]);
    const feeds = this.lib.feeds.filter((f) => want.has(f.id));
    const keptBy = new Map<string, number>();
    for (const i of this.lib.items) if (want.has(i.feedId) && isKept(i)) keptBy.set(i.feedId, (keptBy.get(i.feedId) ?? 0) + 1);
    const gone = feeds.filter((f) => !keptBy.has(f.id)).map((f) => f.id);
    const archived = feeds.filter((f) => keptBy.has(f.id)).map((f) => ({ ...f, unfollowedAt: f.unfollowedAt ?? now(), lastError: null, failingSince: null }));
    if (gone.length) await this.storage.deleteFeeds(gone);
    const drop = this.lib.items.filter((i) => keptBy.has(i.feedId) && !isKept(i)).map((i) => i.id);
    if (drop.length) await this.storage.deleteItems(drop);
    if (archived.length) await this.storage.saveFeeds(archived);
    const goneSet = new Set(gone);
    const dropSet = new Set(drop);
    const byId = new Map(archived.map((f) => [f.id, f]));
    this.lib.feeds = this.lib.feeds.filter((f) => !goneSet.has(f.id)).map((f) => byId.get(f.id) ?? f);
    this.lib.items = this.lib.items.filter((i) => !goneSet.has(i.feedId) && !dropSet.has(i.id));
    this.emit();
    return [...keptBy.values()].reduce((a, b) => a + b, 0);
  }

  /** Follows an unfollowed feed again and reads it. */
  async refollow(id: string): Promise<RssFeed> {
    const feed = this.lib.feeds.find((f) => f.id === id);
    if (!feed) throw new Error('That feed is gone.');
    if (feed.unfollowedAt) {
      const next = { ...feed, unfollowedAt: null };
      await this.storage.saveFeeds([next]);
      this.lib.feeds = this.lib.feeds.map((f) => (f.id === id ? next : f));
      this.emit();
      await this.refresh(id);
    }
    return this.lib.feeds.find((f) => f.id === id)!;
  }

  /** Removes feeds and every article from them, saved ones too. */
  async deleteFeeds(ids: string[]) {
    if (!ids.length) return;
    await this.settle(ids);
    const want = new Set(ids);
    const feeds = this.lib.feeds.filter((f) => want.has(f.id));
    // Saved articles go to the Trash with their feed; the others come back when it's read again.
    const kept = this.lib.items.filter((i) => want.has(i.feedId) && isKept(i));
    // Saved to the Trash first, so a failed save never loses the feed.
    for (const f of feeds) await this.onRemoved?.(f, kept.filter((i) => i.feedId === f.id));
    await this.storage.deleteFeeds(ids);
    this.lib.feeds = this.lib.feeds.filter((f) => !want.has(f.id));
    this.lib.items = this.lib.items.filter((i) => !want.has(i.feedId));
    this.emit();
  }

  /** Puts a deleted feed back, unfollowed if it was, with its saved articles. Returns false if it's here again already. */
  async restoreFeed(feed: RssFeed, items: RssItem[]): Promise<boolean> {
    if (this.lib.feeds.some((f) => f.id === feed.id || sameUrl(f.url, feed.url))) {
      this.onRestored?.([feed.id]);
      return false;
    }
    await this.storage.saveFeeds([feed]);
    this.lib.feeds = [...this.lib.feeds, feed];
    const back = items.filter((i) => !this.lib.items.some((x) => x.id === i.id));
    if (back.length) await this.storage.saveItems(back);
    this.lib.items = [...this.lib.items, ...back];
    this.emit();
    // Only now that it's back is its Trash copy dropped.
    this.onRestored?.([feed.id]);
    return true;
  }

  /** Follows the feeds in an OPML file without reading them yet. Returns the new feeds and how many were already followed. */
  async importOpml(xml: string): Promise<{ added: RssFeed[]; existing: number }> {
    const listed = parseOpml(xml);
    if (!listed.length) throw new Error('No feeds found in that file.');
    const added: RssFeed[] = [];
    let existing = 0;
    for (const o of listed) {
      let url: string;
      try {
        url = normalizeInput(o.url);
      } catch {
        continue;
      }
      const had = this.lib.feeds.find((f) => sameUrl(f.url, url));
      if (had?.unfollowedAt) {
        // Unfollowed earlier but kept for its saved articles: follow it again.
        const next = { ...had, unfollowedAt: null };
        await this.storage.saveFeeds([next]);
        this.lib.feeds = this.lib.feeds.map((f) => (f.id === had.id ? next : f));
        added.push(next);
        continue;
      }
      if (had || added.some((f) => sameUrl(f.url, url))) {
        existing++;
        continue;
      }
      added.push({ id: uid(), url, title: o.title || new URL(url).hostname, siteUrl: o.siteUrl, description: '', folder: o.folder, lastFetchedAt: null, lastError: null, createdAt: now() });
    }
    const fresh = added.filter((f) => !this.lib.feeds.some((x) => x.id === f.id));
    if (fresh.length) {
      await this.storage.saveFeeds(fresh);
      this.lib.feeds = [...this.lib.feeds, ...fresh];
    }
    if (added.length) this.emit();
    return { added, existing };
  }

  /** The followed feeds, for other feed readers. */
  exportOpml(): string {
    return toOpml(this.lib.feeds.filter(isFollowed).map((f) => ({ url: f.url, title: f.title, siteUrl: f.siteUrl, folder: f.folder })));
  }

  /**
   * Adds the feeds and saved articles from an RSS backup. Feeds already here stay as they are;
   * saved articles already here get the backup's stars, boards, notes and highlights added to
   * their own. Returns the feeds that were added and followed (to be read next) and counts.
   */
  async importBackup(text: string): Promise<{ backup: RssBackup; feeds: RssFeed[]; articles: number; merged: number; feedIdFor: (oldId: string) => string | null }> {
    const backup = parseRssBackup(text);
    const at = now();
    const newFeeds: RssFeed[] = [];
    const feedFor = new Map<string, RssFeed>();
    for (const b of backup.feeds) {
      const had = [...this.lib.feeds, ...newFeeds].find((f) => sameUrl(f.url, b.url));
      if (had) {
        feedFor.set(b.url, had);
        continue;
      }
      const f: RssFeed = {
        id: uid(), url: b.url, title: b.title || hostOrUrl(b.url), siteUrl: b.siteUrl, description: '', folder: b.folder,
        lastFetchedAt: null, lastError: null, failingSince: null, unfollowedAt: b.followed ? null : at, createdAt: b.createdAt ?? at,
      };
      newFeeds.push(f);
      feedFor.set(b.url, f);
    }
    if (newFeeds.length) {
      await this.storage.saveFeeds(newFeeds);
      this.lib.feeds = [...this.lib.feeds, ...newFeeds];
    }
    const changed: RssItem[] = [];
    let articles = 0;
    let merged = 0;
    const items = [...this.lib.items];
    const byKey = new Map(items.map((i, n) => [`${i.feedId}\u0000${i.guid}`, n]));
    for (const b of backup.items) {
      const feed = feedFor.get(b.feedUrl);
      if (!feed) continue;
      const key = `${feed.id}\u0000${b.guid}`;
      const at2 = byKey.get(key);
      if (at2 !== undefined) {
        const old = items[at2];
        const next: RssItem = {
          ...old,
          starred: old.starred || b.starred,
          later: !!old.later || b.later,
          read: old.read || b.read,
          boards: [...new Set([...(old.boards ?? []), ...b.boards])],
          note: old.note?.trim() ? (b.note && !old.note.includes(b.note) ? `${old.note}\n\n${b.note}` : old.note) : b.note,
          highlights: [...new Set([...(old.highlights ?? []), ...b.highlights])],
        };
        if (JSON.stringify(next) !== JSON.stringify(old)) {
          items[at2] = next;
          changed.push(next);
          merged++;
        }
        continue;
      }
      const item: RssItem = {
        id: uid(), feedId: feed.id, guid: b.guid, title: b.title, url: b.url, summary: b.summary, author: b.author, publishedAt: b.publishedAt,
        imageUrl: b.imageUrl, read: b.read, starred: b.starred, later: b.later, boards: b.boards, note: b.note, highlights: b.highlights, fetchedAt: b.fetchedAt ?? at,
      };
      byKey.set(key, items.length);
      items.push(item);
      changed.push(item);
      articles++;
    }
    if (changed.length) await this.storage.saveItems(changed);
    this.lib.items = items;
    this.emit();
    const ids = new Map(backup.feeds.flatMap((b) => (b.id && feedFor.get(b.url) ? [[b.id, feedFor.get(b.url)!.id] as const] : [])));
    return { backup, feeds: newFeeds.filter(isFollowed), articles, merged, feedIdFor: (oldId) => ids.get(oldId) ?? null };
  }
}

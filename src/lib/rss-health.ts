import { isKept, type RssFeed, type RssLibrary } from './rss-types';

const DAY = 24 * 60 * 60 * 1000;
/** A feed with no new article for this long is quiet. */
export const QUIET_DAYS = 90;
/** A feed failing for this long is likely gone for good. */
export const DEAD_DAYS = 14;

export type FeedStatus = 'broken' | 'dead' | 'quiet' | 'new' | 'ok' | 'unfollowed';

export interface FeedHealth {
  feed: RssFeed;
  status: FeedStatus;
  /** Newest article's date (published, else when it came in), or null when it has none. */
  newestAt: string | null;
  /** Articles from the last 30 days. */
  lastMonth: number;
  /** Saved articles (starred, read later, boards, notes). */
  saved: number;
}

const when = (i: { publishedAt: string | null; fetchedAt: string }) => {
  const t = Date.parse(i.publishedAt ?? i.fetchedAt);
  // A date in the future is a feed's mistake; count it as when it came in.
  return Number.isNaN(t) ? Date.parse(i.fetchedAt) : t;
};

/** How each feed is doing: failing, failing for weeks, quiet for months, or fine. */
export function feedHealth(lib: RssLibrary, now = Date.now()): FeedHealth[] {
  const newest = new Map<string, number>();
  const month = new Map<string, number>();
  const saved = new Map<string, number>();
  for (const i of lib.items) {
    const t = Math.min(when(i), now);
    if (t > (newest.get(i.feedId) ?? -Infinity)) newest.set(i.feedId, t);
    if (now - t < 30 * DAY) month.set(i.feedId, (month.get(i.feedId) ?? 0) + 1);
    if (isKept(i)) saved.set(i.feedId, (saved.get(i.feedId) ?? 0) + 1);
  }
  return lib.feeds.map((feed) => {
    const n = newest.get(feed.id);
    let status: FeedStatus;
    if (feed.unfollowedAt) status = 'unfollowed';
    else if (feed.lastError) status = feed.failingSince && now - Date.parse(feed.failingSince) >= DEAD_DAYS * DAY ? 'dead' : 'broken';
    else if (!feed.lastFetchedAt) status = 'new';
    else if (n === undefined ? now - Date.parse(feed.createdAt) >= QUIET_DAYS * DAY : now - n >= QUIET_DAYS * DAY) status = 'quiet';
    else status = 'ok';
    return { feed, status, newestAt: n === undefined ? null : new Date(n).toISOString(), lastMonth: month.get(feed.id) ?? 0, saved: saved.get(feed.id) ?? 0 };
  });
}

/** Feeds that need a look: failing or quiet. */
export const needsLook = (h: FeedHealth) => h.status === 'broken' || h.status === 'dead' || h.status === 'quiet';

export interface RssFeed {
  id: string;
  /** The feed's own address (RSS or Atom). */
  url: string;
  title: string;
  siteUrl: string;
  description: string;
  /** Optional folder, e.g. from an OPML import. */
  folder: string;
  lastFetchedAt: string | null;
  /** Why the last refresh failed, or null. */
  lastError: string | null;
  createdAt: string;
}

export interface RssItem {
  id: string;
  feedId: string;
  guid: string;
  title: string;
  url: string;
  summary: string;
  author: string;
  publishedAt: string | null;
  imageUrl: string;
  read: boolean;
  starred: boolean;
  /** Saved for later; like starred articles, never cleared. */
  later: boolean;
  /** Boards the article is on, by name. */
  boards: string[];
  /** The reader's own note. */
  note: string;
  /** Passages highlighted in the reader view, as their text. */
  highlights: string[];
  fetchedAt: string;
}

export interface RssLibrary {
  feeds: RssFeed[];
  items: RssItem[];
}

/** Articles kept per feed; older ones are dropped, except those the reader kept (see `isKept`). */
export const ITEMS_PER_FEED = 200;

/** Starred, Read later, on a board, or with notes: never cleared from the feed. */
export const isKept = (i: RssItem) => i.starred || !!i.later || !!i.boards?.length || !!i.note || !!i.highlights?.length;

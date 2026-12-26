import type { RssItem } from './rss-types';
import { fold } from './view';

/** A word or phrase that hides articles (mute) or flags them (priority), in every feed or one. */
export interface RssRule {
  id: string;
  kind: 'mute' | 'priority';
  text: string;
  /** A feed's id, or '' for every feed. */
  feedId: string;
}

export interface RssFilterPrefs {
  rules: RssRule[];
  /** Hide an article when another feed already has the same link or title. */
  hideDuplicates: boolean;
  /** Desktop notifications for new priority articles. */
  notify: boolean;
}

export const FILTERS_PREF = 'tubemarks.rss-filters';
export const DEFAULT_FILTERS: RssFilterPrefs = { rules: [], hideDuplicates: true, notify: false };

export function readFilters(raw: string | null): RssFilterPrefs {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== 'object') return DEFAULT_FILTERS;
    const rules = Array.isArray(v.rules)
      ? v.rules.filter((r: RssRule) => r && (r.kind === 'mute' || r.kind === 'priority') && typeof r.text === 'string' && r.text.trim())
      : [];
    return { rules, hideDuplicates: v.hideDuplicates !== false, notify: v.notify === true };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function loadFilters(): RssFilterPrefs {
  try {
    return readFilters(localStorage.getItem(FILTERS_PREF));
  } catch {
    return DEFAULT_FILTERS;
  }
}

/**
 * Whether the rule's text is in the article's title or summary. Matching ignores case and
 * accents, and goes by whole words, so "AI" doesn't match "said".
 */
export function matches(rule: RssRule, item: RssItem): boolean {
  if (rule.feedId && rule.feedId !== item.feedId) return false;
  const want = fold(rule.text).trim();
  if (!want) return false;
  const hay = ` ${fold(`${item.title} ${item.summary}`).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const needle = ` ${want.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  return needle.trim() !== '' && hay.includes(needle);
}

/** The first priority rule an article matches, if any. */
export const priorityRule = (rules: RssRule[], item: RssItem) => rules.find((r) => r.kind === 'priority' && matches(r, item));
export const isMuted = (rules: RssRule[], item: RssItem) => rules.some((r) => r.kind === 'mute' && matches(r, item));

/** An article link without tracking parameters, scheme or "www", for spotting the same story twice. */
export function linkKey(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|ref$|source$)/i.test(k)) u.searchParams.delete(k);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

const titleKey = (t: string) => fold(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Ids of articles that repeat an earlier one in `items` (same link, or same title of at least
 * five words), so only the first of each story is shown.
 */
export function duplicateIds(items: RssItem[]): Set<string> {
  const links = new Set<string>();
  const titles = new Set<string>();
  const dupes = new Set<string>();
  for (const i of items) {
    const l = i.url ? linkKey(i.url) : '';
    const t = titleKey(i.title);
    const longTitle = t.split(' ').length >= 5;
    if ((l && links.has(l)) || (longTitle && titles.has(t))) {
      dupes.add(i.id);
      continue;
    }
    if (l) links.add(l);
    if (longTitle) titles.add(t);
  }
  return dupes;
}

/** Ready-made feed addresses for topics: a Google News search, a subreddit, a YouTube channel id. */
export function googleNewsFeed(query: string, region = 'IN', lang = 'en'): string {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query.trim())}&hl=${lang}-${region}&gl=${region}&ceid=${region}:${lang}`;
}

export function redditFeed(input: string): string | null {
  const m = input.trim().match(/^(?:https?:\/\/(?:www\.|old\.)?reddit\.com)?\/?r\/([A-Za-z0-9_]{2,21})\/?/i) ?? input.trim().match(/^([A-Za-z0-9_]{2,21})$/);
  return m ? `https://www.reddit.com/r/${m[1]}/.rss` : null;
}

/** Names the feed behind a pasted address when it has a well-known feed form, else null. */
export function knownFeedFor(input: string): string | null {
  const t = input.trim();
  if (/^(https?:\/\/)?(www\.|old\.)?reddit\.com\/r\/[^/?#]+\/?$/i.test(t) || /^r\/[A-Za-z0-9_]+$/i.test(t)) return redditFeed(t.replace(/^https?:\/\/(www\.|old\.)?reddit\.com/i, ''));
  const yt = t.match(/youtube\.com\/channel\/(UC[\w-]{20,})/i);
  if (yt) return `https://www.youtube.com/feeds/videos.xml?channel_id=${yt[1]}`;
  const pl = t.match(/youtube\.com\/(?:playlist|watch)\?.*\blist=([\w-]+)/i);
  if (pl) return `https://www.youtube.com/feeds/videos.xml?playlist_id=${pl[1]}`;
  return null;
}


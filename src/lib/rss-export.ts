import { readFilters, type RssFilterPrefs } from './rss-filters';
import { isFollowed, isKept, type RssFeed, type RssItem, type RssLibrary } from './rss-types';

export const RSS_BACKUP_FORMAT = 'tubemarks-rss';
export const RSS_BACKUP_VERSION = 1;

/** A feed in an RSS backup, matched to feeds already here by its address. */
export interface BackupFeed {
  /** The feed's id where the backup was made, so feed-only filter rules can follow it. */
  id?: string;
  url: string;
  title: string;
  siteUrl: string;
  folder: string;
  /** False for a feed that was unfollowed but kept for its saved articles. */
  followed: boolean;
  createdAt?: string;
}

/** A saved article in an RSS backup. */
export interface BackupItem {
  feedUrl: string;
  guid: string;
  title: string;
  url: string;
  summary: string;
  author: string;
  publishedAt: string | null;
  imageUrl: string;
  read: boolean;
  starred: boolean;
  later: boolean;
  boards: string[];
  note: string;
  highlights: string[];
  fetchedAt?: string;
}

/** Settings of the RSS tab that live outside the database. */
export interface RssBackupPrefs {
  filters?: RssFilterPrefs;
  categories?: string[];
  boards?: string[];
}

export interface RssBackup {
  feeds: BackupFeed[];
  items: BackupItem[];
  prefs: RssBackupPrefs;
}

/** Starred, Read later, on a board, or with notes or highlights: newest first. */
export function savedItems(lib: RssLibrary): RssItem[] {
  return lib.items.filter(isKept).sort((a, b) => (b.publishedAt ?? b.fetchedAt).localeCompare(a.publishedAt ?? a.fetchedAt));
}

/**
 * Every feed (with its category) and every saved article with its marks, boards, note and
 * highlights, plus the tab's filters, categories and boards. Ordinary articles aren't kept:
 * the feeds bring them back.
 */
export function exportRssBackup(lib: RssLibrary, prefs: RssBackupPrefs, at = new Date()): string {
  const urlOf = new Map(lib.feeds.map((f) => [f.id, f.url]));
  const feeds: BackupFeed[] = lib.feeds.map((f) => ({ id: f.id, url: f.url, title: f.title, siteUrl: f.siteUrl, folder: f.folder, followed: isFollowed(f), createdAt: f.createdAt }));
  const items: BackupItem[] = savedItems(lib).flatMap((i) => {
    const feedUrl = urlOf.get(i.feedId);
    if (!feedUrl) return [];
    return [{
      feedUrl, guid: i.guid, title: i.title, url: i.url, summary: i.summary, author: i.author, publishedAt: i.publishedAt, imageUrl: i.imageUrl,
      read: i.read, starred: i.starred, later: !!i.later, boards: i.boards ?? [], note: i.note ?? '', highlights: i.highlights ?? [], fetchedAt: i.fetchedAt,
    }];
  });
  return JSON.stringify({ format: RSS_BACKUP_FORMAT, version: RSS_BACKUP_VERSION, exportedAt: at.toISOString(), feeds, items, prefs }, null, 1);
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []);

export function parseRssBackup(text: string): RssBackup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t an RSS backup.');
  }
  if (!data || data.format !== RSS_BACKUP_FORMAT || !Array.isArray(data.feeds)) throw new Error('That file isn’t an RSS backup.');
  if (typeof data.version === 'number' && data.version > RSS_BACKUP_VERSION) throw new Error(`This backup was made by a newer version of TubeMarks (format ${data.version}).`);
  const feeds: BackupFeed[] = data.feeds
    .filter((f: any) => f && typeof f.url === 'string' && /^https?:\/\//i.test(f.url))
    .map((f: any) => ({ id: str(f.id) || undefined, url: f.url, title: str(f.title), siteUrl: str(f.siteUrl), folder: str(f.folder), followed: f.followed !== false, createdAt: str(f.createdAt) || undefined }));
  const items: BackupItem[] = (Array.isArray(data.items) ? data.items : [])
    .filter((i: any) => i && typeof i.feedUrl === 'string' && typeof i.guid === 'string' && i.guid)
    .map((i: any) => ({
      feedUrl: i.feedUrl, guid: i.guid, title: str(i.title), url: str(i.url), summary: str(i.summary), author: str(i.author),
      publishedAt: str(i.publishedAt) || null, imageUrl: str(i.imageUrl), read: !!i.read, starred: !!i.starred, later: !!i.later,
      boards: strList(i.boards), note: str(i.note), highlights: strList(i.highlights), fetchedAt: str(i.fetchedAt) || undefined,
    }));
  const p = data.prefs && typeof data.prefs === 'object' ? data.prefs : {};
  const prefs: RssBackupPrefs = {
    filters: p.filters ? readFilters(JSON.stringify(p.filters)) : undefined,
    categories: strList(p.categories),
    boards: strList(p.boards),
  };
  return { feeds, items, prefs };
}

/** Filters from a backup added to the ones here: same words are kept once, feed rules follow their feed by address. */
export function mergeFilters(mine: RssFilterPrefs, theirs: RssFilterPrefs | undefined, feedIdFor: (oldFeedId: string) => string | null): RssFilterPrefs {
  if (!theirs) return mine;
  const key = (r: { kind: string; text: string; feedId: string }) => `${r.kind}\u0000${r.text.trim().toLowerCase()}\u0000${r.feedId}`;
  const have = new Set(mine.rules.map(key));
  const rules = [...mine.rules];
  for (const r of theirs.rules) {
    const feedId = r.feedId ? feedIdFor(r.feedId) : '';
    if (feedId === null) continue;
    const next = { ...r, id: crypto.randomUUID(), feedId };
    if (have.has(key(next))) continue;
    have.add(key(next));
    rules.push(next);
  }
  return { ...mine, rules };
}

// ---------- readable exports ----------

function dateText(iso: string | null): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return new Date(iso).toISOString().slice(0, 10);
}

function marks(i: RssItem): string[] {
  return [i.starred && 'Starred', i.later && 'Read later', ...(i.boards ?? []).map((b) => `Board: ${b}`)].filter((x): x is string => !!x);
}

/** One line of Markdown text: no line breaks, and link brackets escaped. */
const mdLine = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/([\\[\]])/g, '\\$1');

/** Saved articles as Markdown: title and link, feed and date, marks, the note, then each highlight as a quote. */
export function savedToMarkdown(items: RssItem[], feeds: RssFeed[], title: string, at = new Date()): string {
  const feedTitle = new Map(feeds.map((f) => [f.id, f.title]));
  const out = [`# ${mdLine(title)}`, '', `Exported from TubeMarks on ${at.toISOString().slice(0, 10)}: ${items.length} article${items.length === 1 ? '' : 's'}.`, ''];
  for (const i of items) {
    const name = mdLine(i.title || i.url || '(untitled)');
    out.push(i.url ? `## [${name}](<${i.url}>)` : `## ${name}`);
    const meta = [feedTitle.get(i.feedId), i.author, dateText(i.publishedAt ?? i.fetchedAt)].filter(Boolean).map((m) => mdLine(m!));
    if (meta.length) out.push('', `*${meta.join(' · ')}*`);
    const m = marks(i);
    if (m.length) out.push('', m.map(mdLine).join(' · '));
    if (i.note?.trim()) out.push('', '**Note**', '', i.note.trim());
    if (i.highlights?.length) {
      out.push('', '**Highlights**');
      for (const h of i.highlights) out.push('', `> ${h.replace(/\s+/g, ' ').trim()}`);
    }
    out.push('');
  }
  return out.join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeHref = (u: string) => (/^https?:\/\//i.test(u) ? esc(u) : '');

/** Saved articles as a web page that opens in any browser, with no scripts. */
export function savedToHtml(items: RssItem[], feeds: RssFeed[], title: string, at = new Date()): string {
  const feedTitle = new Map(feeds.map((f) => [f.id, f.title]));
  const body = items
    .map((i) => {
      const name = esc(i.title || i.url || '(untitled)');
      const href = safeHref(i.url);
      const meta = [feedTitle.get(i.feedId), i.author, dateText(i.publishedAt ?? i.fetchedAt)].filter(Boolean).map((m) => esc(m!)).join(' · ');
      const m = marks(i).map((x) => `<span class="mark">${esc(x)}</span>`).join(' ');
      const note = i.note?.trim() ? `<div class="note"><b>Note</b>${i.note.trim().split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : '';
      const hl = i.highlights?.length ? `<div class="hl"><b>Highlights</b>${i.highlights.map((h) => `<blockquote>${esc(h)}</blockquote>`).join('')}</div>` : '';
      return `<article><h2>${href ? `<a href="${href}">${name}</a>` : name}</h2>${meta ? `<div class="meta">${meta}</div>` : ''}${m ? `<div>${m}</div>` : ''}${note}${hl}</article>`;
    })
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font:16px/1.55 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1d1d1f;background:#fff}
@media (prefers-color-scheme:dark){body{color:#e8e8ea;background:#16161a}a{color:#8ab4ff}.mark{background:#2a2a33!important}blockquote{border-color:#555!important}}
h1{font-size:28px;margin-bottom:4px}.sub{color:#777;margin-bottom:28px}
article{border-top:1px solid #8884;padding:18px 0}h2{font-size:19px;margin:0 0 4px}
.meta{color:#777;font-size:14px;margin-bottom:6px}.mark{display:inline-block;font-size:12px;background:#eef;border-radius:10px;padding:1px 8px;margin:2px 4px 2px 0}
.note,.hl{margin-top:10px}.note p{margin:4px 0}blockquote{margin:6px 0;padding:2px 12px;border-left:3px solid #c9a227}
</style></head><body>
<h1>${esc(title)}</h1><div class="sub">Exported from TubeMarks on ${at.toISOString().slice(0, 10)}: ${items.length} article${items.length === 1 ? '' : 's'}.</div>
${body}
</body></html>
`;
}

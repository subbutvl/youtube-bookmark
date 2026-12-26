import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { useFocusRequest } from './components/SearchAll';
import { IconBookmark, IconClock, IconEdit, IconFilter, IconExternal, IconGrid, IconLink, IconList, IconReader, IconRefresh, IconRss, IconSearch, IconStar, IconSun, IconTrash } from './components/Icons';
import { ReaderView } from './components/ReaderView';
import { BoardMenu } from './components/BoardMenu';
import { NotesPanel } from './components/NotesPanel';
import { FiltersDialog } from './components/FiltersDialog';
import { ActionMenu } from './components/ActionMenu';
import { FeedHealthDialog } from './components/FeedHealthDialog';
import { exportRssBackup, mergeFilters, savedItems, savedToHtml, savedToMarkdown } from './lib/rss-export';
import { feedHealth, needsLook } from './lib/rss-health';
import { duplicateIds, isMuted, priorityRule, readFilters, type RssFilterPrefs } from './lib/rss-filters';
import { FeedCatalogDialog } from './components/FeedCatalogDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { ShowMore } from './components/ShowMore';
import { WebDrawer } from './components/WebDrawer';
import { STARTER_CATEGORIES } from './lib/feed-catalog';
import { SECTION_LABELS } from './lib/link-types';
import { openExternal, pickTextFile, saveTextFile } from './lib/platform';
import { isFollowed, type RssFeed, type RssItem } from './lib/rss-types';
import { isTauri } from './lib/storage';
import { fold } from './lib/view';
import { errorText, useLinkStore, usePref, useRss, useRssStore, useToast, type Density, type Shell } from './state';

/**
 * All, Today, Read later, Starred, Notes, a feed's id, a category as `cat:<name>` ('cat:' is
 * Uncategorized), or a board as `board:<name>`.
 */
type Scope = 'all' | 'today' | 'priority' | 'later' | 'starred' | 'notes' | string;
const catScope = (name: string) => `cat:${name}`;
const boardScope = (name: string) => `board:${name}`;
const BUILT_IN = new Set(['all', 'today', 'priority', 'later', 'starred', 'notes']);
/** Lists that show every article in them, read or not. */
const isSaved = (scope: string) => scope === 'later' || scope === 'starred' || scope === 'notes' || scope.startsWith('board:');
const hasNotes = (i: RssItem) => !!i.note || !!i.highlights?.length;
const DAY = 24 * 60 * 60 * 1000;
const isRecent = (i: RssItem, now: number) => now - Date.parse(i.publishedAt ?? i.fetchedAt) < DAY;

type Layout = 'magazine' | 'titles' | 'cards';
type ReaderSize = 'small' | 'medium' | 'large';

function readList(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** A category dropdown that can also make a new category in place. */
function CategoryPicker({ value, categories, onChange, label }: { value: string; categories: string[]; onChange: (name: string) => void; label: string }) {
  const [adding, setAdding] = useState<string | null>(null);
  if (adding !== null) {
    const done = () => {
      if (adding.trim()) onChange(adding.trim());
      setAdding(null);
    };
    return (
      <input
        className="input cat-new"
        autoFocus
        aria-label="New category name"
        placeholder="New category"
        value={adding}
        onChange={(e) => setAdding(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done();
          if (e.key === 'Escape') {
            e.stopPropagation();
            setAdding(null);
          }
        }}
        onBlur={done}
      />
    );
  }
  return (
    <select className="select" aria-label={label} title={label} value={value} onChange={(e) => (e.target.value === '\u0000new' ? setAdding('') : onChange(e.target.value))}>
      <option value="">No category</option>
      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
      <option value={'\u0000new'}>New category…</option>
    </select>
  );
}

/** Articles drawn at a time. */
const PAGE = 150;

function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const mins = Math.round((now - Date.parse(iso)) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function FeedIcon({ feed, size = 16 }: { feed: RssFeed; size?: number }) {
  const [failed, setFailed] = useState(false);
  const domain = hostOf(feed.siteUrl || feed.url);
  if (failed || !domain) return <span className="feed-icon" style={{ width: size, height: size }}><IconRss size={size - 4} /></span>;
  return <img className="site-icon" src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

/** The RSS reader: feeds in the sidebar, their newest articles in the middle, an article opens in the drawer. */
export function RssView({ shell }: { shell: Shell }) {
  const store = useRssStore();
  const linkStore = useLinkStore();
  const lib = useRss();
  const toast = useToast();
  const { theme, setThemePref } = shell;
  const [scope, setScope] = useState<Scope>('all');
  const [show, setShow] = usePref<'unread' | 'all'>('rss-show', 'unread');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmUnfollow, setConfirmUnfollow] = useState(false);
  const [catalog, setCatalog] = useState(false);
  const [health, setHealth] = useState(false);
  const [settings, setSettings] = useState(false);
  const [density, setDensity] = usePref<Density>('density', 'comfortable');
  const [catPref, setCatPref] = usePref<string>('rss-categories', JSON.stringify(STARTER_CATEGORIES));
  const [boardPref, setBoardPref] = usePref<string>('rss-boards', '[]');
  const [notesOpen, setNotesOpen] = useState(false);
  const [filtersRaw, setFiltersRaw] = usePref<string>('rss-filters', '');
  const filters = useMemo(() => readFilters(filtersRaw || null), [filtersRaw]);
  const setFilters = (f: RssFilterPrefs) => setFiltersRaw(JSON.stringify(f));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showMuted, setShowMuted] = useState(false);
  const [addToPref, setAddToPref] = usePref<string>('rss-add-to', '');
  const [limit, setLimit] = useState(PAGE);
  const [layout, setLayout] = usePref<Layout>('rss-layout', 'magazine');
  const [openAs, setOpenAs] = usePref<'reader' | 'web'>('rss-open-as', 'reader');
  const [readerSize, setReaderSize] = usePref<ReaderSize>('rss-reader-size', 'medium');
  const [scrollRead, setScrollRead] = usePref<'on' | 'off'>('rss-scroll-read', 'off');
  // "Today" is the last 24 hours; checked again every few minutes while the tab is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5 * 60_000);
    return () => window.clearInterval(t);
  }, []);
  // Articles read since the list was opened stay in an Unread list until the feed changes.
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setKeep(new Set());
    setLimit(PAGE);
    setConfirmUnfollow(false);
    setRenaming(null);
  }, [scope, show]);

  // Every feed, for article labels; unfollowed ones are kept only for their saved articles.
  const feedById = useMemo(() => new Map(lib.feeds.map((f) => [f.id, f])), [lib.feeds]);
  const followedFeeds = useMemo(() => lib.feeds.filter(isFollowed), [lib.feeds]);
  const isOff = useCallback((i: RssItem) => !!feedById.get(i.feedId)?.unfollowedAt, [feedById]);
  const unreadBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of lib.items) if (!i.read && !isOff(i)) m.set(i.feedId, (m.get(i.feedId) ?? 0) + 1);
    return m;
  }, [lib.items, isOff]);
  const problems = useMemo(() => feedHealth(lib).filter(needsLook).length, [lib]);
  const totalUnread = [...unreadBy.values()].reduce((a, b) => a + b, 0);
  const starred = lib.items.filter((i) => i.starred).length;
  const laterCount = lib.items.filter((i) => i.later).length;
  const todayUnread = useMemo(() => lib.items.filter((i) => !i.read && !isOff(i) && isRecent(i, now)).length, [lib.items, now, isOff]);
  const notesCount = lib.items.filter(hasNotes).length;
  const hasPriority = filters.rules.some((r) => r.kind === 'priority');
  // Each article's priority word, and whether a mute word hides it.
  const marks = useMemo(() => {
    const prio = new Map<string, string>();
    const muted = new Set<string>();
    if (!filters.rules.length) return { prio, muted };
    for (const i of lib.items) {
      if (isMuted(filters.rules, i)) muted.add(i.id);
      else {
        const r = priorityRule(filters.rules, i);
        if (r) prio.set(i.id, r.text);
      }
    }
    return { prio, muted };
  }, [lib.items, filters.rules]);
  const priorityUnread = useMemo(() => lib.items.filter((i) => !i.read && !isOff(i) && marks.prio.has(i.id)).length, [lib.items, marks, isOff]);
  const category = scope.startsWith('cat:') ? scope.slice(4) : null;
  const board = scope.startsWith('board:') ? scope.slice(6) : null;
  const scopeFeed = !BUILT_IN.has(scope) && category === null && board === null ? feedById.get(scope) : undefined;
  const feed = scopeFeed && isFollowed(scopeFeed) ? scopeFeed : undefined;
  useEffect(() => {
    if (!BUILT_IN.has(scope) && category === null && board === null && !feed) setScope('all');
  }, [scope, category, board, feed]);

  const boards = useMemo(() => {
    const names = new Set([...readList(boardPref), ...lib.items.flatMap((i) => i.boards ?? [])]);
    return [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [boardPref, lib.items]);
  const boardCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of lib.items) for (const b of i.boards ?? []) m.set(b, (m.get(b) ?? 0) + 1);
    return m;
  }, [lib.items]);
  const setItemBoards = (i: RssItem, next: string[]) => {
    const known = new Set(readList(boardPref));
    const added = next.filter((b) => !known.has(b));
    if (added.length) setBoardPref(JSON.stringify([...known, ...added]));
    const joined = next.filter((b) => !(i.boards ?? []).includes(b));
    void store.setBoards(i.id, next).then(() => joined.length && toast({ text: `Saved to ${joined.join(', ')}.` }));
  };

  // Full-text search: articles whose stored text matches, beyond titles and summaries.
  const [fullText, setFullText] = useState<Set<string>>(new Set());
  useEffect(() => {
    const words = deferredQuery.trim().split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return setFullText(new Set());
    let live = true;
    void store.searchText(words).then((ids) => live && setFullText(ids)).catch(() => {});
    return () => {
      live = false;
    };
  }, [deferredQuery, store]);

  const categories = useMemo(() => {
    const names = new Set([...readList(catPref), ...followedFeeds.map((f) => f.folder).filter(Boolean)]);
    return [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [catPref, followedFeeds]);
  const addCategory = (name: string) => {
    if (!categories.some((c) => c.toLowerCase() === name.toLowerCase())) setCatPref(JSON.stringify([...readList(catPref), name]));
  };
  const known = (name: string) => categories.find((c) => c.toLowerCase() === name.toLowerCase()) ?? name;
  // New feeds go to the category being looked at, else the last one picked.
  const addTo = category ?? feed?.folder ?? (categories.includes(addToPref) ? addToPref : '');
  const pickAddTo = (name: string) => {
    addCategory(name);
    setAddToPref(name);
    if (category !== null) setScope(catScope(name));
  };
  const setFeedCategory = (f: RssFeed, name: string) => {
    addCategory(name);
    void store.updateFeed(f.id, { folder: known(name) }).then(() => toast({ text: name ? `${f.title} moved to ${known(name)}.` : `${f.title} has no category now.` }));
  };

  const folders = useMemo(() => {
    const m = new Map<string, RssFeed[]>();
    for (const f of [...followedFeeds].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))) {
      m.set(f.folder, [...(m.get(f.folder) ?? []), f]);
    }
    return [...m.entries()].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)));
  }, [followedFeeds]);

  /** Whether an article belongs to the list being looked at, before the Unread, search and mute filters. */
  const inScope = useCallback(
    (i: RssItem) => {
      // Articles of unfollowed feeds show only in the lists the reader made.
      if (!isSaved(scope) && isOff(i)) return false;
      if (scope === 'priority') return marks.prio.has(i.id);
      if (scope === 'starred') return i.starred;
      if (scope === 'later') return !!i.later;
      if (scope === 'today') return isRecent(i, now);
      if (scope === 'notes') return hasNotes(i);
      if (board !== null) return !!i.boards?.includes(board);
      if (category !== null) return (feedById.get(i.feedId)?.folder ?? '') === category;
      return scope === 'all' || i.feedId === scope;
    },
    [scope, board, category, feedById, marks, now, isOff],
  );

  const { items, mutedCount } = useMemo(() => {
    const words = fold(deferredQuery).split(/\s+/).filter(Boolean);
    let mutedCount = 0;
    const list = lib.items
      .filter((i) => {
        if (!inScope(i)) return false;
        if (show === 'unread' && !isSaved(scope) && i.read && !keep.has(i.id)) return false;
        if (words.length && !fullText.has(i.id)) {
          const hay = fold(`${i.title} ${i.summary} ${i.author} ${feedById.get(i.feedId)?.title ?? ''} ${i.note ?? ''} ${(i.highlights ?? []).join(' ')}`);
          if (!words.every((w) => hay.includes(w))) return false;
        }
        // Muted articles stay out of feed lists, but not out of lists the reader made.
        if (marks.muted.has(i.id) && !isSaved(scope)) {
          mutedCount++;
          if (!showMuted) return false;
        }
        return true;
      })
      .sort((a, b) => (b.publishedAt ?? b.fetchedAt).localeCompare(a.publishedAt ?? a.fetchedAt));
    if (!filters.hideDuplicates || isSaved(scope)) return { items: list, mutedCount };
    // The oldest copy of a story is the one kept, so its read mark holds when others arrive.
    const dupes = duplicateIds([...list].reverse());
    return { items: list.filter((i) => !dupes.has(i.id)), mutedCount };
  }, [lib.items, inScope, scope, show, keep, deferredQuery, feedById, fullText, marks, showMuted, filters.hideDuplicates]);

  // Mark as read: everything in this list, or only what is older than a day or a week.
  const scopeUnread = useMemo(() => lib.items.filter((i) => !i.read && inScope(i)), [lib.items, inScope]);
  const markRead = async (olderThanDays: number) => {
    const ids = scopeUnread.map((i) => i.id);
    const n = await store.markReadBefore(ids, olderThanDays ? Date.now() - olderThanDays * DAY : Infinity);
    setKeep(new Set());
    toast({ text: n ? `Marked ${n.toLocaleString()} article${n === 1 ? '' : 's'} read.` : 'Nothing to mark read.' });
  };
  const olderCount = (days: number) => {
    const cut = Date.now() - days * DAY;
    return scopeUnread.filter((i) => Date.parse(i.publishedAt ?? i.fetchedAt) < cut).length;
  };

  const opened = openId ? lib.items.find((i) => i.id === openId) : undefined;

  // The search across every tab asks to show a feed or an article, or to search for something.
  useFocusRequest('rss', (r) => {
    if (r.id?.startsWith('feed:')) {
      setQuery('');
      setScope(r.id.slice(5));
      return;
    }
    const item = r.id ? store.getSnapshot().items.find((i) => i.id === r.id) : undefined;
    setScope('all');
    setShow('all');
    setQuery(item ? '' : r.query);
    if (item) {
      setCursor(item.id);
      setOpenId(item.id);
      if (!item.read) void store.setRead([item.id], true);
    }
  });

  const open = useCallback(
    (i: RssItem) => {
      if (!i.url) return;
      setKeep((k) => new Set(k).add(i.id));
      setCursor(i.id);
      setOpenId(i.id);
      void store.setRead([i.id], true);
    },
    [store],
  );

  const toggleLater = (i: RssItem) => {
    void store.setLater(i.id, !i.later).then(() => toast({ text: i.later ? 'Removed from Read later.' : 'Saved to Read later.' }));
  };

  const openInBrowser = (i: RssItem) => {
    if (!i.url) return;
    void openExternal(i.url);
    setKeep((k) => new Set(k).add(i.id));
    void store.setRead([i.id], true);
  };

  // Mark as read on scroll: an unread article is read once it scrolls off the top of the list.
  useEffect(() => {
    const list = listRef.current;
    const root = list?.closest('.main');
    if (scrollRead !== 'on' || !list || !root) return;
    const unread = new Set(items.filter((i) => !i.read).map((i) => i.id));
    const io = new IntersectionObserver(
      (entries) => {
        const top = root.getBoundingClientRect().top;
        const ids = entries
          .filter((e) => !e.isIntersecting && e.boundingClientRect.bottom <= top)
          .map((e) => (e.target as HTMLElement).dataset.id!)
          .filter((id) => unread.has(id));
        if (!ids.length) return;
        for (const id of ids) unread.delete(id);
        setKeep((k) => new Set([...k, ...ids]));
        void store.setRead(ids, true);
      },
      { root },
    );
    for (const el of list.querySelectorAll<HTMLElement>('article[data-id]')) io.observe(el);
    return () => io.disconnect();
  }, [scrollRead, items, limit, layout, store]);

  const toggleRead = (i: RssItem) => {
    setKeep((k) => new Set(k).add(i.id));
    void store.setRead([i.id], !i.read);
  };

  const saveToLinks = async (i: RssItem) => {
    try {
      const res = await linkStore.addUrls(i.url);
      const added = res.added[0];
      if (added) {
        if (!added.title && i.title) await linkStore.updateLink(added.id, { title: i.title, description: added.description || i.summary });
        toast({ text: `Saved to ${SECTION_LABELS[added.section]}.` });
      } else if (res.duplicates[0]) toast({ text: `Already in ${SECTION_LABELS[res.duplicates[0].existing.section]}.` });
      else toast({ text: 'That article has no link to save.' });
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const follow = async (text: string) => {
    try {
      const { feed: f, existed } = await store.follow(text, known(addTo));
      setScope(f.id);
      toast({ text: existed ? `You already follow ${f.title}.` : `Following ${f.title}${addTo ? ` in ${known(addTo)}` : ''}.` });
      return true;
    } catch (e) {
      toast({ text: errorText(e) });
      return false;
    }
  };

  const refresh = async () => {
    const n = feed ? await store.refresh(feed.id) : await store.refreshAll();
    toast({ text: n ? `${n} new article${n === 1 ? '' : 's'}.` : 'No new articles.' });
  };

  const importOpml = async () => {
    try {
      const file = await pickTextFile();
      if (!file || !('text' in file)) return;
      const { added, existing } = await store.importOpml(file.text);
      toast({ text: `Following ${added.length} new feed${added.length === 1 ? '' : 's'}${existing ? `, ${existing} already followed` : ''}. Reading them now…` });
      await Promise.all(added.map((f) => store.refresh(f.id)));
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const exportOpml = async () => {
    if (!followedFeeds.length) return toast({ text: 'No feeds to export yet.' });
    try {
      if (await saveTextFile('tubemarks-feeds.opml', store.exportOpml(), 'opml')) toast({ text: `Exported ${followedFeeds.length} feeds.` });
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const stamp = () => new Date().toISOString().slice(0, 10);
  const fileSlug = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'articles';

  /** Saved articles (this list's, or every saved one) as a Markdown file or a web page. */
  const exportSaved = async (as: 'md' | 'html', list: RssItem[], title: string) => {
    if (!list.length) return toast({ text: 'No saved articles to export yet.' });
    try {
      const text = as === 'md' ? savedToMarkdown(list, lib.feeds, title) : savedToHtml(list, lib.feeds, title);
      if (await saveTextFile(`${fileSlug(title)}-${stamp()}.${as}`, text, as)) toast({ text: `Exported ${list.length.toLocaleString()} article${list.length === 1 ? '' : 's'}.` });
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  /** Feeds with their categories, saved articles with notes and highlights, and the tab's filters and boards. */
  const exportBackup = async () => {
    try {
      const text = exportRssBackup(lib, { filters, categories: readList(catPref), boards: readList(boardPref) });
      const saved = savedItems(lib).length;
      if (await saveTextFile(`tubemarks-rss-backup-${stamp()}.json`, text, 'json')) {
        toast({ text: `Backed up ${followedFeeds.length} feed${followedFeeds.length === 1 ? '' : 's'} and ${saved.toLocaleString()} saved article${saved === 1 ? '' : 's'}.` });
      }
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const importBackup = async () => {
    try {
      const file = await pickTextFile();
      if (!file || !('text' in file)) return;
      const r = await store.importBackup(file.text);
      const p = r.backup.prefs;
      if (p.filters) setFilters(mergeFilters(filters, p.filters, r.feedIdFor));
      if (p.categories?.length) setCatPref(JSON.stringify([...new Set([...readList(catPref), ...p.categories])]));
      if (p.boards?.length) setBoardPref(JSON.stringify([...new Set([...readList(boardPref), ...p.boards])]));
      const parts = [
        r.feeds.length && `${r.feeds.length} new feed${r.feeds.length === 1 ? '' : 's'}`,
        r.articles && `${r.articles.toLocaleString()} saved article${r.articles === 1 ? '' : 's'}`,
        r.merged && `marks and notes added to ${r.merged.toLocaleString()} article${r.merged === 1 ? '' : 's'} already here`,
      ].filter(Boolean);
      toast({ text: parts.length ? `Restored ${parts.join(', ')}.` : 'Everything in that backup is already here.' }, 8000);
      await Promise.all(r.feeds.map((f) => store.refresh(f.id)));
    } catch (e) {
      toast({ text: errorText(e) });
    }
  };

  const unfollowFeed = async (f: RssFeed) => {
    const kept = await store.unfollow(f.id);
    toast({ text: `Stopped following ${f.title}.${kept ? ` Its ${kept.toLocaleString()} saved article${kept === 1 ? ' stays' : 's stay'} in your saved lists.` : ''}` }, 8000);
  };

  // Keyboard: j/k move, Enter or o opens, m read/unread, s star, r refresh.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (help || catalog || settings || filtersOpen || health || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'Enter' && t?.tagName === 'BUTTON') return;
      const at = items.findIndex((i) => i.id === cursor);
      const cur = at >= 0 ? items[at] : undefined;
      const move = (d: number) => {
        const next = items[Math.min(items.length - 1, Math.max(0, at + d))];
        if (!next) return;
        setCursor(next.id);
        if (opened) open(next);
        listRef.current?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest' });
      };
      if (e.key === 'j') move(1);
      else if (e.key === 'k') move(at < 0 ? 1 : -1);
      else if ((e.key === 'Enter' || e.key === 'o') && cur && !opened) open(cur);
      else if (e.key === 'm' && cur) toggleRead(cur);
      else if (e.key === 's' && (opened ?? cur)) void store.setStarred((opened ?? cur)!.id, !(opened ?? cur)!.starred);
      else if (e.key === 'l' && (opened ?? cur)) toggleLater((opened ?? cur)!);
      else if (e.key === 'v' && (opened ?? cur)) openInBrowser((opened ?? cur)!);
      else if (e.key === 'n' && opened) {
        setOpenAs('reader');
        setNotesOpen((o) => !o);
      }
      else if (e.key === 'r' && !opened) void refresh();
      else if (e.key === '?') setHelp(true);
      else if (e.key === '/') document.getElementById('rss-search')?.focus();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const busy = store.refreshing.size > 0;
  const heading =
    scope === 'all' ? 'All feeds' : scope === 'today' ? 'Today' : scope === 'priority' ? 'Priority' : scope === 'later' ? 'Read later' : scope === 'starred' ? 'Starred' : scope === 'notes' ? 'Notes and highlights' : board !== null ? board : category !== null ? category || 'Uncategorized' : feed?.title ?? '';
  const unreadIn = (folder: string) => lib.feeds.reduce((n, f) => n + (f.folder === folder ? unreadBy.get(f.id) ?? 0 : 0), 0);
  const navItem = (key: string, label: React.ReactNode, count: number, extra?: React.ReactNode) => (
    <button type="button" key={key} className="nav-item" aria-pressed={scope === key} onClick={() => setScope(key)}>
      <span className="label">{label}</span>
      {extra}
      <span className="count">{count ? count.toLocaleString() : ''}</span>
    </button>
  );

  return (
    <div className="app">
      <Header
        mode="rss"
        setMode={shell.setMode}
        theme={theme}
        toggleTheme={() => setThemePref(theme === 'dark' ? 'light' : 'dark')}
        onQuickAdd={follow}
        onAddMany={() => {}}
        onHelp={() => setHelp(true)}
        onSettings={() => setSettings(true)}
      />
      <div className="body">
        <nav className="sidebar" aria-label="Feeds">
          <div className="nav-group">
            {navItem('all', 'All feeds', totalUnread)}
            {navItem('today', <><IconSun size={14} />Today</>, todayUnread)}
            {hasPriority && navItem('priority', <><span className="prio-dot" aria-hidden="true" />Priority</>, priorityUnread)}
            {navItem('later', <><IconClock size={14} />Read later</>, laterCount)}
            {navItem('starred', <><IconStar size={14} />Starred</>, starred)}
            {navItem('notes', <><IconEdit size={14} />Notes</>, notesCount)}
          </div>
          {boards.length > 0 && (
            <div className="nav-group">
              <div className="nav-heading">Boards</div>
              {boards.map((b) => navItem(boardScope(b), <><IconBookmark size={14} /><span className="ellipsis">{b}</span></>, boardCounts.get(b) ?? 0))}
            </div>
          )}
          {folders.map(([folder, feeds]) => (
            <div className="nav-group" key={folder || '-'}>
              {navItem(catScope(folder), <b className="ellipsis">{folder || 'Uncategorized'}</b>, unreadIn(folder))}
              {feeds.map((f) =>
                navItem(
                  f.id,
                  <><FeedIcon feed={f} size={14} /><span className="ellipsis">{f.title}</span></>,
                  unreadBy.get(f.id) ?? 0,
                  f.lastError ? <span className="feed-error" title={`Last refresh failed: ${f.lastError}`}>!</span> : store.refreshing.has(f.id) ? <span className="hint">…</span> : null,
                ),
              )}
            </div>
          ))}
          {!followedFeeds.length && <div className="hint" style={{ padding: '4px 10px' }}>Paste a site or feed address in the box at the top to follow it.</div>}
          <div className="nav-group">
            <button type="button" className="btn" onClick={() => setCatalog(true)}><IconRss size={14} />Discover feeds</button>
            {lib.feeds.length > 0 && (
              <button type="button" className="btn" onClick={() => setHealth(true)} title="Feeds that are failing or have gone quiet">
                Feed health{problems > 0 && <span className="health-badge">{problems}</span>}
              </button>
            )}
          </div>
        </nav>

        <main className="main">
          <div className="rss-head">
            <div className="rss-title">
              {feed && <FeedIcon feed={feed} size={22} />}
              {(feed || category || board) && renaming !== null ? (
                <input
                  className="input"
                  autoFocus
                  aria-label={feed ? 'Feed name' : board !== null ? 'Board name' : 'Category name'}
                  value={renaming}
                  onChange={(e) => setRenaming(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && renaming.trim()) {
                      const to = renaming.trim();
                      if (feed) void store.updateFeed(feed.id, { title: to });
                      else if (board !== null && to !== board) {
                        setBoardPref(JSON.stringify([...readList(boardPref).filter((b) => b !== board), to]));
                        void store.renameBoard(board, to).then(() => setScope(boardScope(to)));
                      } else if (category && to !== category) {
                        setCatPref(JSON.stringify([...readList(catPref).filter((c) => c !== category), to]));
                        void store.renameCategory(category, to).then(() => setScope(catScope(to)));
                      }
                      setRenaming(null);
                    }
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setRenaming(null);
                    }
                  }}
                  onBlur={() => setRenaming(null)}
                />
              ) : (
                <h2>{heading}</h2>
              )}
              {feed && (feed.siteUrl || feed.url) && (
                <button type="button" className="btn-link hint" onClick={() => void openExternal(feed.siteUrl || feed.url)}>{hostOf(feed.siteUrl || feed.url)}</button>
              )}
            </div>
            {board !== null && (
              <div className="rss-cat-row">
                <button type="button" className="btn btn-sm" onClick={() => setRenaming(board)}><IconEdit size={13} />Rename board</button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    void store.renameBoard(board, '').then(() => {
                      setBoardPref(JSON.stringify(readList(boardPref).filter((b) => b !== board)));
                      setScope('all');
                      toast({ text: `Deleted the ${board} board. Its articles are still in their feeds.` });
                    })
                  }
                >
                  <IconTrash size={13} />Delete board
                </button>
              </div>
            )}
            {(feed || category !== null) && (
              <div className="rss-cat-row">
                {feed && (
                  <label className="field-inline">
                    Category
                    <CategoryPicker label="Feed category" value={feed.folder} categories={categories} onChange={(name) => setFeedCategory(feed, name)} />
                  </label>
                )}
                {category && (
                  <>
                    <button type="button" className="btn btn-sm" onClick={() => setRenaming(category)}><IconEdit size={13} />Rename category</button>
                    <button type="button" className="btn btn-sm" onClick={() => void store.renameCategory(category, '').then(() => { setCatPref(JSON.stringify(readList(catPref).filter((c) => c !== category))); setScope(catScope('')); toast({ text: `Removed the ${category} category; its feeds have no category now.` }); })}><IconTrash size={13} />Remove category</button>
                  </>
                )}
              </div>
            )}
            {feed?.lastError && <div className="error" role="status">The last refresh failed: {feed.lastError}</div>}
            {feed?.description && <div className="hint">{feed.description}</div>}
            {scope === 'today' && <div className="hint">Articles from the last 24 hours, across every feed.</div>}
            {scope === 'priority' && <div className="hint">Articles with one of your priority words. Change them under Filters.</div>}
            {scope === 'notes' && <div className="hint">Articles you wrote a note on or highlighted in the reader view.</div>}
            {scope === 'later' && <div className="hint">Articles you saved to read later. They stay until you take them out, even after they leave the feed.</div>}
          </div>

          <div className="toolbar">
            <div className="search">
              <IconSearch />
              <label htmlFor="rss-search" className="sr-only">Search articles</label>
              <input id="rss-search" className="input" type="search" placeholder="Search articles" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {!feed && (scope === 'all' || category !== null) && (
              <label className="field-inline" title="Feeds you add from the box at the top go here">
                New feeds go to
                <CategoryPicker label="Category for new feeds" value={addTo} categories={categories} onChange={pickAddTo} />
              </label>
            )}
            {!isSaved(scope) && (
              <div className="seg" role="group" aria-label="Show">
                <button type="button" aria-pressed={show === 'unread'} onClick={() => setShow('unread')}>Unread</button>
                <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>All</button>
              </div>
            )}
            <button type="button" className="btn" onClick={() => void refresh()} disabled={!followedFeeds.length || busy || !isTauri()} title={isTauri() ? 'Refresh (R)' : 'Feeds are read in the desktop app'}>
              <IconRefresh size={14} />{busy ? 'Refreshing…' : 'Refresh'}
            </button>
            {!isSaved(scope) && (
              <ActionMenu
                label="Mark read"
                title="Mark the articles in this list read"
                disabled={!scopeUnread.length}
                actions={[
                  { label: 'All in this list', hint: `${scopeUnread.length.toLocaleString()} unread`, onPick: () => void markRead(0) },
                  { label: 'Older than a day', hint: `${olderCount(1).toLocaleString()} unread`, disabled: !olderCount(1), onPick: () => void markRead(1) },
                  { label: 'Older than a week', hint: `${olderCount(7).toLocaleString()} unread`, disabled: !olderCount(7), onPick: () => void markRead(7) },
                ]}
              />
            )}
            {isSaved(scope) && (
              <ActionMenu
                label="Export"
                title="Save this list, with notes and highlights, as a file"
                disabled={!items.length}
                actions={[
                  { label: 'Markdown (.md)', hint: 'For notes apps like Obsidian', onPick: () => void exportSaved('md', items, heading) },
                  { label: 'Web page (.html)', hint: 'Opens in any browser', onPick: () => void exportSaved('html', items, heading) },
                ]}
              />
            )}
            {feed && (
              <>
                <button type="button" className="btn" onClick={() => setRenaming(feed.title)}><IconEdit size={14} />Rename</button>
                <button
                  type="button"
                  className={`btn${confirmUnfollow ? ' btn-danger' : ''}`}
                  title="Starred, saved and annotated articles from this feed are kept"
                  onClick={() => (confirmUnfollow ? void unfollowFeed(feed) : setConfirmUnfollow(true))}
                  onBlur={() => setConfirmUnfollow(false)}
                >
                  <IconTrash size={14} />{confirmUnfollow ? 'Click again to unfollow' : 'Unfollow'}
                </button>
              </>
            )}
            <div className="seg" role="group" aria-label="Layout">
              <button type="button" aria-pressed={layout === 'titles'} title="Titles only" aria-label="Titles only" onClick={() => setLayout('titles')}><IconList size={14} /></button>
              <button type="button" aria-pressed={layout === 'magazine'} title="Magazine" aria-label="Magazine" onClick={() => setLayout('magazine')}><IconReader size={14} /></button>
              <button type="button" aria-pressed={layout === 'cards'} title="Cards" aria-label="Cards" onClick={() => setLayout('cards')}><IconGrid size={14} /></button>
            </div>
            <button type="button" className="btn" onClick={() => setFiltersOpen(true)} title="Mute and priority words, duplicates, notifications"><IconFilter size={14} />Filters</button>
            {mutedCount > 0 && (
              <button type="button" className="btn-link hint" onClick={() => setShowMuted((m) => !m)}>
                {showMuted ? 'Hide muted' : `${mutedCount.toLocaleString()} muted`}
              </button>
            )}
            <span className="result-count">{items.length.toLocaleString()} article{items.length === 1 ? '' : 's'}</span>
          </div>

          {!followedFeeds.length && !lib.items.length ? (
            <div className="empty">
              <IconRss size={36} />
              <h2>Follow sites you read</h2>
              <span>Paste a site’s address or its feed in the box at the top. New articles come in every half hour while the app is open. You can also import an OPML file from another reader.</span>
              <button type="button" className="btn btn-primary" onClick={() => setCatalog(true)}>Discover feeds by category</button>
              {!isTauri() && <span className="hint">Feeds are read in the desktop app only.</span>}
            </div>
          ) : !items.length ? (
            <div className="empty">
              <h2>{query ? 'No articles match' : scope === 'starred' ? 'Nothing starred yet' : scope === 'later' ? 'Nothing saved for later' : scope === 'notes' ? 'No notes yet' : board !== null ? 'This board is empty' : show === 'unread' ? 'All caught up' : scope === 'today' ? 'Nothing new today' : 'No articles yet'}</h2>
              <span>{scope === 'starred' ? 'Star an article to keep it here; starred articles are never cleared.' : scope === 'later' ? 'Click the clock on an article, or press L, to save it here.' : scope === 'notes' ? 'Open an article in the reader view and click Notes, or select text and click Highlight.' : board !== null ? 'Use the bookmark button on an article to put it on this board.' : show === 'unread' && !query ? 'Every article here is read.' : ''}</span>
              {show === 'unread' && !query && !isSaved(scope) && <button type="button" className="btn" onClick={() => setShow('all')}>Show all articles</button>}
            </div>
          ) : (
            <div className={`rss-list layout-${layout}`} ref={listRef}>
              {items.slice(0, limit).map((i) => {
                const f = feedById.get(i.feedId);
                return (
                  <article key={i.id} data-id={i.id} className={`rss-item${i.read ? ' read' : ''}${cursor === i.id ? ' cursor' : ''}`}>
                    <button type="button" className="rss-open" onClick={() => open(i)} disabled={!i.url}>
                      <span className="rss-text">
                        <span className="rss-meta">
                          {!i.read && <span className="unread-dot" aria-label="Unread" />}
                          {f && scope !== f.id && <><FeedIcon feed={f} size={14} /><b>{f.title}</b> · </>}
                          {ago(i.publishedAt ?? i.fetchedAt)}
                          {i.author && ` · ${i.author}`}
                          {marks.prio.has(i.id) && <span className="prio-chip" title="Matches a priority word">{marks.prio.get(i.id)}</span>}
                          {marks.muted.has(i.id) && <span className="hint"> · muted</span>}
                          {hasNotes(i) && <span className="note-badge" title="Has notes or highlights"><IconEdit size={11} /></span>}
                        </span>
                        <span className="rss-item-title">{i.title || '(untitled)'}</span>
                        {i.summary && layout !== 'titles' && <span className="rss-summary">{i.summary}</span>}
                      </span>
                      {i.imageUrl && layout !== 'titles' && <img className="rss-thumb" src={i.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} />}
                    </button>
                    <div className="rss-actions">
                      <button type="button" className="icon-btn sm" aria-pressed={i.starred} aria-label={i.starred ? 'Unstar' : 'Star'} title={i.starred ? 'Unstar (S)' : 'Star (S)'} onClick={() => void store.setStarred(i.id, !i.starred)}><IconStar size={14} fill={i.starred ? 'currentColor' : 'none'} /></button>
                      <BoardMenu variant="icon" boards={boards} selected={i.boards ?? []} onChange={(next) => setItemBoards(i, next)} />
                      <button type="button" className="icon-btn sm later-btn" aria-pressed={!!i.later} aria-label={i.later ? 'Remove from Read later' : 'Read later'} title={i.later ? 'Remove from Read later (L)' : 'Read later (L)'} onClick={() => toggleLater(i)}><IconClock size={14} /></button>
                      <button type="button" className="icon-btn sm" aria-label={i.read ? 'Mark unread' : 'Mark read'} title={i.read ? 'Mark unread (M)' : 'Mark read (M)'} onClick={() => toggleRead(i)}><span className={`dot-toggle${i.read ? '' : ' on'}`} /></button>
                      <button type="button" className="icon-btn sm" aria-label="Save to Links" title="Save to Links" disabled={!i.url} onClick={() => void saveToLinks(i)}><IconLink size={14} /></button>
                      <button type="button" className="icon-btn sm" aria-label="Open in browser" title="Open in browser (V)" disabled={!i.url} onClick={() => openInBrowser(i)}><IconExternal size={14} /></button>
                    </div>
                  </article>
                );
              })}
              {items.length > limit && <ShowMore left={items.length - limit} noun="articles" onMore={() => setLimit((l) => l + PAGE)} />}
            </div>
          )}
        </main>
      </div>
      {opened && (
        <WebDrawer
          key={opened.id}
          url={opened.url}
          title={opened.title || opened.url}
          icon={feedById.get(opened.feedId) && <FeedIcon feed={feedById.get(opened.feedId)!} size={22} />}
          onClose={() => setOpenId(null)}
          body={
            openAs === 'reader' ? (
              <div className="reader-split">
                <ReaderView
                  url={opened.url}
                  title={opened.title}
                  summary={opened.summary}
                  size={readerSize}
                  highlights={opened.highlights ?? []}
                  onHighlight={(t) => void store.addHighlight(opened.id, t).then(() => setNotesOpen(true))}
                  onText={(t) => void store.saveText(opened.id, t).catch(() => {})}
                  onWebPage={() => setOpenAs('web')}
                />
                {notesOpen && (
                  <NotesPanel
                    key={opened.id}
                    note={opened.note ?? ''}
                    highlights={opened.highlights ?? []}
                    onNote={(t) => void store.setNote(opened.id, t)}
                    onRemoveHighlight={(h) => void store.removeHighlight(opened.id, h)}
                    onClose={() => setNotesOpen(false)}
                  />
                )}
              </div>
            ) : undefined
          }
          extras={
            <>
              <div className="seg" role="group" aria-label="Show the article as">
                <button type="button" aria-pressed={openAs === 'reader'} onClick={() => setOpenAs('reader')} title="The article's text only"><IconReader size={13} />Reader</button>
                <button type="button" aria-pressed={openAs === 'web'} onClick={() => setOpenAs('web')} title="The site's own page">Web page</button>
              </div>
              {openAs === 'reader' && (
                <div className="seg" role="group" aria-label="Text size">
                  {(['small', 'medium', 'large'] as ReaderSize[]).map((z) => (
                    <button type="button" key={z} aria-pressed={readerSize === z} aria-label={`${z[0].toUpperCase()}${z.slice(1)} text`} title={`${z[0].toUpperCase()}${z.slice(1)} text`} onClick={() => setReaderSize(z)}>
                      <span className={`aa aa-${z}`}>A</span>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="btn btn-sm" aria-pressed={notesOpen && openAs === 'reader'} title="Notes and highlights (N)" onClick={() => { setOpenAs('reader'); setNotesOpen((o) => !(o && openAs === 'reader')); }}><IconEdit size={14} />Notes{hasNotes(opened) ? ' •' : ''}</button>
              <BoardMenu variant="button" boards={boards} selected={opened.boards ?? []} onChange={(next) => setItemBoards(opened, next)} />
              <button type="button" className="btn btn-sm later-btn" aria-pressed={!!opened.later} onClick={() => toggleLater(opened)} title="Read later (L)"><IconClock size={14} />{opened.later ? 'In Read later' : 'Read later'}</button>
              <button type="button" className="btn btn-sm" aria-pressed={opened.starred} onClick={() => void store.setStarred(opened.id, !opened.starred)}><IconStar size={14} fill={opened.starred ? 'currentColor' : 'none'} />{opened.starred ? 'Starred' : 'Star'}</button>
              <button type="button" className="btn btn-sm" onClick={() => void saveToLinks(opened)}><IconLink size={14} />Save to Links</button>
            </>
          }
        />
      )}
      {health && <FeedHealthDialog lib={lib} store={store} onClose={() => setHealth(false)} onShowFeed={(id) => setScope(id)} />}
      {filtersOpen && <FiltersDialog prefs={filters} feeds={followedFeeds} onChange={setFilters} onClose={() => setFiltersOpen(false)} />}
      {settings && (
        <SettingsDialog
          onClose={() => setSettings(false)}
          theme={shell.themePref}
          setTheme={setThemePref}
          density={density}
          setDensity={setDensity}
          data={{
            label: 'Import and export feeds',
            hint: 'OPML files, which other feed readers use too.',
            onImport: () => { setSettings(false); void importOpml(); },
            onExport: () => { setSettings(false); void exportOpml(); },
          }}
          extra={
            <>
            <div className="field">
              <span>Saved articles</span>
              <span className="hint">Starred, Read later, boards, notes and highlights, as a file you can read anywhere.</span>
              <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={() => { setSettings(false); void exportSaved('md', savedItems(lib), 'Saved articles'); }}>Export as Markdown</button>
                <button type="button" className="btn" onClick={() => { setSettings(false); void exportSaved('html', savedItems(lib), 'Saved articles'); }}>Export as web page</button>
              </div>
            </div>
            <div className="field">
              <span>RSS backup</span>
              <span className="hint">Every feed and category, saved articles with their notes and highlights, filters and boards. Restoring adds to what’s here and never removes anything.</span>
              <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={() => { setSettings(false); void exportBackup(); }}>Back up</button>
                <button type="button" className="btn" onClick={() => { setSettings(false); void importBackup(); }}>Restore from backup</button>
              </div>
            </div>
            <div className="field">
              <span>Reading</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input type="checkbox" checked={scrollRead === 'on'} onChange={(e) => setScrollRead(e.target.checked ? 'on' : 'off')} style={{ width: 18, height: 18 }} />
                Mark articles read as I scroll past them
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input type="checkbox" checked={openAs === 'reader'} onChange={(e) => setOpenAs(e.target.checked ? 'reader' : 'web')} style={{ width: 18, height: 18 }} />
                Open articles in the reader view
                <span className="hint" style={{ fontWeight: 400 }}>The article’s text only, without the site’s menus and ads.</span>
              </label>
            </div>
            </>
          }
        />
      )}
      {catalog && <FeedCatalogDialog onClose={() => setCatalog(false)} onFollowed={addCategory} />}
      {help && <ShortcutsDialog onClose={() => setHelp(false)} />}
    </div>
  );
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { GameStore } from './lib/game-store';
import { LibraryStore } from './lib/library';
import { LinkStore } from './lib/link-store';
import { MediaStore } from './lib/media-store';
import { fetchPageMeta, fetchText, notify, postJson } from './lib/platform';
import { isMuted, loadFilters, priorityRule } from './lib/rss-filters';
import type { RssItem } from './lib/rss-types';
import { ReadStore } from './lib/read-store';
import { RssStore } from './lib/rss-store';
import { SongStore } from './lib/song-store';
import { isTauri, MemoryStorage, SqliteStorage } from './lib/storage';
import { backUpIfDue, finishRestore, setBackupStorage } from './lib/backups';
import { setTrash, TrashStore } from './lib/trash';
import { mediaCountry, StoreProvider, ToastProvider } from './state';
import { applyTabStyle, applyTypography } from './lib/typography';
import { applyColorTheme } from './lib/themes';
import './styles.css';

applyTypography();
applyTabStyle();

const REFRESH_MS = 30 * 60_000;

async function start() {
  const root = createRoot(document.getElementById('root')!);
  try {
    // In the desktop app the library lives in SQLite; in a plain browser (npm run dev) it's a local preview.
    const storage = isTauri() ? await SqliteStorage.open() : new MemoryStorage('tubemarks-preview');
    setBackupStorage(storage);
    // Right after a restore: bring back the preferences saved in the backup.
    const restored = isTauri() && (await finishRestore(storage).catch(() => false));
    if (restored) {
      applyTypography();
      applyTabStyle();
      applyColorTheme();
    }
    const store = new LibraryStore(storage, undefined, import.meta.env.VITE_YOUTUBE_API_KEY ?? '');
    const linkStore = new LinkStore(storage.links, fetchPageMeta);
    const rssStore = new RssStore(storage.rss, fetchText);
    const mediaFetchers = isTauri() ? { get: async (url: string) => (await fetchText(url)).body, postJson } : null;
    const mediaStore = new MediaStore(storage.media, mediaFetchers, mediaCountry);
    const gameStore = new GameStore(storage.games, mediaFetchers);
    const readStore = new ReadStore(storage.reading, mediaFetchers);
    const songStore = new SongStore(storage.songs, mediaFetchers);
    // Movie and TV links pasted or imported anywhere go to the Movies and TV Shows tabs, never to Links.
    linkStore.mediaSink = (urls) => void mediaStore.addLinks(urls);
    await Promise.all([store.init(), linkStore.init(), rssStore.init(), mediaStore.init(), gameStore.init(), readStore.init(), songStore.init()]);
    // Deletes in every tab go to the Trash for 30 days; putting one back (or Undo) takes it out again.
    const trash = new TrashStore(storage.trash);
    await trash.init();
    setTrash(trash);
    const forget = (ids: string[]) => void trash.forgetItems(ids).catch(() => {});
    store.onRemoved = (xs) => trash.add('bookmark', xs, (b) => b.title || b.url);
    store.onRestored = forget;
    trash.register('bookmark', (xs) => store.restoreBookmarks(xs));
    linkStore.onRemoved = (xs) => trash.add('link', xs, (l) => l.title || l.url);
    linkStore.onRestored = forget;
    trash.register('link', (xs) => linkStore.restoreLinks(xs));
    mediaStore.onRemoved = (xs) => trash.add('media', xs, (m) => `${m.title}${m.year ? ` (${m.year})` : ''}`);
    mediaStore.onRestored = forget;
    trash.register('media', (xs) => mediaStore.restore(xs));
    gameStore.onRemoved = (xs) => trash.add('game', xs, (g) => g.title);
    gameStore.onRestored = forget;
    trash.register('game', (xs) => gameStore.restore(xs));
    readStore.onRemoved = (xs) => trash.add('read', xs, (r) => r.title);
    readStore.onRestored = forget;
    trash.register('read', (xs) => readStore.restore(xs));
    songStore.onRemoved = (xs) => trash.add('song', xs, (x) => `${x.title}${x.artist ? ` · ${x.artist}` : ''}`);
    songStore.onRestored = forget;
    trash.register('song', (xs) => songStore.restore(xs));
    rssStore.onRemoved = (feed, items) => trash.add('feed', [{ ...feed, savedItems: items }], (f) => f.title || f.url);
    rssStore.onRestored = forget;
    trash.register('feed', async (xs) => {
      let n = 0;
      for (const { savedItems, ...feed } of xs) if (await rssStore.restoreFeed(feed, savedItems ?? [])) n++;
      return n;
    });
    // New articles that match a priority word, gathered over a refresh into one notification.
    let pending: RssItem[] = [];
    let timer = 0;
    rssStore.onNewItems = (items) => {
      const f = loadFilters();
      if (!f.notify) return;
      const hits = items.filter((i) => !isMuted(f.rules, i) && priorityRule(f.rules, i));
      if (!hits.length) return;
      pending.push(...hits);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const [first, ...rest] = pending;
        pending = [];
        const title = rest.length ? `${rest.length + 1} new priority articles` : 'New priority article';
        void notify(title, `${first.title}${rest.length ? ` and ${rest.length} more` : ''}`).catch(() => {});
      }, 4000);
    };
    // Feeds are read again every half hour while the app is open (and at start, if stale).
    if (isTauri()) {
      void rssStore.refreshAll(REFRESH_MS);
      // Games, books and songs whose lookup didn't finish (app closed, or Wikipedia busy) are looked up again at every launch.
      gameStore.resume();
      readStore.resume();
      songStore.resume();
      setInterval(() => void rssStore.refreshAll(REFRESH_MS), 5 * 60_000);
      // The daily backup: a minute after launch (so it doesn't slow the start), then checked every hour.
      const daily = () => void backUpIfDue().catch((e) => console.warn('Daily backup failed', e));
      setTimeout(daily, 60_000);
      setInterval(daily, 60 * 60_000);
    }
    root.render(
      <StrictMode>
        <StoreProvider store={store} linkStore={linkStore} rssStore={rssStore} mediaStore={mediaStore} gameStore={gameStore} readStore={readStore} songStore={songStore}>
          <ToastProvider>
            <App />
          </ToastProvider>
        </StoreProvider>
      </StrictMode>,
    );
  } catch (e) {
    root.render(
      <div className="empty">
        <h2>TubeMarks couldn’t open its library</h2>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{e instanceof Error ? e.message : String(e)}</pre>
      </div>,
    );
  }
}

void start();

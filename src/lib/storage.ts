import { sectionFor, type Link, type LinkLibrary } from './link-types';
import type { Game, GameLibrary } from './game-types';
import type { MediaItem, MediaLibrary } from './media-types';
import type { ReadItem, ReadLibrary } from './read-types';
import type { Song, SongLibrary } from './song-types';
import type { RssFeed, RssItem, RssLibrary } from './rss-types';
import type { Bookmark, Category, Library, Tag } from './types';
import type { TrashEntry } from './trash-types';

/** Where the library is persisted. The app keeps the whole library in memory and writes through. */
export interface Storage {
  load(): Promise<Library>;
  saveBookmarks(bookmarks: Bookmark[]): Promise<void>;
  deleteBookmarks(ids: string[]): Promise<void>;
  saveCategories(categories: Category[]): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  saveTags(tags: Tag[]): Promise<void>;
  deleteTags(ids: string[]): Promise<void>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  /** Removes everything (used by "Replace my library" import). */
  clear(): Promise<void>;
  /** The link library, kept apart from the YouTube one (its own categories and tags). */
  links: LinkStorage;
  /** Feeds and their articles for the RSS tab. */
  rss: RssStorage;
  /** Movies and TV shows. */
  media: MediaStorage;
  /** Games. */
  games: GameStorage;
  /** Books, comics and magazines. */
  reading: ReadStorage;
  /** Songs. */
  songs: SongStorage;
  /** Deleted entries, kept for a while so they can be put back. */
  trash: TrashStorage;
}

export interface SongStorage {
  load(): Promise<SongLibrary>;
  save(songs: Song[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
}

export interface ReadStorage {
  load(): Promise<ReadLibrary>;
  save(items: ReadItem[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
}

export interface GameStorage {
  load(): Promise<GameLibrary>;
  save(games: Game[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
}

export interface TrashStorage {
  load(): Promise<TrashEntry[]>;
  save(entries: TrashEntry[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
}

export interface MediaStorage {
  load(): Promise<MediaLibrary>;
  save(items: MediaItem[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
}

export interface RssStorage {
  load(): Promise<RssLibrary>;
  saveFeeds(feeds: RssFeed[]): Promise<void>;
  /** Removes the feeds and their articles. */
  deleteFeeds(ids: string[]): Promise<void>;
  saveItems(items: RssItem[]): Promise<void>;
  deleteItems(ids: string[]): Promise<void>;
  /** Stores articles' full text for search (kept apart: it's never loaded whole). */
  saveTexts(rows: { id: string; text: string }[]): Promise<void>;
  /** Articles whose full text holds every word (case-insensitive). */
  searchTexts(words: string[]): Promise<string[]>;
}

export interface LinkStorage {
  load(): Promise<LinkLibrary>;
  saveLinks(links: Link[]): Promise<void>;
  deleteLinks(ids: string[]): Promise<void>;
  saveCategories(categories: Category[]): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  saveTags(tags: Tag[]): Promise<void>;
  deleteTags(ids: string[]): Promise<void>;
  clear(): Promise<void>;
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** In-memory storage, optionally mirrored to localStorage. Used for tests and the browser preview. */
function upsert<T extends { id: string }>(list: T[], items: T[]): T[] {
  const byId = new Map(list.map((x) => [x.id, x]));
  for (const item of items) byId.set(item.id, structuredClone(item));
  return [...byId.values()];
}

export class MemoryStorage implements Storage {
  private lib: Library = { bookmarks: [], categories: [], tags: [] };
  private linkLib: LinkLibrary = { links: [], categories: [], tags: [] };
  private rssLib: RssLibrary = { feeds: [], items: [] };
  /** Full article text, not kept between preview sessions. */
  private rssText = new Map<string, string>();
  private mediaLib: MediaLibrary = { items: [] };
  private gameLib: GameLibrary = { games: [] };
  private readLib: ReadLibrary = { items: [] };
  private songLib: SongLibrary = { songs: [] };
  private trashList: TrashEntry[] = [];
  private settings: Record<string, string> = {};
  readonly links: LinkStorage;
  readonly rss: RssStorage;
  readonly media: MediaStorage;
  readonly games: GameStorage;
  readonly reading: ReadStorage;
  readonly songs: SongStorage;
  readonly trash: TrashStorage;

  constructor(private readonly persistKey?: string) {
    if (persistKey && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(persistKey);
        if (raw) {
          const saved = JSON.parse(raw);
          this.lib = saved.lib;
          this.settings = saved.settings;
          this.linkLib = saved.linkLib ?? this.linkLib;
          this.rssLib = saved.rssLib ?? this.rssLib;
          this.mediaLib = saved.mediaLib ?? this.mediaLib;
          this.gameLib = saved.gameLib ?? this.gameLib;
          this.readLib = saved.readLib ?? this.readLib;
          this.songLib = saved.songLib ?? this.songLib;
          this.trashList = saved.trash ?? [];
          this.mediaLib.items = this.mediaLib.items.map((i) => ({ ...i, watchCount: i.watchCount ?? 0, lastWatchedAt: i.lastWatchedAt ?? null }));
          // Preview data from before tabs and manual groups.
          this.linkLib.links = this.linkLib.links.map((l) => ({ ...l, section: l.section ?? sectionFor(l.domain), groupName: l.groupName ?? null }));
        }
      } catch {
        // Ignore unreadable preview data; start empty.
      }
    }
    this.links = this.makeLinkStorage();
    this.rss = this.makeRssStorage();
    this.media = this.makeMediaStorage();
    this.games = this.makeGameStorage();
    this.reading = this.makeReadStorage();
    this.songs = this.makeSongStorage();
    const self = this;
    this.trash = {
      async load() {
        return structuredClone(self.trashList);
      },
      async save(entries) {
        self.trashList = upsert(self.trashList, entries);
        self.persist();
      },
      async delete(ids) {
        const drop = new Set(ids);
        self.trashList = self.trashList.filter((x) => !drop.has(x.id));
        self.persist();
      },
    };
  }

  private persist() {
    if (!this.persistKey || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.persistKey, JSON.stringify({ lib: this.lib, settings: this.settings, linkLib: this.linkLib, rssLib: this.rssLib, mediaLib: this.mediaLib, gameLib: this.gameLib, readLib: this.readLib, songLib: this.songLib, trash: this.trashList }));
    } catch {
      // Storage full or blocked; the preview keeps working in memory.
    }
  }

  private upsert<T extends { id: string }>(list: T[], items: T[]): T[] {
    return upsert(list, items);
  }

  private makeReadStorage(): ReadStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.readLib);
      },
      async save(items) {
        self.readLib.items = upsert(self.readLib.items, items);
        self.persist();
      },
      async delete(ids) {
        const drop = new Set(ids);
        self.readLib.items = self.readLib.items.filter((x) => !drop.has(x.id));
        self.persist();
      },
    };
  }

  private makeSongStorage(): SongStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.songLib);
      },
      async save(songs) {
        self.songLib.songs = upsert(self.songLib.songs, songs);
        self.persist();
      },
      async delete(ids) {
        const drop = new Set(ids);
        self.songLib.songs = self.songLib.songs.filter((x) => !drop.has(x.id));
        self.persist();
      },
    };
  }

  private makeGameStorage(): GameStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.gameLib);
      },
      async save(games) {
        self.gameLib.games = upsert(self.gameLib.games, games);
        self.persist();
      },
      async delete(ids) {
        const drop = new Set(ids);
        self.gameLib.games = self.gameLib.games.filter((g) => !drop.has(g.id));
        self.persist();
      },
    };
  }

  private makeMediaStorage(): MediaStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.mediaLib);
      },
      async save(items) {
        self.mediaLib.items = upsert(self.mediaLib.items, items);
        self.persist();
      },
      async delete(ids) {
        const drop = new Set(ids);
        self.mediaLib.items = self.mediaLib.items.filter((i) => !drop.has(i.id));
        self.persist();
      },
    };
  }

  private makeRssStorage(): RssStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.rssLib);
      },
      async saveFeeds(feeds) {
        self.rssLib.feeds = upsert(self.rssLib.feeds, feeds);
        self.persist();
      },
      async deleteFeeds(ids) {
        const drop = new Set(ids);
        self.rssLib.feeds = self.rssLib.feeds.filter((f) => !drop.has(f.id));
        for (const i of self.rssLib.items) if (drop.has(i.feedId)) self.rssText.delete(i.id);
        self.rssLib.items = self.rssLib.items.filter((i) => !drop.has(i.feedId));
        self.persist();
      },
      async saveItems(items) {
        self.rssLib.items = upsert(self.rssLib.items, items);
        self.persist();
      },
      async deleteItems(ids) {
        const drop = new Set(ids);
        self.rssLib.items = self.rssLib.items.filter((i) => !drop.has(i.id));
        for (const id of ids) self.rssText.delete(id);
        self.persist();
      },
      async saveTexts(rows) {
        for (const r of rows) self.rssText.set(r.id, r.text);
      },
      async searchTexts(words) {
        const want = words.map((w) => w.toLowerCase());
        return [...self.rssText].filter(([, t]) => want.every((w) => t.toLowerCase().includes(w))).map(([id]) => id);
      },
    };
  }

  private makeLinkStorage(): LinkStorage {
    const self = this;
    return {
      async load() {
        return structuredClone(self.linkLib);
      },
      async saveLinks(links) {
        const keys = new Map(self.linkLib.links.map((l) => [l.dedupeKey, l.id]));
        for (const l of links) {
          const owner = keys.get(l.dedupeKey);
          if (owner && owner !== l.id) throw new Error(`UNIQUE constraint failed: links.dedupe_key (${l.dedupeKey})`);
        }
        self.linkLib.links = upsert(self.linkLib.links, links);
        self.persist();
      },
      async deleteLinks(ids) {
        const drop = new Set(ids);
        self.linkLib.links = self.linkLib.links.filter((l) => !drop.has(l.id));
        self.persist();
      },
      async saveCategories(categories) {
        self.linkLib.categories = upsert(self.linkLib.categories, categories);
        self.persist();
      },
      async deleteCategory(id) {
        self.linkLib.categories = self.linkLib.categories.filter((c) => c.id !== id);
        self.linkLib.links = self.linkLib.links.map((l) => (l.categoryId === id ? { ...l, categoryId: null } : l));
        self.persist();
      },
      async saveTags(tags) {
        self.linkLib.tags = upsert(self.linkLib.tags, tags);
        self.persist();
      },
      async deleteTags(ids) {
        const drop = new Set(ids);
        self.linkLib.tags = self.linkLib.tags.filter((t) => !drop.has(t.id));
        self.linkLib.links = self.linkLib.links.map((l) => ({ ...l, tagIds: l.tagIds.filter((t) => !drop.has(t)) }));
        self.persist();
      },
      async clear() {
        self.linkLib = { links: [], categories: [], tags: [] };
        self.persist();
      },
    };
  }

  async load(): Promise<Library> {
    return structuredClone(this.lib);
  }
  async saveBookmarks(bookmarks: Bookmark[]) {
    const keys = new Map(this.lib.bookmarks.map((b) => [b.dedupeKey, b.id]));
    for (const b of bookmarks) {
      const owner = keys.get(b.dedupeKey);
      if (owner && owner !== b.id) throw new Error(`UNIQUE constraint failed: bookmarks.dedupe_key (${b.dedupeKey})`);
    }
    this.lib.bookmarks = this.upsert(this.lib.bookmarks, bookmarks);
    this.persist();
  }
  async deleteBookmarks(ids: string[]) {
    const drop = new Set(ids);
    this.lib.bookmarks = this.lib.bookmarks.filter((b) => !drop.has(b.id));
    this.persist();
  }
  async saveCategories(categories: Category[]) {
    this.lib.categories = this.upsert(this.lib.categories, categories);
    this.persist();
  }
  async deleteCategory(id: string) {
    this.lib.categories = this.lib.categories.filter((c) => c.id !== id);
    this.lib.bookmarks = this.lib.bookmarks.map((b) => (b.categoryId === id ? { ...b, categoryId: null } : b));
    this.persist();
  }
  async saveTags(tags: Tag[]) {
    this.lib.tags = this.upsert(this.lib.tags, tags);
    this.persist();
  }
  async deleteTags(ids: string[]) {
    const drop = new Set(ids);
    this.lib.tags = this.lib.tags.filter((t) => !drop.has(t.id));
    this.lib.bookmarks = this.lib.bookmarks.map((b) => ({ ...b, tagIds: b.tagIds.filter((t) => !drop.has(t)) }));
    this.persist();
  }
  async getSetting(key: string) {
    return this.settings[key] ?? null;
  }
  async setSetting(key: string, value: string) {
    this.settings[key] = value;
    this.persist();
  }
  async clear() {
    this.lib = { bookmarks: [], categories: [], tags: [] };
    this.persist();
  }
}

type Row = Record<string, any>;
interface SqlDb {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  select<T>(sql: string, params?: unknown[]): Promise<T>;
}

const BOOKMARK_COLUMNS = [
  'id', 'url', 'type', 'youtube_id', 'dedupe_key', 'title', 'description', 'thumbnail_url', 'channel_name', 'channel_url',
  'category_id', 'duration_sec', 'published_at', 'view_count', 'item_count', 'notes', 'watched',
  'created_at', 'updated_at', 'metadata_status',
] as const;

function bookmarkValues(b: Bookmark): unknown[] {
  return [
    b.id, b.url, b.type, b.youtubeId, b.dedupeKey, b.title, b.description, b.thumbnailUrl, b.channelName, b.channelUrl,
    b.categoryId, b.durationSec, b.publishedAt, b.viewCount, b.itemCount, b.notes, b.watched ? 1 : 0,
    b.createdAt, b.updatedAt, b.metadataStatus,
  ];
}

function placeholders(rows: number, cols: number): string {
  let n = 0;
  return Array.from({ length: rows }, () => `(${Array.from({ length: cols }, () => `$${++n}`).join(', ')})`).join(', ');
}

function chunk<T>(xs: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += size) out.push(xs.slice(i, i + size));
  return out;
}

/** SQLite storage through tauri-plugin-sql. The schema lives in src-tauri/migrations. */
export class SqliteStorage implements Storage {
  readonly links: LinkStorage;
  readonly rss: RssStorage;
  readonly media: MediaStorage;
  readonly games: GameStorage;
  readonly reading: ReadStorage;
  readonly songs: SongStorage;
  readonly trash: TrashStorage;
  private constructor(private readonly db: SqlDb) {
    this.links = new SqliteLinkStorage(db);
    this.rss = new SqliteRssStorage(db);
    this.media = new SqliteMediaStorage(db);
    this.games = new SqliteGameStorage(db);
    this.reading = new SqliteReadStorage(db);
    this.songs = new SqliteSongStorage(db);
    this.trash = new SqliteTrashStorage(db);
  }

  static async open(): Promise<SqliteStorage> {
    const { default: Database } = await import('@tauri-apps/plugin-sql');
    const db = await Database.load('sqlite:tubemarks.db');
    return new SqliteStorage(db);
  }

  async load(): Promise<Library> {
    const [rows, links, categories, tags] = await Promise.all([
      this.db.select<Row[]>('SELECT * FROM bookmarks'),
      this.db.select<Row[]>('SELECT bookmark_id, tag_id FROM bookmark_tags'),
      this.db.select<Row[]>('SELECT * FROM categories ORDER BY name'),
      this.db.select<Row[]>('SELECT * FROM tags ORDER BY name'),
    ]);
    const tagsOf = new Map<string, string[]>();
    for (const l of links) tagsOf.set(l.bookmark_id, [...(tagsOf.get(l.bookmark_id) ?? []), l.tag_id]);
    return {
      bookmarks: rows.map((r) => ({
        id: r.id,
        url: r.url,
        type: r.type,
        youtubeId: r.youtube_id,
        dedupeKey: r.dedupe_key,
        title: r.title,
        description: r.description,
        thumbnailUrl: r.thumbnail_url,
        channelName: r.channel_name,
        channelUrl: r.channel_url ?? '',
        categoryId: r.category_id,
        tagIds: tagsOf.get(r.id) ?? [],
        durationSec: r.duration_sec,
        publishedAt: r.published_at,
        viewCount: r.view_count,
        itemCount: r.item_count,
        notes: r.notes,
        watched: !!r.watched,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        metadataStatus: r.metadata_status,
        section: r.section ?? 'links',
        groupName: r.group_name ?? null,
      })),
      categories: categories.map((c) => ({ id: c.id, name: c.name, color: c.color, createdAt: c.created_at })),
      tags: tags.map((t) => ({ id: t.id, name: t.name, createdAt: t.created_at })),
    };
  }

  async saveBookmarks(bookmarks: Bookmark[]) {
    const cols = BOOKMARK_COLUMNS.length;
    const updates = BOOKMARK_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // SQLite allows 999 bound parameters per statement in older builds; 40 rows × 20 columns stays under it.
    for (const batch of chunk(bookmarks, 40)) {
      await this.db.execute(
        `INSERT INTO bookmarks (${BOOKMARK_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, cols)}
         ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(bookmarkValues),
      );
      const ids = batch.map((b) => b.id);
      await this.db.execute(`DELETE FROM bookmark_tags WHERE bookmark_id IN (${ids.map((_, i) => `$${i + 1}`).join(', ')})`, ids);
      const links = batch.flatMap((b) => b.tagIds.map((t) => [b.id, t]));
      for (const linkBatch of chunk(links, 400)) {
        await this.db.execute(`INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES ${placeholders(linkBatch.length, 2)}`, linkBatch.flat());
      }
    }
  }

  async deleteBookmarks(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM bookmark_tags WHERE bookmark_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM bookmarks WHERE id IN (${ph})`, batch);
    }
  }

  async saveCategories(categories: Category[]) {
    for (const c of categories) {
      await this.db.execute(
        `INSERT INTO categories (id, name, color, created_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, color = excluded.color`,
        [c.id, c.name, c.color, c.createdAt],
      );
    }
  }

  async deleteCategory(id: string) {
    await this.db.execute('UPDATE bookmarks SET category_id = NULL WHERE category_id = $1', [id]);
    await this.db.execute('DELETE FROM categories WHERE id = $1', [id]);
  }

  async saveTags(tags: Tag[]) {
    for (const t of tags) {
      await this.db.execute(
        'INSERT INTO tags (id, name, created_at) VALUES ($1, $2, $3) ON CONFLICT(id) DO UPDATE SET name = excluded.name',
        [t.id, t.name, t.createdAt],
      );
    }
  }

  async deleteTags(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM bookmark_tags WHERE tag_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM tags WHERE id IN (${ph})`, batch);
    }
  }

  async getSetting(key: string) {
    const rows = await this.db.select<Row[]>('SELECT value FROM settings WHERE key = $1', [key]);
    return rows[0]?.value ?? null;
  }

  async setSetting(key: string, value: string) {
    await this.db.execute('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
  }

  async clear() {
    await this.db.execute('DELETE FROM bookmark_tags');
    await this.db.execute('DELETE FROM bookmarks');
    await this.db.execute('DELETE FROM tags');
    await this.db.execute('DELETE FROM categories');
  }
}

const LINK_COLUMNS = [
  'id', 'url', 'dedupe_key', 'domain', 'title', 'description', 'favicon_url', 'image_url', 'site_name', 'category_id',
  'notes', 'viewed', 'flags', 'open_count', 'last_opened_at', 'quick_launch', 'created_at', 'updated_at', 'metadata_status',
  'section', 'group_name',
] as const;

function linkValues(l: Link): unknown[] {
  return [
    l.id, l.url, l.dedupeKey, l.domain, l.title, l.description, l.faviconUrl, l.imageUrl, l.siteName, l.categoryId,
    l.notes, l.viewed ? 1 : 0, l.flags.join(','), l.openCount, l.lastOpenedAt, l.quickLaunch, l.createdAt, l.updatedAt, l.metadataStatus,
    l.section, l.groupName,
  ];
}

/** The link library's tables (migration 0003). */
class SqliteLinkStorage implements LinkStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<LinkLibrary> {
    const [rows, map, categories, tags] = await Promise.all([
      this.db.select<Row[]>('SELECT * FROM links'),
      this.db.select<Row[]>('SELECT link_id, tag_id FROM link_tag_map'),
      this.db.select<Row[]>('SELECT * FROM link_categories ORDER BY name'),
      this.db.select<Row[]>('SELECT * FROM link_tags ORDER BY name'),
    ]);
    const tagsOf = new Map<string, string[]>();
    for (const m of map) {
      const list = tagsOf.get(m.link_id);
      if (list) list.push(m.tag_id);
      else tagsOf.set(m.link_id, [m.tag_id]);
    }
    return {
      links: rows.map((r) => ({
        id: r.id,
        url: r.url,
        dedupeKey: r.dedupe_key,
        domain: r.domain,
        title: r.title,
        description: r.description,
        faviconUrl: r.favicon_url,
        imageUrl: r.image_url,
        siteName: r.site_name,
        categoryId: r.category_id,
        tagIds: tagsOf.get(r.id) ?? [],
        notes: r.notes,
        viewed: !!r.viewed,
        flags: r.flags ? r.flags.split(',') : [],
        openCount: r.open_count,
        lastOpenedAt: r.last_opened_at,
        quickLaunch: r.quick_launch,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        metadataStatus: r.metadata_status,
        section: r.section ?? 'links',
        groupName: r.group_name ?? null,
      })),
      categories: categories.map((c) => ({ id: c.id, name: c.name, color: c.color, createdAt: c.created_at })),
      tags: tags.map((t) => ({ id: t.id, name: t.name, createdAt: t.created_at })),
    };
  }

  async saveLinks(links: Link[]) {
    const updates = LINK_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 40 rows × 21 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(links, 40)) {
      await this.db.execute(
        `INSERT INTO links (${LINK_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, LINK_COLUMNS.length)}
         ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(linkValues),
      );
      const ids = batch.map((l) => l.id);
      await this.db.execute(`DELETE FROM link_tag_map WHERE link_id IN (${ids.map((_, i) => `$${i + 1}`).join(', ')})`, ids);
      const pairs = batch.flatMap((l) => l.tagIds.map((t) => [l.id, t]));
      for (const part of chunk(pairs, 400)) {
        await this.db.execute(`INSERT OR IGNORE INTO link_tag_map (link_id, tag_id) VALUES ${placeholders(part.length, 2)}`, part.flat());
      }
    }
  }

  async deleteLinks(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM link_tag_map WHERE link_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM links WHERE id IN (${ph})`, batch);
    }
  }

  async saveCategories(categories: Category[]) {
    for (const c of categories) {
      await this.db.execute(
        `INSERT INTO link_categories (id, name, color, created_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, color = excluded.color`,
        [c.id, c.name, c.color, c.createdAt],
      );
    }
  }

  async deleteCategory(id: string) {
    await this.db.execute('UPDATE links SET category_id = NULL WHERE category_id = $1', [id]);
    await this.db.execute('DELETE FROM link_categories WHERE id = $1', [id]);
  }

  async saveTags(tags: Tag[]) {
    for (const t of tags) {
      await this.db.execute(
        'INSERT INTO link_tags (id, name, created_at) VALUES ($1, $2, $3) ON CONFLICT(id) DO UPDATE SET name = excluded.name',
        [t.id, t.name, t.createdAt],
      );
    }
  }

  async deleteTags(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM link_tag_map WHERE tag_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM link_tags WHERE id IN (${ph})`, batch);
    }
  }

  async clear() {
    await this.db.execute('DELETE FROM link_tag_map');
    await this.db.execute('DELETE FROM links');
    await this.db.execute('DELETE FROM link_tags');
    await this.db.execute('DELETE FROM link_categories');
  }
}

const FEED_COLUMNS = ['id', 'url', 'title', 'site_url', 'description', 'folder', 'last_fetched_at', 'last_error', 'created_at', 'unfollowed_at', 'failing_since'] as const;
const ITEM_COLUMNS = ['id', 'feed_id', 'guid', 'title', 'url', 'summary', 'author', 'published_at', 'image_url', 'read', 'starred', 'fetched_at', 'later', 'boards', 'note', 'highlights'] as const;

/** The RSS tab's tables (migration 0005). */
class SqliteRssStorage implements RssStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<RssLibrary> {
    const [feeds, items] = await Promise.all([
      this.db.select<Row[]>('SELECT * FROM rss_feeds'),
      this.db.select<Row[]>('SELECT * FROM rss_items'),
    ]);
    return {
      feeds: feeds.map((r) => ({
        id: r.id,
        url: r.url,
        title: r.title,
        siteUrl: r.site_url,
        description: r.description,
        folder: r.folder,
        lastFetchedAt: r.last_fetched_at,
        lastError: r.last_error,
        failingSince: r.failing_since ?? null,
        unfollowedAt: r.unfollowed_at ?? null,
        createdAt: r.created_at,
      })),
      items: items.map((r) => ({
        id: r.id,
        feedId: r.feed_id,
        guid: r.guid,
        title: r.title,
        url: r.url,
        summary: r.summary,
        author: r.author,
        publishedAt: r.published_at,
        imageUrl: r.image_url,
        read: !!r.read,
        starred: !!r.starred,
        later: !!r.later,
        boards: jsonList<string>(r.boards),
        note: r.note ?? '',
        highlights: jsonList<string>(r.highlights),
        fetchedAt: r.fetched_at,
      })),
    };
  }

  async saveFeeds(feeds: RssFeed[]) {
    const updates = FEED_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    for (const batch of chunk(feeds, 80)) {
      await this.db.execute(
        `INSERT INTO rss_feeds (${FEED_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, FEED_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap((f) => [f.id, f.url, f.title, f.siteUrl, f.description, f.folder, f.lastFetchedAt, f.lastError, f.createdAt, f.unfollowedAt ?? null, f.failingSince ?? null]),
      );
    }
  }

  async deleteFeeds(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM rss_text WHERE item_id IN (SELECT id FROM rss_items WHERE feed_id IN (${ph}))`, batch);
      await this.db.execute(`DELETE FROM rss_items WHERE feed_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM rss_feeds WHERE id IN (${ph})`, batch);
    }
  }

  async saveItems(items: RssItem[]) {
    const updates = ITEM_COLUMNS.filter((c) => c !== 'id' && c !== 'fetched_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 60 rows × 16 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(items, 60)) {
      await this.db.execute(
        `INSERT INTO rss_items (${ITEM_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, ITEM_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap((i) => [i.id, i.feedId, i.guid, i.title, i.url, i.summary, i.author, i.publishedAt, i.imageUrl, i.read ? 1 : 0, i.starred ? 1 : 0, i.fetchedAt, i.later ? 1 : 0, JSON.stringify(i.boards ?? []), i.note ?? '', JSON.stringify(i.highlights ?? [])]),
      );
    }
  }

  async deleteItems(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      const ph = batch.map((_, i) => `$${i + 1}`).join(', ');
      await this.db.execute(`DELETE FROM rss_text WHERE item_id IN (${ph})`, batch);
      await this.db.execute(`DELETE FROM rss_items WHERE id IN (${ph})`, batch);
    }
  }

  async saveTexts(rows: { id: string; text: string }[]) {
    for (const batch of chunk(rows.filter((r) => r.text), 200)) {
      await this.db.execute(
        `INSERT INTO rss_text (item_id, text) VALUES ${placeholders(batch.length, 2)} ON CONFLICT(item_id) DO UPDATE SET text = excluded.text`,
        batch.flatMap((r) => [r.id, r.text]),
      );
    }
  }

  async searchTexts(words: string[]): Promise<string[]> {
    if (!words.length) return [];
    // '!' escapes LIKE's own wildcards in the words.
    const like = (w: string) => `%${w.replace(/[!%_]/g, (c) => `!${c}`)}%`;
    const where = words.map((_, i) => `text LIKE $${i + 1} ESCAPE '!'`).join(' AND ');
    const rows = await this.db.select<Row[]>(`SELECT item_id FROM rss_text WHERE ${where} LIMIT 2000`, words.map(like));
    return rows.map((r) => r.item_id);
  }
}

const MEDIA_COLUMNS = [
  'id', 'kind', 'title', 'original_title', 'year', 'language', 'synopsis', 'poster_url', 'imdb_id', 'imdb_rating', 'imdb_votes', 'rt_score',
  'genres', 'runtime', 'seasons', 'trailer_id', 'links', 'watch', 'justwatch_path', 'status', 'my_rating', 'notes',
  'created_at', 'updated_at', 'fetched_at', 'metadata_status', 'watch_count', 'last_watched_at',
] as const;

function mediaValues(m: MediaItem): unknown[] {
  return [
    m.id, m.kind, m.title, m.originalTitle, m.year, m.language, m.synopsis, m.posterUrl, m.imdbId, m.imdbRating, m.imdbVotes, m.rtScore,
    JSON.stringify(m.genres), m.runtime, m.seasons, m.trailerId, JSON.stringify(m.links), JSON.stringify(m.watch), m.justwatchPath, m.status, m.myRating, m.notes,
    m.createdAt, m.updatedAt, m.fetchedAt, m.metadataStatus, m.watchCount, m.lastWatchedAt,
  ];
}

function jsonList<T>(text: unknown): T[] {
  try {
    const v = JSON.parse(String(text ?? '[]'));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Movies and TV shows (migration 0006). Lists (genres, links, platforms) are stored as JSON. */
class SqliteMediaStorage implements MediaStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<MediaLibrary> {
    const rows = await this.db.select<Row[]>('SELECT * FROM media_items');
    return {
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        originalTitle: r.original_title,
        year: r.year,
        language: r.language,
        synopsis: r.synopsis,
        posterUrl: r.poster_url,
        imdbId: r.imdb_id,
        imdbRating: r.imdb_rating,
        imdbVotes: r.imdb_votes,
        rtScore: r.rt_score,
        genres: jsonList<string>(r.genres),
        runtime: r.runtime,
        seasons: r.seasons,
        trailerId: r.trailer_id,
        links: jsonList(r.links),
        watch: jsonList(r.watch),
        justwatchPath: r.justwatch_path,
        status: r.status,
        myRating: r.my_rating,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        fetchedAt: r.fetched_at,
        metadataStatus: r.metadata_status,
        watchCount: r.watch_count ?? 0,
        lastWatchedAt: r.last_watched_at ?? null,
      })),
    };
  }

  async save(items: MediaItem[]) {
    const updates = MEDIA_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 30 rows × 28 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(items, 30)) {
      await this.db.execute(
        `INSERT INTO media_items (${MEDIA_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, MEDIA_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(mediaValues),
      );
    }
  }

  async delete(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      await this.db.execute(`DELETE FROM media_items WHERE id IN (${batch.map((_, i) => `$${i + 1}`).join(', ')})`, batch);
    }
  }
}

const GAME_COLUMNS = [
  'id', 'title', 'year', 'platforms', 'genres', 'origin', 'types', 'hours', 'official_url', 'ign_url', 'wiki_url', 'trailer_id', 'links',
  'cover_url', 'summary', 'developer', 'rank', 'status', 'my_rating', 'notes', 'created_at', 'updated_at', 'fetched_at', 'metadata_status',
] as const;

function gameValues(g: Game): unknown[] {
  return [
    g.id, g.title, g.year, JSON.stringify(g.platforms), JSON.stringify(g.genres), g.origin, JSON.stringify(g.types), g.hours, g.officialUrl, g.ignUrl,
    g.wikiUrl, g.trailerId, JSON.stringify(g.links), g.coverUrl, g.summary, g.developer, g.rank, g.status, g.myRating, g.notes,
    g.createdAt, g.updatedAt, g.fetchedAt, g.metadataStatus,
  ];
}

/** Games (migration 0008). Lists (platforms, genres, types, links) are stored as JSON. */
class SqliteGameStorage implements GameStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<GameLibrary> {
    const rows = await this.db.select<Row[]>('SELECT * FROM games');
    return {
      games: rows.map((r) => ({
        id: r.id,
        title: r.title,
        year: r.year,
        platforms: jsonList(r.platforms),
        genres: jsonList(r.genres),
        origin: r.origin,
        types: jsonList(r.types),
        hours: r.hours,
        officialUrl: r.official_url,
        ignUrl: r.ign_url,
        wikiUrl: r.wiki_url,
        trailerId: r.trailer_id,
        links: jsonList(r.links),
        coverUrl: r.cover_url,
        summary: r.summary,
        developer: r.developer,
        rank: r.rank,
        status: r.status,
        myRating: r.my_rating,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        fetchedAt: r.fetched_at,
        metadataStatus: r.metadata_status,
      })),
    };
  }

  async save(games: Game[]) {
    const updates = GAME_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 40 rows × 24 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(games, 40)) {
      await this.db.execute(
        `INSERT INTO games (${GAME_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, GAME_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(gameValues),
      );
    }
  }

  async delete(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      await this.db.execute(`DELETE FROM games WHERE id IN (${batch.map((_, i) => `$${i + 1}`).join(', ')})`, batch);
    }
  }
}

const READ_COLUMNS = [
  'id', 'kind', 'title', 'original_title', 'authors', 'year', 'language', 'genres', 'category', 'publisher', 'summary', 'synopsis',
  'cover_url', 'wiki_url', 'goodreads_url', 'official_url', 'adaptations', 'links', 'qid', 'rank', 'status', 'my_rating', 'notes',
  'created_at', 'updated_at', 'fetched_at', 'metadata_status',
] as const;

function readValues(x: ReadItem): unknown[] {
  return [
    x.id, x.kind, x.title, x.originalTitle, x.authors, x.year, x.language, JSON.stringify(x.genres), x.category, x.publisher, x.summary, x.synopsis,
    x.coverUrl, x.wikiUrl, x.goodreadsUrl, x.officialUrl, JSON.stringify(x.adaptations), JSON.stringify(x.links), x.qid, x.rank, x.status, x.myRating, x.notes,
    x.createdAt, x.updatedAt, x.fetchedAt, x.metadataStatus,
  ];
}

/** Books, comics and magazines (migration 0009). Lists (genres, adaptations, links) are stored as JSON. */
class SqliteReadStorage implements ReadStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<ReadLibrary> {
    const rows = await this.db.select<Row[]>('SELECT * FROM read_items');
    return {
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        originalTitle: r.original_title,
        authors: r.authors,
        year: r.year,
        language: r.language,
        genres: jsonList(r.genres),
        category: r.category,
        publisher: r.publisher,
        summary: r.summary,
        synopsis: r.synopsis,
        coverUrl: r.cover_url,
        wikiUrl: r.wiki_url,
        goodreadsUrl: r.goodreads_url,
        officialUrl: r.official_url,
        adaptations: jsonList(r.adaptations),
        links: jsonList(r.links),
        qid: r.qid,
        rank: r.rank,
        status: r.status,
        myRating: r.my_rating,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        fetchedAt: r.fetched_at,
        metadataStatus: r.metadata_status,
      })),
    };
  }

  async save(items: ReadItem[]) {
    const updates = READ_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 30 rows × 27 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(items, 30)) {
      await this.db.execute(
        `INSERT INTO read_items (${READ_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, READ_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(readValues),
      );
    }
  }

  async delete(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      await this.db.execute(`DELETE FROM read_items WHERE id IN (${batch.map((_, i) => `$${i + 1}`).join(', ')})`, batch);
    }
  }
}


const SONG_COLUMNS = [
  'id', 'title', 'artist', 'album', 'year', 'language', 'genres', 'composer', 'lyricist', 'video_id', 'spotify_url', 'wiki_url', 'links',
  'cover_url', 'summary', 'rank', 'status', 'my_rating', 'notes', 'created_at', 'updated_at', 'fetched_at', 'metadata_status',
] as const;

function songValues(x: Song): unknown[] {
  return [
    x.id, x.title, x.artist, x.album, x.year, x.language, JSON.stringify(x.genres), x.composer, x.lyricist, x.videoId, x.spotifyUrl, x.wikiUrl,
    JSON.stringify(x.links), x.coverUrl, x.summary, x.rank, x.status, x.myRating, x.notes, x.createdAt, x.updatedAt, x.fetchedAt, x.metadataStatus,
  ];
}

/** Songs (migration 0012). Lists (genres, links) are stored as JSON. */
class SqliteSongStorage implements SongStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<SongLibrary> {
    const rows = await this.db.select<Row[]>('SELECT * FROM songs');
    return {
      songs: rows.map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        album: r.album,
        year: r.year,
        language: r.language,
        genres: jsonList(r.genres),
        composer: r.composer,
        lyricist: r.lyricist,
        videoId: r.video_id,
        spotifyUrl: r.spotify_url,
        wikiUrl: r.wiki_url,
        links: jsonList(r.links),
        coverUrl: r.cover_url,
        summary: r.summary,
        rank: r.rank,
        status: r.status,
        myRating: r.my_rating,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        fetchedAt: r.fetched_at,
        metadataStatus: r.metadata_status,
      })),
    };
  }

  async save(songs: Song[]) {
    const updates = SONG_COLUMNS.filter((c) => c !== 'id' && c !== 'created_at').map((c) => `${c} = excluded.${c}`).join(', ');
    // 40 rows x 23 columns stays under SQLite's 999-parameter limit.
    for (const batch of chunk(songs, 40)) {
      await this.db.execute(
        `INSERT INTO songs (${SONG_COLUMNS.join(', ')}) VALUES ${placeholders(batch.length, SONG_COLUMNS.length)} ON CONFLICT(id) DO UPDATE SET ${updates}`,
        batch.flatMap(songValues),
      );
    }
  }

  async delete(ids: string[]) {
    for (const batch of chunk(ids, 400)) {
      await this.db.execute(`DELETE FROM songs WHERE id IN (${batch.map((_, i) => `$${i + 1}`).join(', ')})`, batch);
    }
  }
}

/** Deleted entries (migration 0014). */
class SqliteTrashStorage implements TrashStorage {
  constructor(private readonly db: SqlDb) {}

  async load(): Promise<TrashEntry[]> {
    const rows = await this.db.select<Row[]>('SELECT * FROM trash ORDER BY deleted_at DESC');
    return rows.map((r) => ({ id: r.id, kind: r.kind, itemId: r.item_id, title: r.title, data: r.data, deletedAt: r.deleted_at }));
  }

  async save(entries: TrashEntry[]) {
    for (const batch of chunk(entries, 100)) {
      await this.db.execute(
        `INSERT INTO trash (id, kind, item_id, title, data, deleted_at) VALUES ${placeholders(batch.length, 6)} ON CONFLICT(id) DO UPDATE SET data = excluded.data, title = excluded.title`,
        batch.flatMap((e) => [e.id, e.kind, e.itemId, e.title, e.data, e.deletedAt]),
      );
    }
  }

  async delete(ids: string[]) {
    for (const batch of chunk(ids, 500)) await this.db.execute(`DELETE FROM trash WHERE id IN (${batch.map((_, i) => `$${i + 1}`).join(', ')})`, batch);
  }
}

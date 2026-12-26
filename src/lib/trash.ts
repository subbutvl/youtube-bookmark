import type { TrashStorage } from './storage';
import { TRASH_DAYS, type TrashEntry, type TrashKind } from './trash-types';

const DAY = 24 * 60 * 60 * 1000;

/** Puts entries of one kind back; returns how many came back (fewer when some were saved again since). */
export type Restorer = (data: any[]) => Promise<number>;

/** Deleted entries from every tab, kept for 30 days so they can be put back. */
export class TrashStore {
  private list: TrashEntry[] = [];
  private listeners = new Set<() => void>();
  private restorers = new Map<TrashKind, Restorer>();

  constructor(private readonly storage: TrashStorage) {}

  /** Loads the Trash and lets go of what's older than 30 days. */
  async init(now = Date.now()) {
    const all = await this.storage.load();
    const old = all.filter((e) => now - Date.parse(e.deletedAt) > TRASH_DAYS * DAY).map((e) => e.id);
    if (old.length) await this.storage.delete(old);
    const gone = new Set(old);
    this.list = all.filter((e) => !gone.has(e.id)).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
    this.emit();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.list;

  private emit() {
    this.list = [...this.list];
    for (const fn of this.listeners) fn();
  }

  register(kind: TrashKind, restore: Restorer) {
    this.restorers.set(kind, restore);
  }

  /** Keeps deleted entries. */
  async add<T extends { id: string }>(kind: TrashKind, items: T[], titleOf: (x: T) => string, at = new Date().toISOString()) {
    if (!items.length) return;
    const entries: TrashEntry[] = items.map((x) => ({
      id: crypto.randomUUID(),
      kind,
      itemId: x.id,
      title: titleOf(x).trim() || '(untitled)',
      data: JSON.stringify(x),
      deletedAt: at,
    }));
    await this.storage.save(entries);
    this.list = [...entries, ...this.list];
    this.emit();
  }

  /** Lets go of entries whose item is back (put back by Undo, or from here). */
  async forgetItems(itemIds: string[]) {
    const want = new Set(itemIds);
    await this.purge(this.list.filter((e) => want.has(e.itemId)).map((e) => e.id));
  }

  /** Puts entries back where they came from. */
  async restore(ids: string[]): Promise<{ restored: number; skipped: number }> {
    const want = new Set(ids);
    const picked = this.list.filter((e) => want.has(e.id));
    let restored = 0;
    const byKind = new Map<TrashKind, TrashEntry[]>();
    for (const e of picked) byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), e]);
    for (const [kind, entries] of byKind) {
      const run = this.restorers.get(kind);
      if (run) restored += await run(entries.map((e) => JSON.parse(e.data)));
    }
    // Entries that couldn't come back (saved again since) leave the Trash too.
    await this.purge(picked.map((e) => e.id));
    return { restored, skipped: picked.length - restored };
  }

  /** Removes entries for good. */
  async purge(ids: string[]) {
    const want = new Set(ids);
    const hit = this.list.filter((e) => want.has(e.id)).map((e) => e.id);
    if (!hit.length) return;
    await this.storage.delete(hit);
    this.list = this.list.filter((e) => !want.has(e.id));
    this.emit();
  }

  empty() {
    return this.purge(this.list.map((e) => e.id));
  }
}

let shared: TrashStore | null = null;
/** The app's Trash, set once at startup. */
export function setTrash(t: TrashStore) {
  shared = t;
}
export function getTrash(): TrashStore | null {
  return shared;
}

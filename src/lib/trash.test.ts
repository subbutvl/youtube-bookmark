import { describe, expect, it } from 'vitest';
import { LibraryStore } from './library';
import { SongStore, topSongs } from './song-store';
import { MemoryStorage } from './storage';
import { TrashStore } from './trash';

describe('Trash', () => {
  it('keeps deleted songs and puts them back once', async () => {
    const storage = new MemoryStorage();
    const songs = new SongStore(storage.songs, null);
    await songs.init();
    const trash = new TrashStore(storage.trash);
    await trash.init();
    songs.onRemoved = (xs) => void trash.add('song', xs, (s) => s.title);
    songs.onRestored = (ids) => void trash.forgetItems(ids);
    trash.register('song', (xs) => songs.restore(xs));

    const [a, b] = topSongs();
    const { song } = await songs.addManual(a);
    await songs.addManual(b);
    const gone = await songs.remove([song.id]);
    await Promise.resolve();
    expect(gone).toHaveLength(1);
    expect(songs.getSnapshot().songs).toHaveLength(1);
    expect(trash.getSnapshot()).toMatchObject([{ kind: 'song', itemId: song.id, title: a.title }]);

    // The Trash survives a restart.
    const again = new TrashStore(storage.trash);
    await again.init();
    expect(again.getSnapshot()).toHaveLength(1);

    expect(await trash.restore([trash.getSnapshot()[0].id])).toEqual({ restored: 1, skipped: 0 });
    expect(songs.getSnapshot().songs.map((s) => s.id)).toContain(song.id);
    expect(trash.getSnapshot()).toHaveLength(0);

    // Undo (restore straight from the store) takes it out of the Trash too.
    const again2 = await songs.remove([song.id]);
    await new Promise((r) => setTimeout(r, 0));
    expect(trash.getSnapshot()).toHaveLength(1);
    await songs.restore(again2);
    await new Promise((r) => setTimeout(r, 0));
    expect(trash.getSnapshot()).toHaveLength(0);

    // Quiet deletes (moves, merges) don't go to the Trash.
    await songs.remove([song.id], { quiet: true });
    expect(trash.getSnapshot()).toHaveLength(0);
  });

  it('lets go of entries after 30 days', async () => {
    const storage = new MemoryStorage();
    const trash = new TrashStore(storage.trash);
    await trash.init();
    await trash.add('link', [{ id: 'old', title: 'Old' }], (x) => x.title, '2026-11-01T00:00:00Z');
    await trash.add('link', [{ id: 'new', title: 'New' }], (x) => x.title, '2026-12-20T00:00:00Z');
    const later = new TrashStore(storage.trash);
    await later.init(Date.parse('2026-12-26T00:00:00Z'));
    expect(later.getSnapshot().map((e) => e.itemId)).toEqual(['new']);
  });

  it('puts a bookmark back without a tag deleted since', async () => {
    const storage = new MemoryStorage();
    const store = new LibraryStore(storage, () => null as never, '');
    await store.init();
    await store.addUrls('https://www.youtube.com/watch?v=dQw4w9WgXcQ', { tagNames: ['music', 'old'] });
    const b = store.getSnapshot().bookmarks[0];
    const removed = await store.deleteBookmarks([b.id]);
    await store.deleteTags(store.getSnapshot().tags.filter((t) => t.name === 'old').map((t) => t.id));
    expect(await store.restoreBookmarks(removed)).toBe(1);
    const back = store.getSnapshot().bookmarks[0];
    expect(back.tagIds.map((id) => store.getSnapshot().tags.find((t) => t.id === id)?.name)).toEqual(['music']);
  });
});

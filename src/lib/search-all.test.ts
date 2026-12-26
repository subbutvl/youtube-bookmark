import { describe, expect, it } from 'vitest';
import { blankGame } from './game-types';
import { requestFocus, searchAll, takeFocus, type SearchSources } from './search-all';

const empty: SearchSources = { bookmarks: [], links: [], feeds: [], articles: [], media: [], games: [], reads: [], songs: [] };

describe('search across every tab', () => {
  it('finds entries in every tab, title matches first, ignoring case and accents', () => {
    const src: SearchSources = {
      ...empty,
      links: [
        { id: 'l1', url: 'https://tauri.app', title: 'Tauri', domain: 'tauri.app', description: '', notes: 'desktop apps', section: 'links', groupName: null } as never,
        { id: 'l2', url: 'https://github.com/tauri-apps/tauri', title: 'tauri-apps/tauri', domain: 'github.com', description: '', notes: '', section: 'git', groupName: null } as never,
        { id: 'l3', url: 'https://x.test', title: 'Other', domain: 'x.test', description: 'built with Tauri', notes: '', section: 'links', groupName: null } as never,
      ],
      games: [blankGame({ id: 'g1', title: 'Pokémon Red', year: 1996 })],
    };
    const { groups } = searchAll(src, 'TAURI');
    expect(groups.map((g) => g.mode)).toEqual(['links', 'git']);
    expect(groups[0].hits.map((h) => h.id)).toEqual(['l1', 'l3']);
    expect(searchAll(src, 'pokemon').groups[0]).toMatchObject({ mode: 'games', hits: [{ id: 'g1', title: 'Pokémon Red (1996)' }] });
    expect(searchAll(src, '1996').groups[0]).toMatchObject({ mode: 'games', hits: [{ id: 'g1' }] });
    expect(searchAll(src, 'tauri nothing').groups).toEqual([]);
    expect(searchAll(src, '  ').groups).toEqual([]);
  });

  it('lists books, comics and magazines apart', () => {
    const reads = [
      { id: 'b1', kind: 'book', title: 'Watchmen notes', originalTitle: '', authors: '', notes: '' },
      { id: 'c1', kind: 'comic', title: 'Watchmen', originalTitle: '', authors: 'Alan Moore', notes: '' },
    ] as never[];
    const { groups } = searchAll({ ...empty, reads }, 'watchmen');
    expect(groups.map((g) => [g.mode, g.kind, g.label, g.total])).toEqual([['books', 'comic', 'Comics', 1], ['books', 'book', 'Books', 1]]);
  });

  it('hands a request to the tab it is for, once', () => {
    requestFocus({ mode: 'games', id: 'g1', query: 'x' });
    expect(takeFocus('songs')).toBeNull();
    expect(takeFocus(['games'])).toMatchObject({ id: 'g1' });
    expect(takeFocus('games')).toBeNull();
  });
});

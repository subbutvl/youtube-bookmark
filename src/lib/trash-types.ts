/** What a Trash entry was before it was deleted. */
export type TrashKind = 'bookmark' | 'link' | 'media' | 'game' | 'read' | 'song' | 'feed';

export interface TrashEntry {
  id: string;
  kind: TrashKind;
  /** The deleted entry's own id. */
  itemId: string;
  title: string;
  /** The entry as JSON, as it was when deleted (a feed also carries its saved articles). */
  data: string;
  deletedAt: string;
}

/** Days an entry stays in the Trash. */
export const TRASH_DAYS = 30;

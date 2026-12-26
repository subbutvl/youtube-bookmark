-- Boards, notes and highlights on RSS articles, and their full text for search.
ALTER TABLE rss_items ADD COLUMN boards TEXT NOT NULL DEFAULT '[]';
ALTER TABLE rss_items ADD COLUMN note TEXT NOT NULL DEFAULT '';
ALTER TABLE rss_items ADD COLUMN highlights TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS rss_text (
  item_id TEXT PRIMARY KEY,
  text TEXT NOT NULL DEFAULT ''
);

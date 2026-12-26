-- Read Later for RSS articles; like starred ones, they are never cleared.
ALTER TABLE rss_items ADD COLUMN later INTEGER NOT NULL DEFAULT 0;

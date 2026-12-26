-- Unfollowed feeds whose saved articles are kept, and when a feed started failing.
ALTER TABLE rss_feeds ADD COLUMN unfollowed_at TEXT;
ALTER TABLE rss_feeds ADD COLUMN failing_since TEXT;

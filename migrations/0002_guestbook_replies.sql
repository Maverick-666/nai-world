-- Public replies are independent rows. Likes and legacy author notes still live on the original message.
CREATE TABLE IF NOT EXISTS guestbook_replies (
  id TEXT PRIMARY KEY,
  parent TEXT NOT NULL,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  official INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS guestbook_replies_thread ON guestbook_replies(parent, created_at);

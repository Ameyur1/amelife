CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY,
  visited_at INTEGER NOT NULL,
  path TEXT NOT NULL,
  source TEXT NOT NULL,
  country TEXT NOT NULL,
  ip TEXT,
  region TEXT,
  city TEXT,
  device TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS visits_time ON visits(visited_at);

import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'inbox.db');

const db = new DatabaseSync(DB_PATH);

db.exec(`PRAGMA journal_mode = WAL`);
db.exec(`PRAGMA foreign_keys = ON`);

db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id          TEXT PRIMARY KEY,
    type        TEXT NOT NULL,
    content     TEXT,
    file_path   TEXT,
    file_name   TEXT,
    file_size   INTEGER,
    mime_type   TEXT,
    ai_desc     TEXT,
    tags        TEXT DEFAULT '[]',
    fingerprint TEXT,
    created_at  INTEGER NOT NULL
  )
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_items_created ON items(created_at DESC)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_items_type    ON items(type)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_items_fp      ON items(fingerprint)`);

// FTS5 for full-text search
try {
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS items_fts
      USING fts5(id UNINDEXED, content, ai_desc, file_name, tokenize='unicode61')
  `);
} catch (e) {
  console.warn('FTS5 not available, search will use LIKE fallback');
}

export default db;

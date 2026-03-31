import express from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import db from '../db.js';
import { analyzeImage, generateTags, checkSemanticDuplicates } from '../services/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

const router = express.Router();

// GET /api/items?page=1&limit=30&type=&tag=
router.get('/', (req, res) => {
  const { page = 1, limit = 30, type, tag, before } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let where = '1=1';
  const params = [];
  if (type) { where += ' AND type=?'; params.push(type); }
  if (tag)  { where += ` AND tags LIKE ?`; params.push(`%"${tag}"%`); }
  if (before) { where += ' AND created_at<?'; params.push(parseInt(before)); }

  const items = db.prepare(`SELECT * FROM items WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, parseInt(limit), offset);
  const total = db.prepare(`SELECT COUNT(*) as c FROM items WHERE ${where}`).get(...params).c;

  res.json({ items: items.map(parseItem), total, page: parseInt(page) });
});

// GET /api/items/search?q=
router.get('/search', (req, res) => {
  const { q = '', limit = 20 } = req.query;
  if (!q.trim()) return res.json({ items: [] });
  try {
    const rows = db.prepare(`
      SELECT i.* FROM items i
      JOIN items_fts f ON i.id = f.id
      WHERE items_fts MATCH ?
      ORDER BY rank LIMIT ?
    `).all(q.trim() + '*', parseInt(limit));
    res.json({ items: rows.map(parseItem) });
  } catch {
    // fallback: LIKE search
    const rows = db.prepare(`
      SELECT * FROM items WHERE content LIKE ? OR ai_desc LIKE ? OR file_name LIKE ?
      ORDER BY created_at DESC LIMIT ?
    `).all(`%${q}%`, `%${q}%`, `%${q}%`, parseInt(limit));
    res.json({ items: rows.map(parseItem) });
  }
});

// POST /api/items/check-dupe  (call before actual save)
router.post('/check-dupe', express.json(), async (req, res) => {
  const { content = '', type = 'text' } = req.body;
  if (!content.trim()) return res.json({ duplicates: [] });

  const fp = fingerprint(content);
  // Exact match
  const exact = db.prepare('SELECT * FROM items WHERE fingerprint=? LIMIT 1').get(fp);
  if (exact) return res.json({ duplicates: [{ id: exact.id, similarity: 1, preview: (exact.content || exact.ai_desc || '').slice(0, 120), exact: true }] });

  // Semantic
  const recent = db.prepare('SELECT id, content, ai_desc, file_name FROM items ORDER BY created_at DESC LIMIT 50').all();
  const dupes = await checkSemanticDuplicates(content, recent);
  res.json({ duplicates: dupes });
});

// POST /api/items  (text)
router.post('/', express.json(), async (req, res) => {
  const { content, type = 'text', transcription } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'content required' });

  const id = uuidv4();
  const fp = fingerprint(content);
  const tags = await generateTags(content, type);
  const now = Date.now();

  db.prepare(`INSERT INTO items(id,type,content,fingerprint,tags,created_at) VALUES(?,?,?,?,?,?)`)
    .run(id, type, content, fp, JSON.stringify(tags), now);

  syncFts(id, content, '', '');
  res.json(parseItem(db.prepare('SELECT * FROM items WHERE id=?').get(id)));
});

// POST /api/items/upload  (file/image/voice)
router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });

  const { type = 'file', transcription = '' } = req.body;
  const id = uuidv4();
  const now = Date.now();
  let aiDesc = '';
  let content = transcription || '';
  let tags = [];

  if (type === 'image') {
    const analysis = await analyzeImage(req.file.path);
    aiDesc = `${analysis.description}${analysis.extracted_text ? ' | Text: ' + analysis.extracted_text : ''}`;
    content = aiDesc;
    tags = await generateTags(aiDesc, 'image');
  } else if (type === 'voice' && transcription) {
    tags = await generateTags(transcription, 'voice');
    content = transcription;
  } else {
    tags = await generateTags(req.file.originalname, 'file');
  }

  const fp = fingerprint(content || req.file.originalname);

  db.prepare(`INSERT INTO items(id,type,content,file_path,file_name,file_size,mime_type,ai_desc,tags,fingerprint,created_at)
              VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, type, content, req.file.filename, req.file.originalname, req.file.size, req.file.mimetype, aiDesc, JSON.stringify(tags), fp, now);

  syncFts(id, content, aiDesc, req.file.originalname);
  res.json(parseItem(db.prepare('SELECT * FROM items WHERE id=?').get(id)));
});

// DELETE /api/items/:id
router.delete('/:id', (req, res) => {
  const item = db.prepare('SELECT * FROM items WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'not found' });
  db.prepare('DELETE FROM items WHERE id=?').run(req.params.id);
  db.prepare('DELETE FROM items_fts WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// GET /api/items/tags  (distinct tags list)
router.get('/tags', (req, res) => {
  const rows = db.prepare('SELECT tags FROM items').all();
  const counts = {};
  rows.forEach(r => {
    try { JSON.parse(r.tags).forEach(t => { counts[t] = (counts[t] || 0) + 1; }); } catch {}
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }));
  res.json(sorted);
});

function fingerprint(text) {
  return crypto.createHash('sha1').update(text.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function parseItem(row) {
  return { ...row, tags: tryParse(row.tags, []) };
}

function tryParse(s, fallback) {
  try { return JSON.parse(s); } catch { return fallback; }
}

function syncFts(id, content, aiDesc, fileName) {
  try {
    db.prepare('INSERT OR REPLACE INTO items_fts(id,content,ai_desc,file_name) VALUES(?,?,?,?)').run(id, content || '', aiDesc || '', fileName || '');
  } catch {}
}

export default router;

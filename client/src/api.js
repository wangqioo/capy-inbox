const BASE = '/api/items';

export async function fetchItems(params = {}) {
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE}?${q}`);
  return res.json();
}

export async function searchItems(q) {
  const res = await fetch(`${BASE}/search?q=${encodeURIComponent(q)}`);
  return res.json();
}

export async function checkDupe(content, type = 'text') {
  const res = await fetch(`${BASE}/check-dupe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, type }),
  });
  return res.json();
}

export async function createTextItem(content) {
  const res = await fetch(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, type: 'text' }),
  });
  return res.json();
}

export async function uploadItem(file, type, transcription = '') {
  const form = new FormData();
  form.append('file', file);
  form.append('type', type);
  if (transcription) form.append('transcription', transcription);
  const res = await fetch(`${BASE}/upload`, { method: 'POST', body: form });
  return res.json();
}

export async function deleteItem(id) {
  const res = await fetch(`${BASE}/${id}`, { method: 'DELETE' });
  return res.json();
}

export async function fetchTags() {
  const res = await fetch(`${BASE}/tags`);
  return res.json();
}

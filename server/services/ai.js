import fs from 'fs';

const GW_URL = 'https://ai-gateway.happycapy.ai/api/v1/chat/completions';
const GW_KEY = process.env.AI_GATEWAY_API_KEY || '';

// Call AI Gateway with a prompt, optionally with a base64 image
async function callAI(prompt, imageBase64 = null, model = 'anthropic/claude-haiku-4.5') {
  const content = imageBase64
    ? [
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
        { type: 'text', text: prompt },
      ]
    : prompt;

  const res = await fetch(GW_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GW_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content }],
      max_tokens: 512,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`AI Gateway error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

// Analyze an image: extract visible text + one-line description
export async function analyzeImage(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    const b64 = buf.toString('base64');
    const result = await callAI(
      'Analyze this image concisely. First, extract any visible text (OCR). Then add a one-sentence description. Format:\nTEXT: <extracted text or "none">\nDESC: <description>',
      b64
    );
    const textMatch = result.match(/TEXT:\s*(.+)/i);
    const descMatch = result.match(/DESC:\s*(.+)/i);
    return {
      extracted_text: textMatch?.[1]?.trim() || '',
      description: descMatch?.[1]?.trim() || result,
    };
  } catch (e) {
    console.error('Image analysis failed:', e.message);
    return { extracted_text: '', description: '' };
  }
}

// Auto-generate tags for any content
export async function generateTags(content, type) {
  try {
    const result = await callAI(
      `Given this ${type} content, return 1-4 short tags (single words or short phrases) that categorize it. Examples: todo, idea, link, code, meeting, shopping, reference, reminder, quote.\n\nContent: ${content.slice(0, 500)}\n\nRespond with only comma-separated tags, nothing else.`
    );
    return result.split(',').map(t => t.trim().toLowerCase()).filter(Boolean).slice(0, 4);
  } catch (e) {
    return [];
  }
}

// Semantic similarity check: compare new content against a list of existing snippets
// Returns array of { id, similarity, preview } for items above threshold
export async function checkSemanticDuplicates(newContent, existingItems) {
  if (!existingItems.length || !newContent.trim()) return [];

  // First pass: exact fingerprint check (done in caller)
  // Second pass: TF-IDF cosine similarity (fast, no API)
  const jaccardMatches = existingItems
    .map(item => ({
      item,
      score: jaccardSimilarity(newContent, item.content || item.ai_desc || ''),
    }))
    .filter(x => x.score > 0.45)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (jaccardMatches.length > 0) return jaccardMatches.map(x => ({ id: x.item.id, similarity: x.score, preview: x.item.content || x.item.ai_desc || x.item.file_name }));

  // Third pass: ask AI only if TF-IDF gave nothing but content is long enough
  if (newContent.length < 30) return [];
  try {
    const candidates = existingItems.slice(0, 10).map((it, i) => `[${i}] ${(it.content || it.ai_desc || it.file_name || '').slice(0, 120)}`).join('\n');
    const result = await callAI(
      `Is the NEW content semantically similar or a duplicate of any item in the LIST?\n\nNEW: ${newContent.slice(0, 300)}\n\nLIST:\n${candidates}\n\nRespond with JSON only: {"matches": [{"index": 0, "reason": "same link"}]} or {"matches": []}`
    );
    const parsed = JSON.parse(result.replace(/```json?|```/g, '').trim());
    return (parsed.matches || []).map(m => ({
      id: existingItems[m.index]?.id,
      similarity: 0.9,
      preview: (existingItems[m.index]?.content || '').slice(0, 100),
    })).filter(m => m.id);
  } catch {
    return [];
  }
}

function jaccardSimilarity(a, b) {
  const tokenize = s => new Set(s.toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter(Boolean));
  const sa = tokenize(a), sb = tokenize(b);
  const intersection = [...sa].filter(x => sb.has(x)).length;
  const union = new Set([...sa, ...sb]).size;
  return union ? intersection / union : 0;
}

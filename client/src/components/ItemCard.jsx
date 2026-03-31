import React, { useState } from 'react';
import { Trash2, FileText, Image, Paperclip, Mic, Copy, Check, Download } from 'lucide-react';
import { deleteItem } from '../api.js';

const TYPE_META = {
  text:  { icon: FileText,  color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/20'  },
  image: { icon: Image,     color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  file:  { icon: Paperclip, color: 'text-orange-400',  bg: 'bg-orange-500/10',  border: 'border-orange-500/20'  },
  voice: { icon: Mic,       color: 'text-purple-400',  bg: 'bg-purple-500/10',  border: 'border-purple-500/20'  },
};

function fmtSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function fmtTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  return isToday
    ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function ItemCard({ item, onDeleted }) {
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const meta = TYPE_META[item.type] || TYPE_META.text;
  const Icon = meta.icon;

  async function handleDelete() {
    setDeleting(true);
    await deleteItem(item.id);
    onDeleted(item.id);
  }

  async function handleCopy() {
    const text = item.content || item.ai_desc || item.file_name || '';
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={`group relative rounded-2xl border ${meta.border} bg-surface-1 overflow-hidden fade-in transition-all hover:border-white/10`}>
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
        <div className={`flex items-center gap-1.5 ${meta.color}`}>
          <div className={`w-6 h-6 rounded-lg ${meta.bg} flex items-center justify-center`}>
            <Icon size={12} />
          </div>
          <span className="text-xs opacity-70 capitalize">{item.type}</span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {(item.type === 'text' || item.content) && (
            <button onClick={handleCopy} className="p-1.5 rounded-lg hover:bg-surface-3 text-white/40 hover:text-white/70 transition-colors">
              {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            </button>
          )}
          {item.file_path && (
            <a
              href={`/uploads/${item.file_path}`}
              download={item.file_name}
              className="p-1.5 rounded-lg hover:bg-surface-3 text-white/40 hover:text-white/70 transition-colors"
            >
              <Download size={13} />
            </a>
          )}
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-1.5 rounded-lg hover:bg-red-500/15 text-white/30 hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-3 pb-3">
        {item.type === 'image' && item.file_path && (
          <div className="mb-2 rounded-xl overflow-hidden bg-surface-3">
            <img
              src={`/uploads/${item.file_path}`}
              alt={item.ai_desc || 'image'}
              className="w-full max-h-56 object-cover"
              loading="lazy"
            />
          </div>
        )}

        {item.type === 'voice' && item.file_path && (
          <div className="mb-2">
            <audio controls className="w-full h-8" style={{ colorScheme: 'dark' }}>
              <source src={`/uploads/${item.file_path}`} type="audio/webm" />
            </audio>
          </div>
        )}

        {item.type === 'file' && item.file_path && (
          <div className="flex items-center gap-3 bg-surface-3 rounded-xl p-3 mb-2">
            <div className={`w-9 h-9 rounded-xl ${meta.bg} flex items-center justify-center flex-shrink-0`}>
              <Paperclip size={16} className={meta.color} />
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white truncate">{item.file_name}</p>
              <p className="text-xs text-white/40">{fmtSize(item.file_size)}</p>
            </div>
          </div>
        )}

        {/* Text content */}
        {item.content && item.type !== 'file' && (
          <p className="text-sm text-white/85 leading-relaxed whitespace-pre-wrap break-words">
            {item.content}
          </p>
        )}

        {/* AI description for images (if content is the AI desc, don't double-show) */}
        {item.type === 'image' && item.ai_desc && item.ai_desc !== item.content && (
          <p className="text-xs text-white/40 mt-1 leading-relaxed">{item.ai_desc}</p>
        )}

        {/* Tags */}
        {item.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {item.tags.map(tag => (
              <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-surface-3 text-white/40">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Timestamp */}
      <div className="px-3 pb-2.5 flex justify-end">
        <span className="text-xs text-white/25">{fmtTime(item.created_at)}</span>
      </div>
    </div>
  );
}

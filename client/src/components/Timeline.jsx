import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Loader2, Inbox } from 'lucide-react';
import ItemCard from './ItemCard.jsx';
import { fetchItems } from '../api.js';

function groupByDate(items) {
  const groups = {};
  items.forEach(item => {
    const d = new Date(item.created_at);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

    let label;
    if (d.toDateString() === today.toDateString()) label = '今天';
    else if (d.toDateString() === yesterday.toDateString()) label = '昨天';
    else label = d.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });

    if (!groups[label]) groups[label] = [];
    groups[label].push(item);
  });
  return groups;
}

export default function Timeline({ newItem, filterType, searchResults, isSearching }) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const loaderRef = useRef(null);

  const load = useCallback(async (p = 1, replace = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const params = { page: p, limit: 20 };
      if (filterType) params.type = filterType;
      const data = await fetchItems(params);
      setTotal(data.total);
      setItems(prev => replace ? data.items : [...prev, ...data.items]);
      setHasMore(p * 20 < data.total);
      setPage(p);
    } finally {
      setLoading(false);
    }
  }, [filterType, loading]);

  // Reload on filter change
  useEffect(() => { setItems([]); setPage(1); setHasMore(true); load(1, true); }, [filterType]);

  // Prepend new item
  useEffect(() => {
    if (newItem) setItems(prev => [newItem, ...prev.filter(i => i.id !== newItem.id)]);
  }, [newItem]);

  // Infinite scroll
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore && !loading) load(page + 1);
    }, { threshold: 0.1 });
    if (loaderRef.current) obs.observe(loaderRef.current);
    return () => obs.disconnect();
  }, [hasMore, loading, page, load]);

  function handleDelete(id) {
    setItems(prev => prev.filter(i => i.id !== id));
    setTotal(t => t - 1);
  }

  const displayItems = isSearching ? (searchResults || []) : items;

  if (!loading && displayItems.length === 0) return (
    <div className="flex flex-col items-center justify-center flex-1 text-center p-8 gap-4 opacity-50">
      <div className="w-16 h-16 rounded-2xl bg-surface-2 flex items-center justify-center">
        <Inbox size={28} className="text-white/30" />
      </div>
      <div>
        <p className="text-white/50 font-medium">{isSearching ? '没有找到相关内容' : '收件箱是空的'}</p>
        <p className="text-white/25 text-sm mt-1">{isSearching ? '换个关键词试试' : '从下方发点什么进来'}</p>
      </div>
    </div>
  );

  const groups = isSearching
    ? { '搜索结果': displayItems }
    : groupByDate(displayItems);

  return (
    <div className="flex-1 overflow-y-auto px-3 pt-3">
      {Object.entries(groups).map(([label, group]) => (
        <div key={label} className="mb-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xs font-semibold text-white/30 uppercase tracking-wider">{label}</span>
            <div className="flex-1 h-px bg-surface-3" />
          </div>
          <div className="space-y-2">
            {group.map(item => (
              <ItemCard key={item.id} item={item} onDeleted={handleDelete} />
            ))}
          </div>
        </div>
      ))}

      {/* Infinite scroll trigger */}
      {!isSearching && (
        <div ref={loaderRef} className="flex justify-center py-4">
          {loading && <Loader2 size={18} className="animate-spin text-white/20" />}
          {!hasMore && items.length > 0 && (
            <p className="text-xs text-white/20">共 {total} 条</p>
          )}
        </div>
      )}
    </div>
  );
}

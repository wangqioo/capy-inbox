import React, { useState, useEffect, useRef } from 'react';
import { Search, X, FileText, Image, Paperclip, Mic, LayoutGrid } from 'lucide-react';
import Timeline from './components/Timeline.jsx';
import CaptureBar from './components/CaptureBar.jsx';
import { searchItems, fetchTags } from './api.js';

const FILTERS = [
  { key: '', label: '全部', Icon: LayoutGrid },
  { key: 'text',  label: '文字', Icon: FileText  },
  { key: 'image', label: '图片', Icon: Image     },
  { key: 'file',  label: '文件', Icon: Paperclip },
  { key: 'voice', label: '语音', Icon: Mic       },
];

export default function App() {
  const [newItem, setNewItem] = useState(null);
  const [filterType, setFilterType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [tags, setTags] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef(null);
  const searchTimer = useRef(null);

  useEffect(() => {
    fetchTags().then(setTags).catch(() => {});
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const { items } = await searchItems(searchQuery);
        setSearchResults(items);
      } catch {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(searchTimer.current);
  }, [searchQuery]);

  function handleSaved(item) {
    setNewItem(item);
    // Refresh tags
    fetchTags().then(setTags).catch(() => {});
  }

  function openSearch() {
    setShowSearch(true);
    setTimeout(() => searchRef.current?.focus(), 100);
  }

  function closeSearch() {
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults(null);
    setIsSearching(false);
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      {/* Header */}
      <header className="flex items-center justify-between px-4 pt-safe pb-2 bg-surface/95 backdrop-blur-sm border-b border-surface-3 sticky top-0 z-10"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        {showSearch ? (
          <div className="flex items-center gap-2 flex-1">
            <div className="flex-1 flex items-center gap-2 bg-surface-2 rounded-xl px-3 py-2 border border-surface-3 focus-within:border-accent/50">
              <Search size={14} className="text-white/30 flex-shrink-0" />
              <input
                ref={searchRef}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="搜索内容..."
                className="flex-1 bg-transparent text-sm text-white placeholder-white/25 outline-none"
              />
            </div>
            <button onClick={closeSearch} className="p-2 text-white/40 hover:text-white/70">
              <X size={18} />
            </button>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-lg font-semibold text-white">Inbox</h1>
            </div>
            <button
              onClick={openSearch}
              className="p-2 rounded-xl hover:bg-surface-2 text-white/40 hover:text-white/70 transition-colors"
            >
              <Search size={20} />
            </button>
          </>
        )}
      </header>

      {/* Filter tabs */}
      <div className="flex gap-1 px-3 py-2 overflow-x-auto scrollbar-none border-b border-surface-3">
        {FILTERS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setFilterType(key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 ${
              filterType === key
                ? 'bg-accent text-white'
                : 'bg-surface-2 text-white/40 hover:text-white/70 hover:bg-surface-3'
            }`}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}

        {/* Tag pills */}
        {tags.slice(0, 8).map(({ tag }) => (
          <button
            key={tag}
            onClick={() => {/* TODO: filter by tag */}}
            className="px-3 py-1.5 rounded-xl text-xs text-white/30 bg-surface-2 hover:bg-surface-3 hover:text-white/50 whitespace-nowrap flex-shrink-0 transition-colors"
          >
            #{tag}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <Timeline
        newItem={newItem}
        filterType={filterType}
        searchResults={searchResults}
        isSearching={isSearching && !!searchQuery}
      />

      {/* Capture bar */}
      <CaptureBar onSaved={handleSaved} />
    </div>
  );
}

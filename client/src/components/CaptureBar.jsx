import React, { useState, useRef } from 'react';
import { Send, Image, Paperclip, Loader2 } from 'lucide-react';
import { checkDupe, createTextItem, uploadItem } from '../api.js';
import VoiceRecorder from './VoiceRecorder.jsx';
import DupeWarning from './DupeWarning.jsx';

export default function CaptureBar({ onSaved }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // { fn } waiting for dupe confirm
  const [duplicates, setDuplicates] = useState(null);
  const fileRef = useRef();
  const imgRef = useRef();
  const textareaRef = useRef();

  async function handleTextSubmit(e) {
    e?.preventDefault();
    const val = text.trim();
    if (!val) return;

    setLoading(true);
    try {
      const { duplicates: dupes } = await checkDupe(val, 'text');
      if (dupes?.length) {
        setDuplicates(dupes);
        setPendingAction({ fn: () => saveText(val) });
        setLoading(false);
        return;
      }
      await saveText(val);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  async function saveText(val) {
    setLoading(true);
    try {
      const item = await createTextItem(val);
      setText('');
      onSaved(item);
    } finally {
      setLoading(false);
      setDuplicates(null);
      setPendingAction(null);
    }
  }

  async function handleFile(e, type) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    await handleUpload(file, type);
  }

  async function handleUpload(file, type, transcription = '') {
    setLoading(true);
    try {
      const item = await uploadItem(file, type, transcription);
      onSaved(item);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTextSubmit();
    }
  }

  function handlePaste(e) {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find(i => i.type.startsWith('image/'));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      handleUpload(file, 'image');
    }
  }

  return (
    <>
      {duplicates && (
        <DupeWarning
          duplicates={duplicates}
          onDismiss={() => { setDuplicates(null); setPendingAction(null); }}
          onSaveAnyway={() => pendingAction?.fn()}
        />
      )}

      <form
        onSubmit={handleTextSubmit}
        className="sticky bottom-0 bg-surface border-t border-surface-3 px-3 pt-2 pb-safe"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-end gap-2 bg-surface-2 rounded-2xl px-3 py-2 border border-surface-3 focus-within:border-accent/50 transition-colors">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={e => {
              setText(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="发点什么..."
            rows={1}
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder-white/25 py-1 min-h-[28px]"
          />

          <div className="flex items-center gap-1 flex-shrink-0 pb-0.5">
            <VoiceRecorder onRecorded={(file, transcript) => handleUpload(file, 'voice', transcript)} />

            <button
              type="button"
              onClick={() => imgRef.current?.click()}
              className="p-2 rounded-xl text-white/40 hover:text-white/70 hover:bg-surface-3 transition-colors"
              title="发图片"
            >
              <Image size={18} />
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="p-2 rounded-xl text-white/40 hover:text-white/70 hover:bg-surface-3 transition-colors"
              title="发文件"
            >
              <Paperclip size={18} />
            </button>

            <button
              type="submit"
              disabled={loading || !text.trim()}
              className="p-2 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </div>
        </div>

        <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={e => handleFile(e, 'image')} />
        <input ref={fileRef} type="file" className="hidden" onChange={e => handleFile(e, 'file')} />
      </form>
    </>
  );
}

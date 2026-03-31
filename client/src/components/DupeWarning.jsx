import React from 'react';
import { AlertTriangle, X, Check } from 'lucide-react';

export default function DupeWarning({ duplicates, onDismiss, onSaveAnyway }) {
  if (!duplicates?.length) return null;

  const isExact = duplicates[0]?.exact;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-surface-2 rounded-2xl border border-amber-500/30 shadow-2xl overflow-hidden fade-in">
        <div className="flex items-center gap-3 p-4 border-b border-surface-3">
          <div className="w-9 h-9 rounded-full bg-amber-500/15 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-amber-400" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">
              {isExact ? '你发过这条一模一样的' : '发现相似内容'}
            </p>
            <p className="text-xs text-white/50 mt-0.5">
              {isExact ? '完全重复，确定要再存一次吗？' : `找到 ${duplicates.length} 条相似记录`}
            </p>
          </div>
        </div>

        <div className="p-4 space-y-2 max-h-48 overflow-y-auto">
          {duplicates.map((d, i) => (
            <div key={i} className="bg-surface-3 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-white/40">
                  {isExact ? '完全相同' : `相似度 ${Math.round(d.similarity * 100)}%`}
                </span>
              </div>
              <p className="text-sm text-white/80 line-clamp-2">{d.preview || '（无文字内容）'}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-2 p-4 pt-0">
          <button
            onClick={onDismiss}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-surface-3 hover:bg-surface-3/80 text-sm text-white/70 transition-colors"
          >
            <X size={15} />
            取消
          </button>
          <button
            onClick={onSaveAnyway}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-sm text-white font-medium transition-colors"
          >
            <Check size={15} />
            仍然保存
          </button>
        </div>
      </div>
    </div>
  );
}

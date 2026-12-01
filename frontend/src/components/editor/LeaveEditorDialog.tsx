'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2 } from 'lucide-react';

/**
 * Asked when leaving the Studio with a design that is not saved yet:
 * Save (then leave) · Don't save (leave) · ✕ / Esc / outside = stay.
 */
export const LeaveEditorDialog: React.FC<{
  open: boolean;
  designName: string;
  onSave: () => Promise<boolean>;
  onLeave: () => void;
  onStay: () => void;
}> = ({ open, designName, onSave, onLeave, onStay }) => {
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) {
      setSaving(false);
      setError(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onStay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onStay]);

  if (!mounted || !open) return null;

  const save = async () => {
    setSaving(true);
    setError(null);
    const ok = await onSave().catch(() => false);
    if (ok) onLeave();
    else {
      setSaving(false);
      setError('Could not save. Check your connection and try again.');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 fx-modal-backdrop"
      onMouseDown={() => !saving && onStay()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-text"
        onMouseDown={(e) => e.stopPropagation()}
        className="relative w-full max-w-[340px] rounded-2xl bg-white dark:bg-slate-900 shadow-xl p-5 fx-modal-open"
      >
        <button
          type="button"
          onClick={onStay}
          disabled={saving}
          aria-label="Close"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>
        <h2 id="leave-title" className="pr-8 text-[16px] font-semibold text-slate-900 dark:text-white">
          Save changes?
        </h2>
        <p id="leave-text" className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
          Your design is not saved yet.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[12.5px] text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onLeave}
            disabled={saving}
            className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[13.5px] font-medium cursor-pointer disabled:opacity-50"
          >
            Don’t save
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            autoFocus
            className="h-10 rounded-xl bg-[#0d99ff] hover:bg-[#0b87e0] disabled:opacity-70 text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

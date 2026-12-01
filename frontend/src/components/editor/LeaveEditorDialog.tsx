'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, Loader2 } from 'lucide-react';

/**
 * Asked when leaving the Studio with a design that is not saved yet:
 * save and leave · leave without saving · stay and keep designing.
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
      setError('The design could not be saved. Check your connection and try again, or leave without saving.');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm fx-modal-backdrop"
      onMouseDown={() => !saving && onStay()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-text"
        onMouseDown={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 fx-modal-open"
      >
        <button
          type="button"
          onClick={onStay}
          disabled={saving}
          aria-label="Close"
          className="absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>
        <span className="w-11 h-11 rounded-full bg-[#eaf0ff] dark:bg-blue-950/60 text-[#1a47b0] dark:text-blue-300 flex items-center justify-center">
          <Save className="w-5 h-5" />
        </span>
        <h2 id="leave-title" className="mt-4 text-[17px] font-semibold text-slate-900 dark:text-white">
          Save your design?
        </h2>
        <p id="leave-text" className="mt-1.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          <b className="text-slate-700 dark:text-slate-200 break-words">{designName || 'This design'}</b> has changes that are not saved to your account yet.
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[12.5px] text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            autoFocus
            className="h-10 rounded-xl bg-[#0d99ff] hover:bg-[#0b87e0] disabled:opacity-70 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
            {saving ? 'Saving…' : 'Save and leave'}
          </button>
          <button
            type="button"
            onClick={onLeave}
            disabled={saving}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[13.5px] font-semibold cursor-pointer disabled:opacity-50"
          >
            Leave without saving
          </button>
          <button
            type="button"
            onClick={onStay}
            disabled={saving}
            className="h-10 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[13.5px] font-medium cursor-pointer disabled:opacity-50"
          >
            Keep designing
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

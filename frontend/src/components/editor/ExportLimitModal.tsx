'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, AlertCircle } from 'lucide-react';
import { useSmoothClose } from '../../hooks/useSmoothClose';
import { EXPORT_LIMIT_EVENT, ExportQuota, resetText } from '../../lib/export-quota';

/** Opens when an export is refused: the allowance is used up (or the export could not start). */
export const ExportLimitModal: React.FC = () => {
  const [info, setInfo] = useState<{ quota?: ExportQuota; error?: string } | null>(null);
  const { closing, close } = useSmoothClose(() => setInfo(null), info !== null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const on = (e: Event) => setInfo((e as CustomEvent).detail || {});
    window.addEventListener(EXPORT_LIMIT_EVENT, on);
    return () => window.removeEventListener(EXPORT_LIMIT_EVENT, on);
  }, []);

  if (!mounted || !info) return null;
  const q = info.quota;
  const Icon = q ? Download : AlertCircle;
  const title = q ? 'You’ve used all your downloads' : 'The download didn’t start';
  const text = q
    ? `StampDraw is free to use, with ${q.limit} download${q.limit === 1 ? '' : 's'} ${q.period === 'day' ? 'per day' : q.period === 'month' ? 'per month' : 'per account'}. ${resetText(q)} You can keep designing and saving in the meantime.`
    : info.error || 'Please try again.';

  return createPortal(
    <div
      className={`fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm fx-modal-backdrop ${closing ? 'fx-modal-closing' : ''}`}
      onMouseDown={close}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 fx-modal-open"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <span className="w-11 h-11 rounded-full bg-[#eaf0ff] dark:bg-blue-950/60 text-[#1a47b0] dark:text-blue-300 flex items-center justify-center">
          <Icon className="w-5 h-5" />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{text}</p>
        {q && (
          <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800 px-3.5 py-3 flex items-center justify-between text-[12.5px]">
            <span className="text-slate-500 dark:text-slate-400">Downloads used</span>
            <b className="text-slate-900 dark:text-white tabular-nums">
              {q.used} / {q.limit}
            </b>
          </div>
        )}
        <button
          type="button"
          onClick={close}
          className="mt-5 w-full h-10 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[13.5px] font-semibold transition-colors cursor-pointer"
        >
          OK, got it
        </button>
      </div>
    </div>,
    document.body
  );
};

'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * A dropdown in the site's own style (replaces the browser's <select>, whose open list can't be
 * styled or aligned). The chosen text wraps instead of being cut off, the list opens right under the
 * box at the same width, and it works with the keyboard (↑ ↓ Home End Enter Esc, or type a letter)
 * and screen readers (listbox / option).
 */
/** keep " / " with the word before it, so a line never starts with "/" */
const nice = (t: string) => t.split(' / ').join('\u00a0/ ');

export function SelectMenu({
  value,
  options,
  onChange,
  labelId,
  className = '',
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  /** id of the visible label, so screen readers announce it */
  labelId?: string;
  className?: string;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(Math.max(0, options.indexOf(value)));
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // close on a click outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  // keep the highlighted option in view
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = () => {
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };
  const choose = (i: number) => {
    onChange(options[i]);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1) {
      // type a letter to jump to the next option starting with it
      const k = e.key.toLowerCase();
      const n = options.length;
      for (let s = 1; s <= n; s++) {
        const i = (active + s) % n;
        if (options[i].toLowerCase().startsWith(k)) { setActive(i); break; }
      }
    }
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId ? `${labelId} ${uid}-value` : undefined}
        aria-activedescendant={open ? `${uid}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-left text-sm font-medium leading-snug bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border transition-colors cursor-pointer ${
          open ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span id={`${uid}-value`} className="min-w-0 [text-wrap:pretty]">{nice(value)}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          className="select-menu-in absolute left-0 right-0 top-full mt-2 z-50 max-h-72 overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-1"
        >
          {options.map((opt, i) => {
            const selected = opt === value;
            return (
              <li
                key={opt}
                id={`${uid}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(i)}
                onClick={() => choose(i)}
                className={`flex items-center justify-between gap-3 min-h-[44px] px-3 py-2 rounded-lg text-sm leading-snug cursor-pointer ${
                  i === active ? 'bg-blue-50 dark:bg-blue-950/50' : ''
                } ${selected ? 'font-semibold text-[#1a47b0] dark:text-blue-300' : 'text-slate-800 dark:text-slate-200'}`}
              >
                <span className="min-w-0 [text-wrap:pretty]">{nice(opt)}</span>
                {selected && <Check className="w-4 h-4 shrink-0" aria-hidden />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

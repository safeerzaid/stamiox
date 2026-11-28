'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Plus, Copy, Trash2, FileText, X } from 'lucide-react';
import { useEditor } from '../../context/EditorContext';
import { useAuth } from '../../context/AuthContext';
import { GUEST_DESIGN_LIMIT, requireLogin } from '../../lib/require-login';

/**
 * Figma-style pages: each page has its own design and layers. Switching pages keeps the
 * page you leave saved. StampDraw is free: signed-in accounts have no page limit
 * (guests get a short trial before they're asked to sign in).
 */
export const PagesSection: React.FC = () => {
  const { pages, activePageId, addPage, switchPage, renamePage, deletePage, duplicatePage } = useEditor();
  const { user } = useAuth();
  const isGuest = !user;
  // guests: a short free trial · signed-in accounts: no limit
  const limit = isGuest ? GUEST_DESIGN_LIMIT : Infinity;

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const atLimit = pages.length >= limit;

  // keep the open page in view
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active-page="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activePageId, pages.length]);

  const tryAdd = (fn: () => void) => {
    if (atLimit) {
      requireLogin(user, 'limit'); // guest trial used up → log in / register
      return;
    }
    fn();
  };

  const startRename = (id: string, name: string) => {
    setConfirmDeleteId(null);
    setRenamingId(id);
    setDraftName(name);
  };
  const finishRename = () => {
    if (renamingId) renamePage(renamingId, draftName);
    setRenamingId(null);
  };

  if (!pages.length) return null;

  return (
    <div className="border-b border-slate-100 dark:border-slate-800 shrink-0">
      {/* Header */}
      <div className="h-9 px-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">Pages</span>
          {isGuest ? (
            <span
              className={`h-[18px] px-1.5 rounded-full text-[10px] font-semibold tabular-nums flex items-center ${
                atLimit ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400' : 'bg-[#e5f2ff] dark:bg-blue-950/60 text-[#0d99ff]'
              }`}
              title={`Free trial: ${GUEST_DESIGN_LIMIT} designs without an account`}
            >
              Trial {pages.length}/{GUEST_DESIGN_LIMIT}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => tryAdd(() => addPage())}
          className="w-6 h-6 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={atLimit ? 'Log in to create more designs' : 'Add page'}
          aria-label="Add page"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Page list */}
      <div ref={listRef} className="max-h-[176px] overflow-y-auto px-1.5 pb-1.5 space-y-0.5">
        {pages.map((p) => {
          const active = p.id === activePageId;
          if (confirmDeleteId === p.id) {
            return (
              <div key={p.id} className="h-8 px-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 flex items-center gap-1.5">
                <span className="flex-1 truncate text-[11.5px] text-rose-700 dark:text-rose-300">Delete “{p.name}”?</span>
                <button
                  type="button"
                  onClick={() => {
                    deletePage(p.id);
                    setConfirmDeleteId(null);
                  }}
                  className="h-6 px-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="h-6 px-2 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            );
          }
          return (
            <div
              key={p.id}
              data-active-page={active}
              onClick={() => renamingId !== p.id && switchPage(p.id)}
              onDoubleClick={() => startRename(p.id, p.name)}
              className={`group h-8 pl-2.5 pr-1 rounded-lg flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
              title="Click to open · double-click to rename"
            >
              <FileText className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#0d99ff]' : 'text-slate-400'}`} />
              {renamingId === p.id ? (
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  onBlur={finishRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') finishRename();
                    if (e.key === 'Escape') setRenamingId(null);
                    e.stopPropagation();
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 min-w-0 h-6 px-1.5 -ml-1 rounded-md text-[12px] font-medium bg-white dark:bg-slate-900 border border-[#0d99ff] outline-none text-slate-900 dark:text-white"
                />
              ) : (
                <span className="flex-1 min-w-0 truncate text-[12px]">{p.name}</span>
              )}
              {renamingId !== p.id && (
                <span className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      tryAdd(() => duplicatePage(p.id));
                    }}
                    className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                    title="Duplicate page"
                    aria-label={`Duplicate ${p.name}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(p.id);
                      }}
                      className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                      title="Delete page"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

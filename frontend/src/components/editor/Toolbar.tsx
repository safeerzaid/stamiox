'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useEditor } from '../../context/EditorContext';
import { STAMP_MOUNT_PRESETS } from '../../lib/units';
import { Tooltip } from '../common/Tooltip';
import { ShapeSizeBadge } from '../common/ShapeSizeBadge';
import { ThemeToggle } from '../common/ThemeToggle';
import { HelpTourButton } from '../tour/HelpTourButton';
import { MyDesignsModal } from './MyDesignsModal';
import { SaveSplitButton } from './SaveSplitButton';
import { LeaveEditorDialog } from './LeaveEditorDialog';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTour } from '../tour/TourProvider';
import { requireLogin } from '../../lib/require-login';
import {
  ArrowLeft,
  ChevronDown,
  Play,
  Share2,
  Download,
  Cloud,
  History,
  Check,
  Stamp,
  Undo2,
  Redo2,
  Copy,
  ClipboardPaste,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PanelLeft,
  PanelRight,
  LayoutGrid,
  X,
  Minus,
  Plus,
  HelpCircle,
  MoreHorizontal,
  Moon,
  Sun,
  Maximize,
} from 'lucide-react';

interface ToolbarProps {
  onOpenClipartModal: () => void;
  onOpenExportModal: () => void;
  onOpenSupportModal?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  onOpenClipartModal,
  onOpenExportModal,
  onOpenSupportModal,
}) => {
  const {
    mountPreset,
    setMountPreset,
    switchCanvasShape,
    widthMm,
    heightMm,
    shape,
    zoom,
    setZoom,
    saveProjectToCloud,
    isSaving,
    hasUnsavedChanges,
    projectTitle,
    setProjectTitle,
    canUndo,
    canRedo,
    undo,
    redo,
    canCopy,
    canPaste,
    copySelected,
    pasteElement,
    isLeftSidebarOpen,
    isRightSidebarOpen,
    toggleLeftSidebar,
    toggleRightSidebar,
    viewMode,
    setViewMode,
    a4Instances,
    editingA4InstanceId,
    stopEditingA4Instance,
    projectId,
    elements,
  } = useEditor();

  const [isMountOpen, setIsMountOpen] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isDesignsOpen, setIsDesignsOpen] = useState(false);
  const { user } = useAuth();
  // "Saved" only once the design really is on the account
  const needsSave = hasUnsavedChanges || !projectId;
  const [mountShapeFilter, setMountShapeFilter] = useState<string>('ALL');

  // Back arrow: a design with unsaved changes asks first (save and leave / leave / keep designing)
  const router = useRouter();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const goHome = () => router.push('/');
  const handleBack = () => {
    if (needsSave && elements.length > 0) setLeaveOpen(true);
    else goHome();
  };

  // ⋯ menu (below desktop): the controls that do not fit in the one-row header
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  // Zooming from the ⋯ menu: the menu covers the stamp, so while − / + are pressed the menu hides and a
  // small zoom pill sits in the free strip above the stamp (between Items and Settings); the menu comes
  // back a moment after the last press.
  const [zoomPeek, setZoomPeek] = useState(false);
  const [pillTop, setPillTop] = useState(120);
  const zoomPeekTimer = useRef<number | null>(null);
  const peekWhileZooming = () => {
    if (!zoomPeek) {
      const r = Array.from(document.querySelectorAll('[data-tour="settings-toggle"]'))
        .map((el) => el.getBoundingClientRect())
        .find((b) => b.width > 0 && b.height > 0);
      setPillTop(r ? r.top + r.height / 2 : 120);
    }
    setZoomPeek(true);
    if (zoomPeekTimer.current) window.clearTimeout(zoomPeekTimer.current);
    zoomPeekTimer.current = window.setTimeout(() => setZoomPeek(false), 1500);
  };
  useEffect(() => {
    if (!isMoreOpen) setZoomPeek(false);
  }, [isMoreOpen]);
  useEffect(() => () => {
    if (zoomPeekTimer.current) window.clearTimeout(zoomPeekTimer.current);
  }, []);
  const moreRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme, toggleTheme } = useTheme();
  const { replay: replayTour } = useTour();
  useEffect(() => {
    if (!isMoreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setIsMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [isMoreOpen]);
  // "Fit to screen": the canvas fits the stamp into the free space (and forgets a manual zoom)
  const fitToScreen = () => window.dispatchEvent(new Event('stampdraw:fit'));

  const handleSave = async () => {
    await saveProjectToCloud();
  };

  // Choosing a shape tab switches the canvas to that shape right away, using the preset
  // closest in area to the current stamp (borders are morphed by setMountPreset).
  const handleShapeTab = (shapeId: string) => {
    setMountShapeFilter(shapeId);
    if (shapeId !== 'ALL') switchCanvasShape(shapeId as any);
  };

  return (
    <header className="tb-bar w-full bg-white dark:bg-slate-900 text-[#1e1e1e] dark:text-slate-100 border-b border-[#e5e5e5] dark:border-slate-800 px-1.5 sm:px-3 h-14 md:h-12 shrink-0 flex flex-nowrap items-center justify-between gap-1 md:gap-2 select-none z-40 relative shadow-2xs min-w-0 transition-colors">
      {/* --- LEFT: PANEL TOGGLE, HOME, DESIGN NAME & STAMP SIZE --- */}
      <div className="flex items-center gap-0.5 min-w-0 max-xl:flex-1">
        {/* only while the layers panel is hidden — when it is open, its own header has the collapse button */}
        {!isLeftSidebarOpen && (
          <Tooltip content="Show the list of items" shortcut="L" side="bottom">
            <button
              type="button"
              onClick={toggleLeftSidebar}
              aria-pressed={false}
              aria-label="Show or hide the list of items"
              className="max-xl:hidden h-8 w-8 rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </Tooltip>
        )}

        <Tooltip content="Back to home" side="bottom">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back to home"
            className="tap44 h-8 w-8 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 group cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          </button>
        </Tooltip>
        <LeaveEditorDialog
          open={leaveOpen}
          designName={projectTitle}
          onSave={async () => !!(await saveProjectToCloud())}
          onLeave={() => {
            setLeaveOpen(false);
            goHome();
          }}
          onStay={() => setLeaveOpen(false)}
        />

        <span aria-hidden className="max-md:hidden h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1.5 shrink-0" />

        {/* Design name — click to rename */}
        <div className="flex items-center min-w-0 mr-1.5 max-md:mr-0.5 max-xl:flex-1">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="font-semibold text-[13px] text-slate-900 dark:text-white bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 ring-1 ring-transparent focus:ring-[#0d99ff] px-2 h-8 max-md:h-10 max-md:text-[16px] rounded-md outline-none [field-sizing:content] max-xl:[field-sizing:fixed] max-xl:w-full min-w-0 md:min-w-[60px] tb-title text-ellipsis transition-colors"
            aria-label="Design name"
            placeholder="Untitled stamp"
            title={projectTitle ? `${projectTitle} (click to rename)` : "Click to rename"}
          />
        </div>

        {/* Stamp size chip */}
        <div className="relative tb-show-wide shrink-0">
          <button
            onClick={() => setIsMountOpen(!isMountOpen)}
            aria-expanded={isMountOpen}
            title={mountPreset ? mountPreset.name : 'Stamp size'}
            className={`flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer select-none ${
              isMountOpen
                ? 'bg-[#e5f2ff] dark:bg-blue-950/60 text-[#0d99ff]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            <ShapeSizeBadge shape={shape} widthMm={widthMm} heightMm={heightMm} />
            <ChevronDown className={`w-3.5 h-3.5 opacity-60 shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${isMountOpen ? 'rotate-180' : ''}`} />
          </button>

          {isMountOpen && (
            <div
              className="absolute left-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-xl shadow-xl ring-1 ring-slate-200 dark:ring-slate-750 z-50 fx-menu text-xs flex flex-col overflow-hidden text-slate-800 dark:text-slate-200"
              onMouseLeave={() => setIsMountOpen(false)}
            >
              {/* Header */}
              <div className="px-3.5 pt-3 pb-2.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                <span className="text-[13px] font-semibold text-slate-900 dark:text-white">Stamp size</span>
                <span className="text-[11px] text-slate-400 dark:text-slate-400 tabular-nums">
                  <ShapeSizeBadge shape={shape} widthMm={widthMm} heightMm={heightMm} />
                </span>
              </div>

              {/* Shape filter */}
              <div className="px-3 py-2">
                <div className="grid grid-cols-5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {[
                    { id: 'ALL', label: 'All' },
                    { id: 'ROUND', label: 'Round' },
                    { id: 'RECTANGULAR', label: 'Rect' },
                    { id: 'OVAL', label: 'Oval' },
                    { id: 'SQUARE', label: 'Square' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => handleShapeTab(tab.id)}
                      className={`h-6 rounded-md text-[11px] font-medium transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] active:scale-[0.95] active:duration-100 cursor-pointer ${
                        mountShapeFilter === tab.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Presets */}
              <div className="px-1.5 pb-1.5 overflow-y-auto max-h-[320px] border-t border-slate-100 dark:border-slate-800 pt-1.5">
                {STAMP_MOUNT_PRESETS
                  .filter((p) => mountShapeFilter === 'ALL' || p.shape === mountShapeFilter)
                  .map((preset) => {
                    const isSelected = mountPreset?.id === preset.id || (!mountPreset && widthMm === preset.widthMm && heightMm === preset.heightMm);
                    const k = 18 / Math.max(preset.widthMm, preset.heightMm);
                    const gw = Math.max(6, preset.widthMm * k);
                    const gh = Math.max(6, preset.heightMm * k);
                    const radius = preset.shape === 'ROUND' || preset.shape === 'OVAL' ? '50%' : '2px';

                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setMountPreset(preset);
                          setIsMountOpen(false);
                        }}
                        className={`fx-item w-full flex items-center gap-3 px-2 py-1.5 rounded-lg text-left ${
                          isSelected ? 'bg-[#e5f2ff] dark:bg-blue-950/60' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="w-6 h-6 flex items-center justify-center shrink-0">
                          <span
                            className={`border-[1.5px] ${isSelected ? 'border-[#0d99ff]' : 'border-slate-400'}`}
                            style={{ width: gw, height: gh, borderRadius: radius }}
                          />
                        </span>
                        <span className="flex flex-col min-w-0 flex-1 leading-tight">
                          <span className={`text-[12px] font-medium truncate ${isSelected ? 'text-[#0d99ff]' : 'text-slate-800 dark:text-slate-200'}`}>
                            {preset.name.replace(/\(.*\)/, '').trim()}
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-400 truncate">
                            {preset.brand} ·{' '}
                            {preset.shape === 'ROUND' ? `Ø ${preset.widthMm} mm` : `${preset.widthMm} × ${preset.heightMm} mm`}
                          </span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-[#0d99ff] shrink-0" />}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* --- CENTER: SINGLE / A4 SHEET SWITCH (or the way back while editing an A4 copy) --- */}
      <div className="hidden md:flex flex-1 max-xl:flex-none justify-center min-w-max px-1">
        {editingA4InstanceId && viewMode === 'SINGLE' ? (
          <button
            type="button"
            onClick={stopEditingA4Instance}
            title="Save changes and return to the A4 sheet"
            className="fx-panel h-8 pl-2 pr-3 flex items-center gap-2 rounded-full bg-[#e5f2ff] dark:bg-blue-950/60 text-[#0d99ff] text-[12px] font-semibold hover:bg-[#d6ebff] dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
          >
            <span className="relative flex w-2 h-2">
              <span className="absolute inset-0 rounded-full bg-[#0d99ff] animate-ping opacity-60" />
              <span className="relative w-2 h-2 rounded-full bg-[#0d99ff]" />
            </span>
            Editing a copy
            <span className="flex items-center gap-1 pl-2 ml-0.5 border-l border-[#0d99ff]/25">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to A4 sheet
            </span>
          </button>
        ) : (
          <div role="tablist" aria-label="View: one stamp or A4 print sheet" className="relative grid grid-cols-2 p-0.5 rounded-full bg-slate-100 dark:bg-slate-800 shrink-0 whitespace-nowrap">
            {/* sliding highlight */}
            <span
              aria-hidden
              className={`absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-white dark:bg-slate-700 shadow-[0_1px_3px_rgba(15,23,42,0.12)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                viewMode === 'A4_SHEET' ? 'translate-x-full' : ''
              }`}
            />
            <Tooltip content="One stamp: design and edit a single stamp, shown large" side="bottom" className="w-full">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'SINGLE'}
              onClick={() => setViewMode('SINGLE')}
              className={`hit44 relative z-10 w-full h-7 px-3.5 flex items-center justify-center gap-1.5 rounded-full text-[12px] whitespace-nowrap transition-colors cursor-pointer ${
                viewMode === 'SINGLE' ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <Stamp className={`w-3.5 h-3.5 ${viewMode === 'SINGLE' ? 'text-[#0d99ff]' : ''}`} />
              <span className="tb-label-mid">One stamp</span>
            </button>
            </Tooltip>
            <Tooltip content="A4 print sheet: place many stamps on one A4 page to print them together" side="bottom" className="w-full">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'A4_SHEET'}
              onClick={() => setViewMode('A4_SHEET')}
              className={`hit44 relative z-10 w-full h-7 px-3.5 flex items-center justify-center gap-1.5 rounded-full text-[12px] whitespace-nowrap transition-colors cursor-pointer ${
                viewMode === 'A4_SHEET' ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <LayoutGrid className={`w-3.5 h-3.5 ${viewMode === 'A4_SHEET' ? 'text-[#0d99ff]' : ''}`} />
              <span className="tb-label-mid">A4 print sheet</span>
              {a4Instances.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0d99ff] text-white text-[10px] font-bold leading-[18px] text-center tabular-nums">
                  {a4Instances.length}
                </span>
              )}
            </button>
            </Tooltip>
          </div>
        )}
      </div>

      {/* --- RIGHT: UNDO/REDO, ZOOM, THEME, SAVE & EXPORT --- */}
      {(() => {
        const ICON = 'h-8 w-8 rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer select-none';
        const IDLE = 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800';
        const OFF = 'text-slate-300 dark:text-slate-600 cursor-not-allowed';
        const DIVIDER = <span aria-hidden className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />;
        const ZOOM_LEVELS = [1, 1.5, 2, 2.2, 2.5, 3];
        const stepZoom = (dir: 1 | -1) => {
          const next = dir > 0 ? ZOOM_LEVELS.find((z) => z > zoom + 0.001) : [...ZOOM_LEVELS].reverse().find((z) => z < zoom - 0.001);
          if (next) setZoom(next);
        };
        const atMin = zoom <= ZOOM_LEVELS[0] + 0.001;
        const atMax = zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1] - 0.001;

        return (
          <div className="flex flex-nowrap items-center gap-0.5 shrink-0">
            {/* Undo / Redo / Copy / Paste */}
            <div className="flex items-center gap-0.5">
              <Tooltip content="Undo" shortcut="Ctrl+Z" side="bottom">
                <button data-tour="undo" onClick={undo} disabled={!canUndo} className={`tap44 ${ICON} ${canUndo ? IDLE : OFF}`} aria-label="Undo">
                  <Undo2 className="w-4 h-4" />
                </button>
              </Tooltip>
              <Tooltip content="Redo" shortcut="Ctrl+Y" side="bottom">
                <button onClick={redo} disabled={!canRedo} className={`tap44 ${ICON} ${canRedo ? IDLE : OFF}`} aria-label="Redo">
                  <Redo2 className="w-4 h-4" />
                </button>
              </Tooltip>
              <span className="max-md:hidden">{DIVIDER}</span>
            </div>

            {/* Zoom: − 220% ▾ + (in the ⋯ menu on phones) */}
            <div className="relative max-md:hidden flex items-center">
              <button type="button" onClick={() => stepZoom(-1)} disabled={atMin} className={`${ICON} w-7 hidden min-[1360px]:flex ${atMin ? OFF : IDLE}`} title="Zoom out" aria-label="Zoom out">
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsZoomOpen(!isZoomOpen)}
                className={`hit44 relative h-8 min-w-[60px] px-1.5 rounded-md flex items-center justify-center gap-0.5 text-[12px] font-medium tabular-nums transition-colors ${
                  isZoomOpen ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Zoom level"
                aria-expanded={isZoomOpen}
              >
                {Math.round(zoom * 100)}%
                <ChevronDown className={`w-3 h-3 text-slate-400 dark:text-slate-400 transition-transform duration-300 ${isZoomOpen ? 'rotate-180' : ''}`} />
              </button>
              <button type="button" onClick={() => stepZoom(1)} disabled={atMax} className={`${ICON} w-7 hidden min-[1360px]:flex ${atMax ? OFF : IDLE}`} title="Zoom in" aria-label="Zoom in">
                <Plus className="w-3.5 h-3.5" />
              </button>

              {isZoomOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-40 bg-white dark:bg-slate-900 rounded-xl shadow-xl ring-1 ring-slate-200 dark:ring-slate-700 p-1 z-50 fx-menu text-slate-700 dark:text-slate-200"
                  onMouseLeave={() => setIsZoomOpen(false)}
                >
                  {ZOOM_LEVELS.map((z) => {
                    const active = Math.abs(zoom - z) < 0.001;
                    return (
                      <button
                        key={z}
                        onClick={() => {
                          setZoom(z);
                          setIsZoomOpen(false);
                        }}
                        className={`fx-item w-full h-7 px-2.5 flex items-center justify-between rounded-md text-[12px] tabular-nums cursor-pointer ${
                          active ? 'text-[#0d99ff] font-medium bg-[#e5f2ff] dark:bg-blue-950/60' : ''
                        }`}
                      >
                        {Math.round(z * 100)}%
                        {active && <Check className="w-3.5 h-3.5 text-[#0d99ff]" />}
                      </button>
                    );
                  })}
                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                  <button
                    onClick={() => {
                      fitToScreen();
                      setIsZoomOpen(false);
                    }}
                    className="fx-item w-full h-7 px-2.5 flex items-center justify-between rounded-md text-[12px] text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Fit to screen
                    <Maximize className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              )}
            </div>

            <span className="max-md:hidden">{DIVIDER}</span>

            {/* Support, Requirements & Suggestions */}
            {onOpenSupportModal && (
              <Tooltip content="Help: ask a question or tell us what you need" side="bottom">
                <button
                  type="button"
                  onClick={onOpenSupportModal}
                  className={`${ICON} ${IDLE} hover:text-[#0d99ff] hidden min-[1360px]:flex`}
                  aria-label="Help"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            {/* Help, theme and My designs: in the header on desktop, in the ⋯ menu below that */}
            <div className="hidden xl:flex items-center gap-0.5">
            {/* Help: replays the editor guide */}
            <HelpTourButton variant="editor" />

            {/* Theme + Save */}
            <ThemeToggle size="sm" variant="ghost" />
            {/* History: the user's saved designs & templates */}
            <Tooltip content="My designs: designs you have saved" side="bottom">
              <button
                type="button"
                onClick={() => requireLogin(user, 'designs') && setIsDesignsOpen(true)}
                className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <History className="w-4 h-4" />
                <span className="tb-label-wide">My designs</span>
              </button>
            </Tooltip>
            </div>

            {/* Save to the account  ·  ▾ Save as template (in the ⋯ menu on phones) */}
            <div className="max-md:hidden flex">
              <SaveSplitButton />
            </div>
            <MyDesignsModal isOpen={isDesignsOpen} onClose={() => setIsDesignsOpen(false)} />


            {/* Export — the one primary action */}
            <Tooltip content="Download your stamp to print or send to your stamp maker" side="bottom">
              <button
                data-tour="export"
                onClick={onOpenExportModal}
                aria-label="Download"
                className="tap44 flex h-8 ml-1 md:ml-1.5 items-center justify-center gap-1.5 px-3 max-[479px]:px-0 max-[479px]:w-11 rounded-lg bg-[#0d99ff] hover:bg-[#0b87e0] active:scale-[0.97] text-white text-[12px] font-semibold shadow-[0_4px_12px_-4px_rgba(13,153,255,0.7)] transition-all shrink-0 cursor-pointer select-none"
              >
                <Download className="w-4 h-4 min-[480px]:w-3.5 min-[480px]:h-3.5" />
                {/* very narrow phones: icon only */}
                <span className="max-[479px]:sr-only">Download</span>
              </button>
            </Tooltip>

            {/* Inspector panel toggle */}
            <Tooltip content={isRightSidebarOpen ? 'Hide panel' : 'Show panel'} side="bottom">
              <button
                type="button"
                data-tour="settings-toggle"
                onClick={toggleRightSidebar}
                aria-pressed={isRightSidebarOpen}
                className={`max-xl:hidden ${ICON} ml-0.5 ${isRightSidebarOpen ? 'text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800' : IDLE}`}
                aria-label="Show or hide stamp settings"
              >
                {isRightSidebarOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
              </button>
            </Tooltip>

            {/* ⋯ menu (below desktop). Phones: Save, zoom, One stamp / A4 print sheet. Below desktop: Help, theme, My designs */}
            <div ref={moreRef} className="relative xl:hidden">
              <button
                type="button"
                onClick={() => setIsMoreOpen((v) => !v)}
                aria-expanded={isMoreOpen}
                aria-haspopup="menu"
                aria-label="More options"
                title="More options"
                className={`tap44 ${ICON} ml-0.5 ${isMoreOpen ? 'text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800' : IDLE}`}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              {isMoreOpen && zoomPeek && (
                // outer box places it (centred, on the Items / Settings line); inner box animates
                <div style={{ top: pillTop }} className="md:hidden fixed inset-x-0 z-50 h-0 flex items-center justify-center pointer-events-none">
                <div
                  role="group"
                  aria-label="Zoom"
                  className="pointer-events-auto h-10 px-0.5 flex items-center rounded-full bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-700 shadow-lg text-slate-700 dark:text-slate-200 fx-menu"
                >
                  <button type="button" onClick={() => { stepZoom(-1); peekWhileZooming(); }} disabled={atMin} aria-label="Zoom out" className={`w-9 h-9 rounded-full flex items-center justify-center ${atMin ? OFF : IDLE}`}>
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center text-[13px] font-semibold tabular-nums">{Math.round(zoom * 100)}%</span>
                  <button type="button" onClick={() => { stepZoom(1); peekWhileZooming(); }} disabled={atMax} aria-label="Zoom in" className={`w-9 h-9 rounded-full flex items-center justify-center ${atMax ? OFF : IDLE}`}>
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                </div>
              )}
              {isMoreOpen && (
                <div
                  role="menu"
                  data-peek={zoomPeek || undefined}
                  className={`${zoomPeek ? 'invisible' : ''}` + " fx-menu absolute right-0 top-full mt-1.5 w-72 max-w-[calc(100vw-12px)] max-h-[calc(100vh-72px)] supports-[height:100dvh]:max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-700 shadow-xl p-2 z-50 text-slate-700 dark:text-slate-200 space-y-2"}
                >
                  {/* phones: Save + its options */}
                  <div className="md:hidden">
                    <SaveSplitButton layout="menu" />
                  </div>

                  {/* phones: zoom + fit (while zooming, the pill below takes over) */}
                  <div className="md:hidden rounded-lg bg-slate-50 dark:bg-slate-800/60 p-1.5 space-y-1.5">
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 text-[14px] font-medium mr-auto">Zoom</span>
                      <button type="button" onClick={() => { stepZoom(-1); peekWhileZooming(); }} disabled={atMin} aria-label="Zoom out" className={`w-11 h-11 rounded-lg flex items-center justify-center ${atMin ? OFF : IDLE}`}>
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-14 text-center text-[14px] font-semibold tabular-nums">{Math.round(zoom * 100)}%</span>
                      <button type="button" onClick={() => { stepZoom(1); peekWhileZooming(); }} disabled={atMax} aria-label="Zoom in" className={`w-11 h-11 rounded-lg flex items-center justify-center ${atMax ? OFF : IDLE}`}>
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => { fitToScreen(); setIsMoreOpen(false); }}
                      className="w-full h-11 px-3 rounded-lg flex items-center gap-2.5 text-[14px] font-medium hover:bg-white dark:hover:bg-slate-800"
                    >
                      <Maximize className="w-4 h-4 text-slate-500" />
                      Fit to screen
                    </button>
                  </div>

                  {/* phones: One stamp / A4 print sheet */}
                  <div className="md:hidden">
                    {editingA4InstanceId && viewMode === 'SINGLE' ? (
                      <button
                        type="button"
                        onClick={() => { stopEditingA4Instance(); setIsMoreOpen(false); }}
                        className="w-full h-11 px-3 rounded-lg flex items-center gap-2.5 text-[14px] font-semibold bg-[#e5f2ff] dark:bg-blue-950/60 text-[#0d99ff]"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Back to A4 sheet
                      </button>
                    ) : (
                      <div role="group" aria-label="View" className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
                        {([
                          { v: 'SINGLE', label: 'One stamp', Icon: Stamp },
                          { v: 'A4_SHEET', label: 'A4 print sheet', Icon: LayoutGrid },
                        ] as const).map(({ v, label, Icon }) => (
                          <button
                            key={v}
                            type="button"
                            aria-pressed={viewMode === v}
                            onClick={() => { setViewMode(v); setIsMoreOpen(false); }}
                            className={`h-11 px-2 rounded-lg flex items-center justify-center gap-1.5 text-[13px] whitespace-nowrap ${
                              viewMode === v ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-sm' : 'text-slate-600 dark:text-slate-300 font-medium'
                            }`}
                          >
                            <Icon className={`w-4 h-4 ${viewMode === v ? 'text-[#0d99ff]' : ''}`} />
                            {label}
                            {v === 'A4_SHEET' && a4Instances.length > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0d99ff] text-white text-[10px] font-bold leading-[18px] text-center tabular-nums">{a4Instances.length}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* below desktop: Help, theme, My designs */}
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setIsMoreOpen(false); replayTour(); }}
                      className="w-full h-11 px-3 rounded-lg flex items-center gap-2.5 text-[14px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <HelpCircle className="w-4 h-4 text-slate-500" />
                      Help: show the guide
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={toggleTheme}
                      className="w-full h-11 px-3 rounded-lg flex items-center gap-2.5 text-[14px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
                      {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setIsMoreOpen(false); if (requireLogin(user, 'designs')) setIsDesignsOpen(true); }}
                      className="w-full h-11 px-3 rounded-lg flex items-center gap-2.5 text-[14px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <History className="w-4 h-4 text-slate-500" />
                      My designs
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

    </header>
  );
};

'use client';

import { RequireLogin } from '../../components/common/RequireLogin';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  RotateCcw,
  ArrowLeft,
  RectangleHorizontal,
  Circle,
  Square,
  Building2,
  Image as ImageIcon,
  User,
  PenTool,
} from 'lucide-react';
import { generateStampSvg } from '../../lib/svg-generator';
import {
  DesignStyle,
  ShapeOption,
  ContentPreset,
  generateInteractiveStamp,
} from '../../lib/interactive-generator';

const DESIGN_STYLES: { id: DesignStyle; title: string; desc: string }[] = [
  { id: 'professional', title: 'Professional', desc: 'Formal business style' },
  { id: 'minimal', title: 'Minimal', desc: 'Clean and simple' },
  { id: 'bold', title: 'Bold', desc: 'Strong typography' },
  { id: 'classic', title: 'Classic', desc: 'Traditional stamp style' },
];

const SHAPE_OPTIONS: { id: ShapeOption; label: string }[] = [
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'round', label: 'Round' },
  { id: 'square', label: 'Square' },
];

const CONTENT_PRESETS: { id: ContentPreset; label: string; icon: typeof Building2 }[] = [
  { id: 'company_address', label: 'Company + Address', icon: Building2 },
  { id: 'company_logo', label: 'Company + Logo', icon: ImageIcon },
  { id: 'name_designation', label: 'Name + Title', icon: User },
  { id: 'custom', label: 'Custom Content', icon: PenTool },
];

const INK_SWATCHES = [
  { id: 'blue', name: 'Stamp Blue', hex: '#1e3a8a' },
  { id: 'navy', name: 'Official Navy', hex: '#0f172a' },
  { id: 'red', name: 'Official Red', hex: '#dc2626' },
  { id: 'green', name: 'Desk Green', hex: '#15803d' },
  { id: 'violet', name: 'Violet', hex: '#6b21a8' },
  { id: 'black', name: 'Carbon Black', hex: '#111827' },
];

function InteractivePage() {
  const router = useRouter();

  // Selection states
  const [selectedStyle, setSelectedStyle] = useState<DesignStyle>('minimal');
  const [selectedShape, setSelectedShape] = useState<ShapeOption>('rectangle');
  const [selectedPreset, setSelectedPreset] = useState<ContentPreset>('company_address');

  // Content form fields
  const [companyName, setCompanyName] = useState<string>('APEX INFOTECH SOLUTIONS');
  const [address, setAddress] = useState<string>('MG ROAD, KOCHI, KERALA');
  const [personName, setPersonName] = useState<string>('DR. ARUN KUMAR');
  const [designation, setDesignation] = useState<string>('MANAGING DIRECTOR');
  const [phone, setPhone] = useState<string>('+91 98470 12345 · GST: 32AAAAA0000A1Z5');
  const [selectedInk, setSelectedInk] = useState<string>('#1e3a8a');

  // Generate stamp in real-time
  const activeStamp = useMemo(() => {
    return generateInteractiveStamp({
      style: selectedStyle,
      shape: selectedShape,
      contentPreset: selectedPreset,
      companyName,
      address,
      personName,
      designation,
      phone,
      inkColor: selectedInk,
    });
  }, [selectedStyle, selectedShape, selectedPreset, companyName, address, personName, designation, phone, selectedInk]);

  // Generate SVG string for live rendering
  // changes whenever a choice changes: the preview briefly highlights so you see what changed
  const changeKey = `${selectedStyle}-${selectedShape}-${selectedPreset}-${selectedInk}`;

  const liveSvg = useMemo(() => {
    return generateStampSvg({
      widthMm: activeStamp.widthMm,
      heightMm: activeStamp.heightMm,
      inkColor: activeStamp.inkColor,
      elements: activeStamp.elements,
      shape: activeStamp.shape,
    });
  }, [activeStamp]);

  const handleExploreDesign = () => {
    try {
      localStorage.setItem(
        'stamiox_ai_pending_stamp',
        JSON.stringify({
          title: activeStamp.title,
          shape: activeStamp.shape,
          widthMm: activeStamp.widthMm,
          heightMm: activeStamp.heightMm,
          inkColor: activeStamp.inkColor,
          elements: activeStamp.elements,
        })
      );
    } catch {}
    router.push('/editor');
  };

  const handleReset = () => {
    setSelectedStyle('minimal');
    setSelectedShape('rectangle');
    setSelectedPreset('company_address');
    setCompanyName('APEX INFOTECH SOLUTIONS');
    setAddress('MG ROAD, KOCHI, KERALA');
    setPersonName('DR. ARUN KUMAR');
    setDesignation('MANAGING DIRECTOR');
    setPhone('+91 98470 12345 · GST: 32AAAAA0000A1Z5');
    setSelectedInk('#1e3a8a');
  };

  const styleLabel = selectedStyle.charAt(0).toUpperCase() + selectedStyle.slice(1);
  const shapeLabel = selectedShape.charAt(0).toUpperCase() + selectedShape.slice(1);
  const presetLabel = CONTENT_PRESETS.find((p) => p.id === selectedPreset)?.label || '';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Back Link */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <Link
            href="/editor"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Studio Canvas</span>
          </Link>
          <span className="text-xs text-slate-400 font-mono whitespace-nowrap">100% Vector CAD</span>
        </div>

        {/* Main Interactive Card */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-clip p-4 min-[400px]:p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                Interactive Stamp Studio
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Choose a style, shape and layout. Your stamp changes as you choose.
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Left Controls Column (7 Cols) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Phones / tablets: your stamp stays in view at the top while you choose (desktop has it on the right) */}
              <div data-tour="ia-preview" className="lg:hidden sticky top-[76px] z-20 -mx-1 px-1 pt-1 pb-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Your stamp
                  </span>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {activeStamp.widthMm} × {activeStamp.heightMm} mm
                  </span>
                </div>
                <div className="h-36 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50/70 to-slate-100/40 dark:from-slate-900 dark:to-slate-950 flex items-center justify-center p-3 relative overflow-hidden shadow-inner">
                  <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] opacity-40 dark:opacity-15 pointer-events-none" />
                  <div
                    key={changeKey}
                    className={`ia-pop w-full h-full flex items-center justify-center drop-shadow-md ${
                      activeStamp.shape === 'RECTANGULAR'
                        ? '[&>svg]:w-auto [&>svg]:h-auto [&>svg]:max-w-[92%] [&>svg]:max-h-[86%]'
                        : '[&>svg]:w-auto [&>svg]:h-auto [&>svg]:max-w-[86%] [&>svg]:max-h-[86%]'
                    } [&>svg]:mx-auto [&>svg]:my-auto z-10`}
                    suppressHydrationWarning // element ids in the preview are random per render — same picture
                    dangerouslySetInnerHTML={{ __html: liveSvg }}
                  />
                </div>
              </div>

              {/* 1. Design Style */}
              <div data-tour="ia-style" className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  1. Style
                </h2>

                <div className="grid grid-cols-2 gap-2.5">
                  {DESIGN_STYLES.map((st) => {
                    const isSelected = selectedStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStyle(st.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-start cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 ring-1 ring-emerald-500'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1 min-h-6">
                          <span className="text-[17px] leading-snug font-bold text-slate-900 dark:text-white">
                            {st.title}
                          </span>
                          {isSelected && (
                            <div className="w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 text-white stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <span className="text-[15px] text-slate-500 dark:text-slate-400 leading-snug [text-wrap:balance]">
                          {st.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Shape Selector (Segmented Pills) */}
              <div data-tour="ia-shape" className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  2. Shape
                </h2>
                {/* narrowest phones / large text: one per row (icon beside the word); otherwise three tabs */}
                <div className="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
                  {SHAPE_OPTIONS.map((sh) => {
                    const isSelected = selectedShape === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setSelectedShape(sh.id)}
                        className={`min-w-0 flex flex-row min-[340px]:flex-col items-center justify-center gap-2 min-[340px]:gap-1 py-2.5 px-1 rounded-xl border text-[clamp(13px,4vw,15px)] leading-tight font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sh.id === 'rectangle' && <RectangleHorizontal className="w-5 h-5 shrink-0" />}
                        {sh.id === 'round' && <Circle className="w-5 h-5 shrink-0" />}
                        {sh.id === 'square' && <Square className="w-5 h-5 shrink-0" />}
                        <span className="max-w-full truncate">{sh.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Layout Preset (Grid Pills) */}
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  3. Layout
                </h2>
                <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
                  {CONTENT_PRESETS.map((pr) => {
                    const isSelected = selectedPreset === pr.id;
                    const Icon = pr.icon;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setSelectedPreset(pr.id)}
                        className={`flex flex-row min-[340px]:flex-col items-center min-[340px]:items-start gap-2 min-[340px]:gap-1.5 py-3 px-3 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-500'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className={`w-5 h-5 shrink-0 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                        {/* keep "+" with the word before it, so it never starts a line on its own */}
                        <span className="leading-snug [text-wrap:balance]">{pr.label.replace(' + ', ' + ')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Stamp Content Details */}
              <div className="p-3 sm:p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-850/80 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    4. Text &amp; ink colour
                  </span>
                  {/* Inline Ink Swatches (wrap onto their own line on narrow screens) */}
                  <div data-tour="ia-ink" className="w-full sm:w-auto flex items-center gap-1">
                    <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">Ink:</span>
                    {/* six colours share the row equally, so they always stay on one line */}
                    <div className="flex-1 sm:flex-none grid grid-cols-6">
                    {INK_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => setSelectedInk(swatch.hex)}
                        title={swatch.name}
                        aria-label={`${swatch.name} ink`}
                        aria-pressed={selectedInk === swatch.hex}
                        // 40px tap area, 28px colour circle inside
                        className="group/ink !min-w-0 !min-h-0 w-full sm:w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                            selectedInk === swatch.hex
                              ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                              : 'opacity-75 group-hover/ink:opacity-100 group-hover/ink:scale-110'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {selectedInk === swatch.hex && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                        </span>
                      </button>
                    ))}
                    </div>
                  </div>
                </div>

                <div data-tour="ia-details" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedPreset !== 'name_designation' && (
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Company / Organization Name"
                        className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  )}

                  {(selectedPreset === 'company_address' || selectedPreset === 'custom' || selectedPreset === 'company_logo') && (
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Address / Location Details"
                        className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  )}

                  {selectedPreset === 'name_designation' && (
                    <>
                      <div>
                        <input
                          type="text"
                          value={personName}
                          onChange={(e) => setPersonName(e.target.value)}
                          placeholder="Person Name (e.g. Dr. Arun Kumar)"
                          className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          placeholder="Designation (e.g. Managing Director)"
                          className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Company / Institution Name"
                          className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </>
                  )}

                  {selectedPreset === 'custom' && (
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone / GSTIN / Reg"
                        className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Live Vector Preview & Catchy Action (5 Cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div data-tour="ia-preview" className="hidden lg:block space-y-3 lg:sticky lg:top-24">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Vector Preview
                  </span>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700">
                    {activeStamp.widthMm} × {activeStamp.heightMm} mm
                  </span>
                </div>

                {/* Vector Stage */}
                <div className="h-64 sm:h-72 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50/70 to-slate-100/40 dark:from-slate-900 dark:to-slate-950 flex items-center justify-center p-4 relative overflow-hidden group shadow-inner">
                  {/* Subtle paper grid pattern */}
                  <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] opacity-40 dark:opacity-15 pointer-events-none" />

                  <div
                    key={changeKey}
                    className={`ia-pop w-full h-full flex items-center justify-center drop-shadow-md transition-transform duration-200 group-hover:scale-105 ${
                      activeStamp.shape === 'RECTANGULAR'
                        ? '[&>svg]:w-auto [&>svg]:h-auto [&>svg]:max-w-[92%] [&>svg]:max-h-[82%]'
                        : '[&>svg]:w-auto [&>svg]:h-auto [&>svg]:max-w-[82%] [&>svg]:max-h-[82%]'
                    } [&>svg]:mx-auto [&>svg]:my-auto z-10`}
                    suppressHydrationWarning // element ids in the preview are random per render — same picture
                    dangerouslySetInnerHTML={{ __html: liveSvg }}
                  />
                </div>
              </div>

              {/* Selection Summary & Catchy CTA */}
              <div className="space-y-3 pt-1">
                {/* your three choices as tags; they wrap onto a new line whole, never mid-tag */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850/70 border border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Your choices
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[styleLabel, shapeLabel, presetLabel].map((label, i) => (
                      <span
                        key={i}
                        className={`whitespace-nowrap capitalize text-[15px] font-semibold px-3 py-1 rounded-full border ${
                          i === 2
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Primary CTA Button */}
                <button data-tour="ia-open-studio"
                  type="button"
                  onClick={handleExploreDesign}
                  className="w-full py-3.5 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 active:scale-[0.98] text-white dark:text-slate-900 text-xs sm:text-sm font-bold flex items-center justify-center shadow-lg hover:shadow-xl transition-all cursor-pointer"
                >
                  <span>Open in Studio Canvas</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Design tool: guests log in first and come straight back here. */
export default function InteractivePageGate() {
  return (
    <RequireLogin label="Opening the Interactive Stamp Studio…">
      <InteractivePage />
    </RequireLogin>
  );
}

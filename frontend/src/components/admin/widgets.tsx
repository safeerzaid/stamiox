'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { generateStampSvg } from '@/lib/svg-generator';
import { assetUrl, uploadAdminImage } from '@/lib/admin-api';
import { useToast } from './AdminProviders';
import { Button, Input, cx } from './ui';

/**
 * A stamp design rendered from its element data. Shown as an <img> (SVG data URL): user-made
 * designs can never run script inside the admin dashboard this way.
 */
export function StampPreview({
  design,
  className,
  size = 120,
}: {
  design: { widthMm: number; heightMm: number; inkColor?: string; elements?: any[]; elementsJson?: any; shape?: string; defaultData?: { inkColor?: string; elements?: any[] } };
  className?: string;
  size?: number;
}) {
  const src = useMemo(() => {
    try {
      const elements = design.elements || (Array.isArray(design.elementsJson) ? design.elementsJson : null) || design.defaultData?.elements || [];
      const svg = generateStampSvg({
        widthMm: design.widthMm || 40,
        heightMm: design.heightMm || 40,
        inkColor: design.inkColor || design.defaultData?.inkColor || '#1e3a8a',
        elements,
        shape: design.shape,
      });
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return '';
    }
  }, [design]);
  const ratio = (design.widthMm || 40) / (design.heightMm || 40);
  return (
    <div className={cx('flex items-center justify-center', className)} style={{ height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" style={{ maxHeight: size, maxWidth: '100%', aspectRatio: String(ratio) }} className="h-full w-auto object-contain" />
      ) : (
        <span className="text-xs text-adm-faint">No preview</span>
      )}
    </div>
  );
}

/** plain-HTML horizontal bars: label · bar · value (single hue) */
export function BarList({ rows, unit, empty = 'No data yet' }: { rows: { label: React.ReactNode; value: number; key: string }[]; unit?: string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-adm-faint py-6 text-center">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="group" title={`${r.value} ${unit || ''}`}>
          <div className="flex items-center justify-between text-[13px] mb-1.5 gap-3">
            <span className="text-adm-ink font-medium truncate">{r.label}</span>
            <span className="text-adm-muted tabular-nums font-semibold">{new Intl.NumberFormat('en').format(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-adm-bg overflow-hidden">
            <div className="h-full rounded-full bg-[#2557d6] group-hover:bg-adm-brand transition-all duration-500" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export type RangeKey = 'today' | '7d' | '30d' | '90d' | 'year' | 'custom';
export interface RangeValue {
  range: RangeKey;
  from?: string;
  to?: string;
}
export const rangeQuery = (r: RangeValue) => `range=${r.range}${r.range === 'custom' && r.from && r.to ? `&from=${r.from}&to=${r.to}` : ''}`;
export const RANGE_LABEL: Record<RangeKey, string> = { today: 'today', '7d': 'last 7 days', '30d': 'last 30 days', '90d': 'last 90 days', year: 'this year', custom: 'selected dates' };

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

const shortDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en', { day: 'numeric', month: 'short' });

/** one compact date button; the choices (and custom dates) open in a small panel below it */
export function DateRangeFilter({ value, onChange }: { value: RangeValue; onChange: (v: RangeValue) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(value.range === 'custom');
  const [from, setFrom] = useState(value.from || new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(value.to || today);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const label =
    value.range === 'custom' && value.from && value.to
      ? `${shortDate(value.from)} – ${shortDate(value.to)}`
      : RANGE_OPTIONS.find((o) => o.value === value.range)?.label || 'Last 30 days';

  const pick = (r: RangeKey) => {
    if (r === 'custom') {
      setCustom(true);
      return;
    }
    setCustom(false);
    setOpen(false);
    onChange({ range: r });
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setCustom(value.range === 'custom');
          setOpen((o) => !o);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cx(
          'h-10 pl-3 pr-2.5 rounded-xl bg-white border text-sm font-semibold text-adm-ink inline-flex items-center gap-2 transition shadow-[0_1px_2px_rgba(15,24,56,.04)]',
          open ? 'border-adm-accent ring-4 ring-[#4c7dff]/10' : 'border-adm-line hover:border-adm-faint'
        )}
      >
        <span className="w-7 h-7 rounded-lg bg-adm-brand-50 text-adm-brand flex items-center justify-center">
          <CalendarDays className="w-4 h-4" />
        </span>
        <span className="whitespace-nowrap">{label}</span>
        <ChevronDown className={cx('w-4 h-4 text-adm-muted transition-transform', open && 'rotate-180 text-adm-brand')} />
      </button>

      {open && (
        <div role="dialog" aria-label="Choose dates" className="adm-pop absolute right-0 top-full mt-2 z-50 w-[260px] bg-white rounded-2xl border border-adm-line shadow-[0_18px_44px_-14px_rgba(13,36,104,.35)] p-1.5">
          {RANGE_OPTIONS.map((o) => {
            const selected = custom ? o.value === 'custom' : value.range === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => pick(o.value)}
                className={cx(
                  'w-full flex items-center gap-2 px-3 h-9 rounded-lg text-[13.5px] text-left transition-colors',
                  selected ? 'bg-adm-brand-50 text-adm-brand font-semibold' : 'text-adm-ink hover:bg-adm-bg'
                )}
              >
                <span className="flex-1">{o.label}</span>
                {selected && <Check className="w-4 h-4" />}
              </button>
            );
          })}
          {custom && (
            <div className="mt-1.5 pt-3 px-2 pb-2 border-t border-adm-line space-y-2.5">
              <label className="block">
                <span className="block text-[11px] font-semibold text-adm-muted mb-1">From</span>
                <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" />
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-adm-muted mb-1">To</span>
                <Input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" />
              </label>
              <Button
                size="sm"
                className="w-full"
                disabled={!from || !to}
                onClick={() => {
                  setOpen(false);
                  onChange({ range: 'custom', from, to });
                }}
              >
                Apply dates
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** upload an image to the backend; shows a preview and a remove button */
export function ImageUpload({ value, onChange, label = 'Upload image', aspect = 'aspect-[16/9]', hint }: { value: string; onChange: (url: string) => void; label?: string; aspect?: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const toast = useToast();
  const pick = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|x-icon|vnd\.microsoft\.icon)$/.test(file.type)) return toast('Choose a PNG, JPG, WEBP, GIF or ICO image', 'error');
    setBusy(true);
    try {
      onChange(await uploadAdminImage(file));
      toast('Image uploaded');
    } catch (e: any) {
      toast(e.message || 'Upload failed', 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {value ? (
        <div className={cx('relative rounded-2xl overflow-hidden border border-adm-line bg-adm-bg group', aspect)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={assetUrl(value)} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-[#0b1433]/0 group-hover:bg-[#0b1433]/45 transition flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
            <Button size="sm" variant="secondary" onClick={() => input.current?.click()} loading={busy}>
              Replace
            </Button>
            <Button size="sm" variant="danger" icon={<Trash2 className="w-3.5 h-3.5" />} onClick={() => onChange('')}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cx(
            'w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 text-center transition',
            aspect,
            drag ? 'border-adm-accent bg-adm-brand-50' : 'border-adm-line bg-[#fafbfe] hover:border-adm-accent hover:bg-adm-brand-50/50'
          )}
        >
          {busy ? <Loader2 className="w-6 h-6 text-adm-brand animate-spin" /> : <ImagePlus className="w-6 h-6 text-adm-brand" />}
          <span className="text-sm font-semibold text-adm-ink">{label}</span>
          <span className="text-xs text-adm-faint px-4">{hint || 'Drag & drop or click · PNG, JPG, WEBP · max 5 MB'}</span>
        </button>
      )}
    </div>
  );
}

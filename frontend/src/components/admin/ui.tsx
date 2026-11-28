'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ChevronDown, Check, Loader2, Search, X, TrendingUp, TrendingDown, Minus, AlertTriangle, Inbox } from 'lucide-react';
import { assetUrl } from '@/lib/admin-api';
import { useSwipeScroll } from '@/hooks/useSwipeScroll';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ── buttons ── */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-adm-brand text-white hover:bg-adm-brand-600 shadow-sm shadow-blue-900/10',
  secondary: 'bg-white text-adm-ink border border-adm-line hover:border-adm-faint hover:bg-adm-bg',
  ghost: 'text-adm-muted hover:text-adm-ink hover:bg-adm-bg',
  danger: 'bg-adm-danger text-white hover:brightness-95',
  soft: 'bg-adm-brand-50 text-adm-brand hover:bg-[#dde7ff]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; loading?: boolean; icon?: React.ReactNode }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-100 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
        BTN[variant],
        className
      )}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ label, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex items-center justify-center w-9 h-9 rounded-xl text-adm-muted hover:text-adm-ink hover:bg-adm-bg transition-colors disabled:opacity-40 disabled:pointer-events-none',
        className
      )}
    >
      {children}
    </button>
  );
}

/* ── layout bits ── */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-adm-ink">{title}</h1>
        {subtitle && <p className="text-sm text-adm-muted mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className, children, title, action, padded = true }: { className?: string; children: React.ReactNode; title?: React.ReactNode; action?: React.ReactNode; padded?: boolean }) {
  return (
    <section className={cx('adm-card', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          {title && <h2 className="text-[15px] font-bold text-adm-ink">{title}</h2>}
          {action}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export type Tone = 'pink' | 'blue' | 'lilac' | 'mint' | 'peach' | 'navy';
const TONES: Record<Tone, { bg: string; ink: string }> = {
  pink: { bg: 'bg-adm-pink', ink: 'text-adm-pink-ink' },
  blue: { bg: 'bg-adm-blue', ink: 'text-adm-blue-ink' },
  lilac: { bg: 'bg-adm-lilac', ink: 'text-adm-lilac-ink' },
  mint: { bg: 'bg-adm-mint', ink: 'text-adm-mint-ink' },
  peach: { bg: 'bg-adm-peach', ink: 'text-adm-peach-ink' },
  navy: { bg: 'bg-adm-navy', ink: 'text-white' },
};

export function Growth({ value, label }: { value: number | null | undefined; label?: string }) {
  if (value === undefined) return null;
  if (value === null) return <span className="text-[11px] font-semibold text-adm-faint">{label ? `new ${label}` : 'no earlier data'}</span>;
  const up = value > 0;
  const flat = value === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded-md',
        flat ? 'text-adm-muted bg-adm-bg' : up ? 'text-adm-success bg-adm-mint' : 'text-adm-danger bg-adm-danger-50'
      )}
    >
      <Icon className="w-3 h-3" />
      {flat ? '0%' : `${up ? '+' : ''}${value}%`}
      {label && <span className="font-medium opacity-80">{label}</span>}
    </span>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'blue',
  growth,
  growthLabel,
  hint,
  href,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: Tone;
  growth?: number | null;
  growthLabel?: string;
  hint?: React.ReactNode;
  href?: string;
  loading?: boolean;
}) {
  const t = TONES[tone];
  const body = (
    <div className={cx('adm-card adm-lift p-5 h-full flex flex-col gap-4 relative overflow-hidden', tone === 'navy' && 'bg-adm-navy border-adm-navy')}>
      <div className="flex items-start justify-between gap-3">
        <span className={cx('text-[13px] font-semibold leading-snug', tone === 'navy' ? 'text-adm-nav-text' : 'text-adm-muted')}>{label}</span>
        <span className={cx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', tone === 'navy' ? 'bg-white/10 text-white' : cx(t.bg, t.ink))}>{icon}</span>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <div className={cx('text-[28px] leading-none font-bold tracking-tight tabular-nums', tone === 'navy' ? 'text-white' : 'text-adm-ink')}>{value}</div>
      )}
      <div className="flex items-center gap-2 flex-wrap min-h-[20px]">
        {!loading && <Growth value={growth} label={growthLabel} />}
        {hint && <span className={cx('text-[11px]', tone === 'navy' ? 'text-adm-nav-text' : 'text-adm-faint')}>{hint}</span>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full rounded-[16px]">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ── badges / avatar ── */
export function Badge({ tone = 'gray', children, className }: { tone?: 'gray' | 'green' | 'red' | 'amber' | 'blue' | 'violet' | 'pink'; children: React.ReactNode; className?: string }) {
  const map = {
    gray: 'bg-[#eef0f6] text-adm-muted',
    green: 'bg-adm-mint text-adm-mint-ink',
    red: 'bg-adm-danger-50 text-adm-danger',
    amber: 'bg-adm-peach text-adm-peach-ink',
    blue: 'bg-adm-blue text-adm-blue-ink',
    violet: 'bg-adm-lilac text-adm-lilac-ink',
    pink: 'bg-adm-pink text-adm-pink-ink',
  };
  return <span className={cx('inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap', map[tone], className)}>{children}</span>;
}

export const StatusBadge = ({ status }: { status: string }) => {
  const s = status.toUpperCase();
  const tone =
    s === 'ACTIVE' || s === 'PUBLISHED' || s === 'LIVE' ? 'green' : s === 'BLOCKED' ? 'red' : s === 'INACTIVE' || s === 'DRAFT' || s === 'HIDDEN' ? 'gray' : s === 'SCHEDULED' || s === 'TRIALING' ? 'amber' : 'blue';
  return <Badge tone={tone as any}>{s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ')}</Badge>;
};

const AVATAR_COLORS = ['#1a47b0', '#d63a72', '#6d4fd8', '#0f8f5f', '#c86a12', '#2557d6', '#0b1433'];
export function Avatar({ name, src, size = 36 }: { name: string; src?: string; size?: number }) {
  const initials = name
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
  const color = AVATAR_COLORS[Array.from(name).reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={assetUrl(src)} alt="" width={size} height={size} className="rounded-full object-cover flex-shrink-0" style={{ width: size, height: size }} />;
  }
  return (
    <span className="rounded-full flex items-center justify-center text-white font-bold flex-shrink-0" style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}>
      {initials}
    </span>
  );
}

/* ── form controls ── */
export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="block text-[13px] font-semibold text-adm-ink mb-1.5">{label}</span>
      {children}
      {error ? <span className="block text-xs text-adm-danger mt-1.5">{error}</span> : hint ? <span className="block text-xs text-adm-faint mt-1.5">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white border border-adm-line text-sm text-adm-ink placeholder:text-adm-faint outline-none focus:border-adm-accent focus:ring-4 focus:ring-[#4c7dff]/10 transition';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cx(inputCls, className)} />;
});

export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cx(inputCls, 'h-auto py-2.5 min-h-[88px] resize-y leading-relaxed', className)} />;
}

/**
 * Dropdown in the dashboard style. Used like a native <select> — `value`, `onChange(e)` with
 * `e.target.value`, and <option> children — but the list is a styled popover (opened in a portal
 * so tables and cards never clip it). Keyboard: ↑ ↓ Home End, Enter/Space, Esc, type to jump.
 */
export function Select({
  className,
  children,
  value,
  onChange,
  disabled,
  ...rest
}: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { onChange?: (e: { target: { value: string } }) => void }) {
  const options = React.Children.toArray(children)
    .filter((c): c is React.ReactElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }> => React.isValidElement(c))
    .map((c) => ({ value: String(c.props.value ?? ''), label: c.props.children, disabled: !!c.props.disabled }));
  const current = options.find((o) => o.value === String(value ?? '')) || options[0];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const id = React.useId();

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    // always opens downwards; with little room below, the list gets shorter and scrolls
    const room = window.innerHeight - r.bottom - 14;
    setPos({ left: r.left, top: r.bottom + 6, width: Math.max(r.width, 180), maxHeight: Math.max(150, Math.min(320, room)) });
  };
  const openList = () => {
    if (disabled) return;
    place();
    setActive(Math.max(0, options.findIndex((o) => o.value === current?.value)));
    setOpen(true);
  };
  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    setOpen(false);
    btn.current?.focus();
    if (o.value !== String(value ?? '')) onChange?.({ target: { value: o.value } });
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!btn.current?.contains(e.target as Node) && !list.current?.contains(e.target as Node)) setOpen(false);
    };
    const onMove = () => place();
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const step = (d: number) => {
      let i = active;
      for (let n = 0; n < options.length; n++) {
        i = (i + d + options.length) % options.length;
        if (!options[i].disabled) break;
      }
      setActive(i);
    };
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
    } else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = options.findIndex((o) => String(typeof o.label === 'string' ? o.label : o.value).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        id={rest.id}
        disabled={disabled}
        aria-label={rest['aria-label']}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
        className={cx(
          inputCls,
          'relative flex items-center gap-2 text-left cursor-pointer pr-9 disabled:opacity-50 disabled:cursor-not-allowed',
          open && 'border-adm-accent ring-4 ring-[#4c7dff]/10',
          className
        )}
      >
        <span className="truncate flex-1">{current?.label}</span>
        <ChevronDown className={cx('absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-adm-muted transition-transform duration-150', open && 'rotate-180 text-adm-brand')} />
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={id}
            role="listbox"
            className="adm-pop fixed z-[260] overflow-y-auto adm-scroll rounded-xl border border-[#e8eaf3] bg-white p-1.5 shadow-[0_18px_44px_-14px_rgba(13,36,104,.35)] font-sans"
            style={{ left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight }}
          >
            {options.map((o, i) => {
              const selected = o.value === current?.value;
              return (
                <li
                  key={o.value + i}
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(i)}
                  className={cx(
                    'flex items-center gap-2 px-3 h-9 rounded-lg text-[13.5px] cursor-pointer select-none',
                    o.disabled ? 'opacity-40 cursor-not-allowed' : i === active ? 'bg-[#eaf0ff] text-[#1a47b0]' : 'text-[#0f1838]',
                    selected && 'font-semibold'
                  )}
                >
                  <span className="flex-1 truncate">{o.label}</span>
                  {selected && <Check className="w-4 h-4 text-[#1a47b0] flex-shrink-0" />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-adm-brand' : 'bg-[#d6dae7]')}
    >
      <span className={cx('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}

/** search box that reports its value after the user pauses typing */
export function SearchInput({ value, onChange, placeholder, delay = 300, className }: { value: string; onChange: (v: string) => void; placeholder?: string; delay?: number; className?: string }) {
  const [local, setLocal] = useState(value);
  const first = useRef(true);
  useEffect(() => setLocal(value), [value]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => local !== value && onChange(local), delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);
  return (
    <div className={cx('relative', className)}>
      <Search className="w-4 h-4 text-adm-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className={cx(inputCls, 'pl-10 pr-9')} aria-label={placeholder} />
      {local && (
        <button type="button" onClick={() => { setLocal(''); onChange(''); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-adm-faint hover:text-adm-ink" aria-label="Clear search">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/** segmented filter (pills) */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  const swipe = useSwipeScroll<HTMLDivElement>();
  return (
    <div ref={swipe.ref} {...swipe.handlers} className="inline-flex p-1 rounded-xl bg-white border border-adm-line overflow-x-auto max-w-full adm-noscrollbar adm-swipe">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors',
            value === o.value ? 'bg-adm-navy text-white shadow-sm' : 'text-adm-muted hover:text-adm-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  const swipe = useSwipeScroll<HTMLDivElement>();
  return (
    <div ref={swipe.ref} {...swipe.handlers} className="flex gap-1 border-b border-adm-line overflow-x-auto adm-noscrollbar adm-swipe">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cx(
            'relative px-4 h-11 text-sm font-semibold whitespace-nowrap transition-colors',
            value === t.value ? 'text-adm-brand' : 'text-adm-muted hover:text-adm-ink'
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-[11px] px-1.5 py-0.5 rounded-md bg-adm-bg text-adm-muted">{t.count}</span>}
          {value === t.value && <span className="absolute left-3 right-3 -bottom-px h-[3px] rounded-t bg-adm-brand" />}
        </button>
      ))}
    </div>
  );
}

/* ── tables ── */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  const swipe = useSwipeScroll<HTMLDivElement>({ wheel: false });
  return (
    <div ref={swipe.ref} {...swipe.handlers} className={cx('overflow-x-auto adm-noscrollbar adm-swipe', className)}>
      <table className="w-full text-sm border-separate border-spacing-0">{children}</table>
    </div>
  );
}
export function Th({ children, className, sortKey, sort, onSort }: { children?: React.ReactNode; className?: string; sortKey?: string; sort?: { key: string; order: 'asc' | 'desc' }; onSort?: (k: string) => void }) {
  const active = sortKey && sort?.key === sortKey;
  return (
    <th className={cx('text-left text-[11px] font-bold uppercase tracking-wider text-adm-faint px-4 py-3 border-b border-adm-line bg-[#fafbfe] whitespace-nowrap first:rounded-tl-xl last:rounded-tr-xl', className)}>
      {sortKey && onSort ? (
        <button type="button" onClick={() => onSort(sortKey)} className={cx('inline-flex items-center gap-1 uppercase tracking-wider hover:text-adm-ink', active && 'text-adm-ink')}>
          {children}
          <span className="text-[9px]">{active ? (sort!.order === 'asc' ? '▲' : '▼') : '↕'}</span>
        </button>
      ) : (
        children
      )}
    </th>
  );
}
export function Td({ children, className, ...rest }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td {...rest} className={cx('px-4 py-3 border-b border-adm-line align-middle text-adm-ink', className)}>
      {children}
    </td>
  );
}

export function Pagination({ page, pages, total, pageSize, onPage }: { page: number; pages: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nums: (number | '…')[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-1 pt-4">
      <span className="text-xs text-adm-muted">
        Showing <b className="text-adm-ink">{from}–{to}</b> of <b className="text-adm-ink">{total}</b>
      </span>
      <div className="flex items-center gap-1">
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="w-4 h-4" />
        </IconButton>
        {nums.map((n, i) =>
          n === '…' ? (
            <span key={`e${i}`} className="px-1 text-adm-faint text-xs">…</span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPage(n)}
              aria-current={n === page ? 'page' : undefined}
              className={cx('min-w-[36px] h-9 px-2 rounded-xl text-xs font-bold transition-colors', n === page ? 'bg-adm-navy text-white' : 'text-adm-muted hover:bg-white hover:text-adm-ink')}
            >
              {n}
            </button>
          )
        )}
        <IconButton label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="w-4 h-4" />
        </IconButton>
      </div>
    </div>
  );
}

/* ── states ── */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('adm-skeleton', className)} />;
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 items-center">
          <Skeleton className="w-9 h-9 rounded-full" />
          {Array.from({ length: cols - 1 }).map((__, j) => (
            <Skeleton key={j} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-14 h-14 rounded-2xl bg-adm-brand-50 text-adm-brand flex items-center justify-center mb-4">{icon || <Inbox className="w-6 h-6" />}</div>
      <h3 className="text-base font-bold text-adm-ink">{title}</h3>
      {text && <p className="text-sm text-adm-muted mt-1 max-w-md">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl bg-adm-danger-50 text-adm-danger flex items-center justify-center mb-3">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-sm text-adm-ink font-semibold">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/* ── modal & confirm ── */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="adm-root !min-h-0 !bg-transparent fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#0b1433]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('adm-pop relative w-full bg-white rounded-t-3xl sm:rounded-3xl shadow-[var(--adm-shadow-lg)] max-h-[92vh] flex flex-col', width)}>
        <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-3">
          <h3 className="text-lg font-bold text-adm-ink">{title}</h3>
          <IconButton label="Close" onClick={onClose}>
            <X className="w-4 h-4" />
          </IconButton>
        </div>
        <div className="px-6 pb-5 overflow-y-auto adm-scroll">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-adm-line flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger,
  loading,
  requireText,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  /** user must type this to enable the button (for destructive actions) */
  requireText?: string;
}) {
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (open) setTyped('');
  }, [open]);
  const blocked = !!requireText && typed.trim() !== requireText;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} disabled={blocked}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-4">
        {danger && (
          <div className="w-11 h-11 rounded-2xl bg-adm-danger-50 text-adm-danger flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <div className="text-sm text-adm-muted leading-relaxed space-y-3">
          <div>{message}</div>
          {requireText && (
            <Field label={`Type “${requireText}” to confirm`}>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            </Field>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** right-side panel for details */
export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="adm-root !min-h-0 !bg-transparent fixed inset-0 z-[190]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#0b1433]/35" onClick={onClose} />
      <aside className="absolute right-0 top-0 bottom-0 w-full max-w-xl bg-white shadow-[var(--adm-shadow-lg)] flex flex-col" style={{ animation: 'adm-fade-up .22s ease both' }}>
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-adm-line">
          <h3 className="text-lg font-bold text-adm-ink truncate">{title}</h3>
          <IconButton label="Close" onClick={onClose}>
            <X className="w-4 h-4" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto adm-scroll p-6">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-adm-line flex flex-wrap justify-end gap-2">{footer}</div>}
      </aside>
    </div>,
    document.body
  );
}

/* ── formatting ── */
export const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '—' : new Intl.NumberFormat('en').format(n));
export const fmtDate = (d?: string | Date | null, withTime = false) =>
  !d
    ? '—'
    : new Date(d).toLocaleString('en', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
export function timeAgo(d?: string | Date | null) {
  if (!d) return 'Never';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 0) return 'in the future';
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}
export const titleCase = (s: string) => s.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

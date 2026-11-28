'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { TourStep } from '../../lib/tours.config';
import { findStepTarget, firstShown } from './tour-dom';

/** The element to point at. On phones a target taller than half the screen (e.g. an open panel)
 *  can't be shown next to a sheet, so the step's fallback (the button that opens it) is used. */
const pickTarget = (step: TourStep): HTMLElement | null => {
  const el = step.target ? findStepTarget(step) : null;
  if (el && window.innerWidth < 768 && step.fallbackTarget && el.getBoundingClientRect().height > window.innerHeight * 0.5) {
    return firstShown(step.fallbackTarget) || el;
  }
  return el;
};

/**
 * The guide card. Dims the page, draws a ring around the step's target and shows a card next to it
 * (a sheet at the top or bottom of the screen on phones, never over the target).
 * Keyboard: → Next, ← Back, Esc Close, Tab stays inside the card. While open, the page underneath
 * can't be clicked or typed into, so nothing in the user's design changes.
 */

const GAP = 14; // space between target and card
const EDGE = 12; // space to the screen edge
const PAD = 6; // ring padding around the target

type Box = { top: number; left: number; width: number; height: number };

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const PageTour: React.FC<{ steps: TourStep[]; onEnd: () => void }> = ({ steps, onEnd }) => {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const total = steps.length;
  const titleId = useId();
  const bodyId = useId();

  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<Element | null>(null);

  const [target, setTarget] = useState<Box | null>(null);
  const [cardPos, setCardPos] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const [mobile, setMobile] = useState(false);
  const [sheetAtTop, setSheetAtTop] = useState(false);

  /* ---- where is the target ---- */
  const measure = useCallback(() => {
    setMobile(window.innerWidth < 768);
    const el = pickTarget(step);
    if (!el) {
      setTarget(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTarget({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step]);

  // bring the target into view when the step changes, then measure
  useEffect(() => {
    const el = pickTarget(step);
    if (el) {
      const r = el.getBoundingClientRect();
      const isMobile = window.innerWidth < 768;
      const fullyVisible = r.top >= 80 && r.bottom <= window.innerHeight - (isMobile ? 300 : 20);
      if (!fullyVisible) {
        if (isMobile) {
          // phones: put the target near the top (below the sticky header) so the sheet can go underneath
          window.scrollBy({ top: r.top - 92, behavior: reducedMotion() ? 'auto' : 'smooth' });
        } else {
          el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
        }
      }
    }
    measure();
    const t1 = window.setTimeout(measure, 120);
    const t2 = window.setTimeout(measure, 450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [step, measure]);

  // keep following the target on scroll / resize
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', on);
    window.addEventListener('scroll', on, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
      window.removeEventListener('scroll', on, true);
    };
  }, [measure]);

  /* ---- where does the card go ---- */
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (mobile) {
      // sheet: at the bottom, unless the target sits in the lower part of the screen
      setSheetAtTop(!!target && target.top + target.height / 2 > vh * 0.5);
      setCardPos({});
      return;
    }

    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
    if (!target) {
      setCardPos({ top: Math.max(EDGE, (vh - h) / 2), left: Math.max(EDGE, (vw - w) / 2) });
      return;
    }
    const t = target;
    const cx = t.left + t.width / 2;
    const cy = t.top + t.height / 2;
    const options = {
      bottom: { ok: t.top + t.height + GAP + h <= vh - EDGE, top: t.top + t.height + GAP, left: clamp(cx - w / 2, EDGE, vw - w - EDGE) },
      top: { ok: t.top - GAP - h >= EDGE, top: t.top - GAP - h, left: clamp(cx - w / 2, EDGE, vw - w - EDGE) },
      right: { ok: t.left + t.width + GAP + w <= vw - EDGE, top: clamp(cy - h / 2, EDGE, vh - h - EDGE), left: t.left + t.width + GAP },
      left: { ok: t.left - GAP - w >= EDGE, top: clamp(cy - h / 2, EDGE, vh - h - EDGE), left: t.left - GAP - w },
    } as const;
    type Side = keyof typeof options;
    const preferred = step.placement && step.placement !== 'auto' ? (step.placement as Side) : 'bottom';
    const order: Side[] = [preferred, ...(['bottom', 'top', 'right', 'left'] as Side[]).filter((s) => s !== preferred)];
    const side = order.find((s) => options[s].ok);
    if (side) {
      setCardPos({ top: options[side].top, left: options[side].left });
    } else {
      // no side has room (very large target): use the bigger gap above or below, kept on screen
      const below = vh - (t.top + t.height);
      const top = below >= t.top ? clamp(vh - h - EDGE, EDGE, vh - h - EDGE) : EDGE;
      setCardPos({ top, left: clamp(cx - w / 2, EDGE, vw - w - EDGE) });
    }
  }, [target, mobile, step, index]);

  /* ---- navigation ---- */
  const next = useCallback(() => (index < total - 1 ? setIndex(index + 1) : onEnd()), [index, total, onEnd]);
  const back = useCallback(() => index > 0 && setIndex(index - 1), [index]);

  /* ---- focus: into the card, back to where it was on close ---- */
  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    return () => {
      const el = returnFocusRef.current as HTMLElement | null;
      if (el && typeof el.focus === 'function' && document.contains(el)) el.focus();
    };
  }, []);
  // Next gets the focus on every step — once the card is placed (a hidden card can't take focus)
  const placed = mobile || cardPos.visibility !== 'hidden';
  useEffect(() => {
    if (placed) nextRef.current?.focus({ preventScroll: true });
  }, [index, placed]);
  // keep focus in the card: if the page moves it elsewhere while the guide is open, bring it back
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) nextRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => document.removeEventListener('focusin', onFocusIn, true);
  }, []);

  /* ---- keyboard (capture: the page's own shortcuts never see these keys) ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inCard = !!cardRef.current && cardRef.current.contains(e.target as Node);
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        back();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onEnd();
      } else if (e.key === 'Tab') {
        const items = Array.from(cardRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') || []);
        if (!items.length) return;
        e.preventDefault();
        e.stopPropagation();
        const at = items.indexOf(document.activeElement as HTMLElement);
        const to = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
        items[to].focus();
      } else {
        // Enter / Space still press the focused card button; nothing reaches the page underneath
        e.stopPropagation();
        if (!inCard) e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [next, back, onEnd]);

  const isLast = index === total - 1;
  const BTN = 'min-h-[48px] px-5 rounded-xl text-[17px] font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#1a47b0] dark:focus-visible:outline-[#93b4ff]';

  return (
    <div data-page-tour className="fixed inset-0 z-[1000]">
      {/* catches every click on the page while the guide is open */}
      <div className="absolute inset-0" aria-hidden onMouseDown={(e) => e.preventDefault()} />

      {/* dim + ring around the target (or plain dim for a centred step) */}
      {target ? (
        <div
          aria-hidden
          className="pagetour-ring absolute rounded-xl pointer-events-none"
          style={{
            top: target.top,
            left: target.left,
            width: target.width,
            height: target.height,
            boxShadow: '0 0 0 3px #ffd166, 0 0 0 7px rgba(255, 209, 102, 0.35), 0 0 0 9999px rgba(15, 23, 42, 0.62)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-slate-900/60 pointer-events-none" />
      )}

      {/* the card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className={`pagetour-card absolute bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl ${
          mobile
            ? `left-0 right-0 max-h-[60vh] overflow-y-auto px-5 pt-5 pb-6 ${sheetAtTop ? 'top-0 rounded-b-3xl' : 'bottom-0 rounded-t-3xl'}`
            : 'w-[min(420px,calc(100vw-24px))] rounded-3xl p-6'
        }`}
        style={mobile ? undefined : cardPos}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[16px] font-semibold text-[#1a47b0] dark:text-[#93b4ff]">
            Step {index + 1} of {total}
          </p>
          <button
            type="button"
            onClick={onEnd}
            aria-label="Close guide"
            className={`-mt-2 -mr-2 w-12 h-12 shrink-0 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ${BTN} !px-0`}
          >
            <X className="w-6 h-6" aria-hidden />
          </button>
        </div>

        <h2 id={titleId} className="mt-1 text-[22px] sm:text-[24px] font-bold leading-snug text-slate-900 dark:text-white">
          {step.title}
        </h2>
        <p id={bodyId} className="mt-2 text-[18px] leading-relaxed text-slate-700 dark:text-slate-300">
          {step.body}
        </p>

        {/* progress dots */}
        <div className="mt-4 flex items-center gap-2" aria-hidden>
          {steps.map((_, i) => (
            <span
              key={i}
              className={`h-2.5 rounded-full transition-all ${i === index ? 'w-7 bg-[#1a47b0] dark:bg-[#93b4ff]' : 'w-2.5 bg-slate-300 dark:bg-slate-600'}`}
            />
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onEnd} className={`${BTN} !px-2 text-slate-700 dark:text-slate-300 underline underline-offset-4 hover:text-slate-900 dark:hover:text-white`}>
            Skip Guide
          </button>
          <div className="flex items-center gap-2.5 ml-auto">
            {index > 0 && (
              <button type="button" onClick={back} className={`${BTN} border-2 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800`}>
                Back
              </button>
            )}
            <button ref={nextRef} type="button" onClick={next} className={`${BTN} min-w-[110px] bg-[#1a47b0] hover:bg-[#153a91] text-white`}>
              {isLast ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

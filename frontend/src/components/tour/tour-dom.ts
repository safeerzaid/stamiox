import { TOURS, type TourPageKey, type TourStep } from '../../lib/tours.config';

/** Small DOM helpers for the page guides (shared by TourProvider and PageTour). */

export const isShown = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
    const s = getComputedStyle(a);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
  }
  return true;
};

export const firstShown = (selector?: string): HTMLElement | null => {
  if (!selector) return null;
  try {
    for (const el of Array.from(document.querySelectorAll(selector))) if (isShown(el)) return el as HTMLElement;
  } catch {
    /* bad selector in the config */
  }
  return null;
};

/** The element a step points at right now (its target, else its fallback), or null. */
export const findStepTarget = (step: TourStep): HTMLElement | null => firstShown(step.target) || firstShown(step.fallbackTarget);

/** Steps that can be shown now: centred steps, plus steps whose target is on screen. */
export const availableSteps = (page: TourPageKey) => TOURS[page].steps.filter((s) => !s.target || !!findStepTarget(s));

/** Another popup (dialog, modal, full-screen overlay) is open — the guide never goes over one. */
export const otherPopupOpen = () =>
  Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"], .fixed.inset-0')).some((el) => {
    if (el.closest('[data-page-tour]')) return false;
    if (!isShown(el)) return false;
    if (el.getAttribute('role') === 'dialog' || el.getAttribute('aria-modal') === 'true') return true;
    // a full-screen fixed layer that takes clicks = a modal backdrop
    return getComputedStyle(el).pointerEvents !== 'none';
  });


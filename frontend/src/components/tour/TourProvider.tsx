'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { TOURS, tourKeyForPath, tourSeenKey, type TourPageKey, type TourStep } from '../../lib/tours.config';
import { PageTour } from './PageTour';
import { availableSteps, findStepTarget, otherPopupOpen } from './tour-dom';

/**
 * Page guides: starts a page's guide on the first visit to that page and lets the Help button
 * replay it. Each page is tracked on its own:  localStorage  tour_seen:<user or guest>:<page>:<version>.
 * (The user record has no place for settings, so "seen" is kept in this browser.)
 */

type TourContextValue = {
  /** the guide for the page you are on, or null */
  pageKey: TourPageKey | null;
  hasTour: boolean;
  isOpen: boolean;
  /** replay the current page's guide from step 1 (shows a note when the page has none) */
  replay: () => void;
};

const TourContext = createContext<TourContextValue>({ pageKey: null, hasTour: false, isOpen: false, replay: () => {} });
export const useTour = () => useContext(TourContext);

const readSeen = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const writeSeen = (key: string) => {
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* storage unavailable: the guide may show again next time */
  }
};

/* ---------- provider ---------- */

export const TourProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const pageKey = tourKeyForPath(pathname);
  const userId = user?.id || null;

  const [tour, setTour] = useState<{ page: TourPageKey; steps: TourStep[] } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const start = useCallback((page: TourPageKey) => {
    const steps = availableSteps(page);
    if (steps.length) setTour({ page, steps });
  }, []);

  // finished, skipped or closed → this page's guide counts as seen (only this page)
  const end = useCallback(() => {
    setTour((t) => {
      if (t) writeSeen(tourSeenKey(userId, t.page));
      return null;
    });
  }, [userId]);

  // leaving the page closes its guide (without marking it seen)
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) setTour(null);
    lastPath.current = pathname;
  }, [pathname]);

  // first visit to a page: start its guide once the page, its data and its targets are there
  useEffect(() => {
    if (!pageKey || isLoading) return;
    if (readSeen(tourSeenKey(userId, pageKey))) return;
    let cancelled = false;
    let tries = 0;
    let timer: number;
    const tick = () => {
      if (cancelled) return;
      tries += 1;
      const ready =
        document.readyState === 'complete' &&
        !otherPopupOpen() &&
        TOURS[pageKey].steps.some((s) => s.target && findStepTarget(s));
      if (ready) {
        start(pageKey);
        return;
      }
      if (tries < 100) timer = window.setTimeout(tick, 600); // keep waiting up to about a minute
    };
    timer = window.setTimeout(tick, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pageKey, isLoading, userId, start]);

  const replay = useCallback(() => {
    if (!pageKey) {
      setNotice('No guide for this page yet');
      return;
    }
    if (otherPopupOpen()) {
      setNotice('Please close the open window first, then press Help again.');
      return;
    }
    start(pageKey);
  }, [pageKey, start]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  return (
    <TourContext.Provider value={{ pageKey, hasTour: !!pageKey, isOpen: !!tour, replay }}>
      {children}
      {tour && <PageTour key={tour.page} steps={tour.steps} onEnd={end} />}
      {notice && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[1100] max-w-[calc(100vw-32px)] px-5 py-3.5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[18px] font-semibold shadow-xl text-center"
        >
          {notice}
        </div>
      )}
    </TourContext.Provider>
  );
};

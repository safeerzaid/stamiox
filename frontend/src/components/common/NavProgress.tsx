'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * A thin brand-blue bar at the top of the window that starts the moment an internal link is
 * clicked and finishes when the new page is shown — instant feedback while the page loads.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // start on internal link clicks
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page / hash link
      clear();
      setState('loading');
      // safety net: never leave the bar running
      timers.current.push(window.setTimeout(() => setState('idle'), 12000));
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // finish when the route changes
  useEffect(() => {
    setState((s) => {
      if (s !== 'loading') return s;
      clear();
      timers.current.push(window.setTimeout(() => setState('idle'), 260));
      return 'done';
    });
  }, [pathname]);

  if (state === 'idle') return null;
  return (
    <div aria-hidden className="fixed top-0 left-0 right-0 z-[400] h-[3px] pointer-events-none">
      <div
        className="h-full bg-[linear-gradient(90deg,#4c7dff,#1a47b0)] shadow-[0_0_10px_rgba(76,125,255,.7)]"
        style={
          state === 'loading'
            ? { width: '82%', transition: 'width 6s cubic-bezier(0.1, 0.7, 0.2, 1)' }
            : { width: '100%', opacity: 0, transition: 'width 0.15s ease, opacity 0.25s ease 0.1s' }
        }
        // the first frame starts at 0 so the width transition plays
        ref={(el) => {
          if (el && state === 'loading' && !el.dataset.started) {
            el.style.width = '0%';
            el.dataset.started = '1';
            requestAnimationFrame(() => requestAnimationFrame(() => (el.style.width = '82%')));
          }
        }}
      />
    </div>
  );
}

/**
 * Development only: ask the dev server to compile pages in the background so the first click
 * doesn't wait for it. (A production build prefetches pages on its own.)
 */
export function warmRoutes(paths: string[]) {
  if (process.env.NODE_ENV !== 'development' || typeof window === 'undefined') return;
  const key = 'stamiox_warmed';
  const done = new Set<string>(((window as any)[key] as string[]) || []);
  const todo = paths.filter((p) => !done.has(p));
  if (!todo.length) return;
  (window as any)[key] = [...Array.from(done), ...todo];
  const idle = (cb: () => void) => ((window as any).requestIdleCallback ? (window as any).requestIdleCallback(cb, { timeout: 3000 }) : window.setTimeout(cb, 800));
  idle(async () => {
    for (const p of todo) {
      try {
        await fetch(p, { credentials: 'same-origin' });
      } catch {
        /* ignore */
      }
    }
  });
}

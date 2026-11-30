'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AdminProviders, useAdmin } from './AdminProviders';
import { AdminShell } from './AdminShell';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

function Gate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { admin, loading } = useAdmin();
  if (pathname === '/admin/login') return <>{children}</>;
  if (loading || !admin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stamiox-logo.png" alt="StampDraw" className="h-9 w-auto opacity-90" />
          <div className="w-7 h-7 border-[3px] border-adm-brand border-t-transparent rounded-full animate-spin" aria-label="Loading" />
        </div>
      </div>
    );
  }
  return <AdminShell>{children}</AdminShell>;
}

/**
 * The dashboard is light-only. The site's dark mode (html.dark) forces heading colours globally,
 * so it is switched off while the dashboard is open and restored when the visitor leaves.
 */
function useLightOnly() {
  React.useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    const strip = () => {
      if (root.classList.contains('dark')) {
        wasDark = true;
        root.classList.remove('dark');
      }
    };
    strip();
    const obs = new MutationObserver(strip);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => {
      obs.disconnect();
      if (wasDark) root.classList.add('dark');
    };
  }, []);
}

/**
 * Smooth (eased) mouse-wheel scrolling inside the dashboard's scroll panel — the same feel as the
 * website. Touch screens keep native scrolling; skipped for reduced-motion users. A new page
 * starts at the top.
 */
function useSmoothPanel(wrapper: React.RefObject<HTMLDivElement>, content: React.RefObject<HTMLDivElement>) {
  const pathname = usePathname();
  const lenisRef = React.useRef<Lenis | null>(null);

  React.useEffect(() => {
    const w = wrapper.current;
    const c = content.current;
    if (!w || !c || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      wrapper: w,
      content: c,
      duration: 0.8,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      // dropdowns, modals, tables and lists keep scrolling themselves
      allowNestedScroll: true,
    });
    lenisRef.current = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // pause while a modal locks the page
    const syncLock = () => (document.body.style.overflow === 'hidden' ? lenis.stop() : lenis.start());
    const obs = new MutationObserver(syncLock);
    obs.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [wrapper, content]);

  // each page opens at the top
  React.useEffect(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true });
    else if (wrapper.current) wrapper.current.scrollTop = 0;
  }, [pathname, wrapper]);
}

export function AdminRoot({ children }: { children: React.ReactNode }) {
  useLightOnly();
  const wrapper = React.useRef<HTMLDivElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  useSmoothPanel(wrapper, content);
  // fixed full-screen layer so nothing from the public site layout shows around the dashboard
  return (
    <div ref={wrapper} className="adm-root fixed inset-0 z-[60] overflow-y-auto adm-scroll" id="admin-scroll-root">
      <div ref={content}>
        <AdminProviders>
          <Gate>{children}</Gate>
        </AdminProviders>
      </div>
    </div>
  );
}

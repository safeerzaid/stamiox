'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Page scrolling uses the browser's own (native) scrolling.
 *
 * This used to add Lenis "smooth" wheel scrolling (eased, script-driven). Measured on the home,
 * templates and blogs pages it caused visible stutter (frames of 140–235 ms while scrolling) and a
 * floaty, delayed feel; native scrolling had no long frames. The GSAP ScrollTrigger animations
 * work with native scrolling as they are, so nothing else needed changing.
 *
 * While the page is scrolling, <html> gets the class "is-scrolling" (removed ~150 ms after the
 * scrolling stops). The CSS in globals.css uses it to skip hover effects on cards that slide under
 * the mouse pointer, and to pause decorative animations, so scrolling stays smooth.
 *
 * What remains: a new page starts at the top straight away.
 */
export function SmoothScroll() {
  const pathname = usePathname();
  const enabled = !(pathname === '/editor' || pathname.startsWith('/admin'));

  useEffect(() => {
    if (enabled && !window.location.hash) window.scrollTo(0, 0);
  }, [pathname, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (!timer) root.classList.add('is-scrolling');
      else clearTimeout(timer);
      timer = setTimeout(() => {
        root.classList.remove('is-scrolling');
        timer = undefined;
      }, 150);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer) clearTimeout(timer);
      root.classList.remove('is-scrolling');
    };
  }, [enabled]);

  return null;
}

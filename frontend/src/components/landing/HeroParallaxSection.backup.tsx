'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, LayoutGrid, Check } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STAMP_TEMPLATES } from '../../../../backend/src/data/templates';
import { FEATURED_TEMPLATE_IDS } from '../../lib/template-ranking';
import { generateStampSvg } from '../../lib/svg-generator';

/** the template stamped onto the paper in the hero */
const HERO_TEMPLATE_IDS = ['template-pro-notary-scalloped', ...FEATURED_TEMPLATE_IDS];

const POINTS = ['500+ ready templates', 'Real mm sizes', 'Laser-ready SVG & PDF', 'Free to use'];

/**
 * Home hero — simple and about stamps: headline and actions on the left, a real StampDraw
 * template "stamped" onto a sheet of paper on the right. The blue background matches the
 * header; it fades to white as the page scrolls.
 */
export const HeroParallaxSection: React.FC = () => {
  const heroContainerRef = useRef<HTMLElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const darkOverlayRef = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);

  const stamp = useMemo(() => {
    const t = HERO_TEMPLATE_IDS.map((id) => STAMP_TEMPLATES.find((x) => x.id === id)).find(Boolean) || STAMP_TEMPLATES[0];
    return {
      title: t.title,
      size: `${t.widthMm} × ${t.heightMm} mm`,
      svg: generateStampSvg({
        widthMm: t.widthMm,
        heightMm: t.heightMm,
        inkColor: '#1a47b0',
        elements: t.defaultData.elements || [],
        shape: t.shape,
        distressEffect: true,
      }),
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const container = heroContainerRef.current;
    const content = heroContentRef.current;
    const overlay = darkOverlayRef.current;
    if (!container || !content || !overlay) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      // intro: the paper slides in, then the stamp is pressed onto it
      if (!reduce && paperRef.current && stampRef.current) {
        gsap
          .timeline({ delay: 0.15 })
          .from(paperRef.current, { y: 40, opacity: 0, rotate: 0, duration: 0.7, ease: 'power3.out' })
          .fromTo(
            stampRef.current,
            { scale: 1.45, opacity: 0, rotate: -14 },
            { scale: 1, opacity: 1, rotate: -6, duration: 0.45, ease: 'back.out(2.2)' },
            '-=0.15'
          );
      }

      // content drifts down a little as the user scrolls
      gsap.to(content, {
        y: 90,
        opacity: 0.4,
        ease: 'none',
        scrollTrigger: { trigger: container, start: 'top top', end: 'bottom top', scrub: 0.5 },
      });

      // the blue hero fades to white as the user scrolls (matches the header turning white)
      gsap.fromTo(
        overlay,
        { opacity: 0 },
        { opacity: 1, ease: 'power1.inOut', scrollTrigger: { trigger: container, start: 'top top', end: '75% top', scrub: 0.6 } }
      );
    }, heroContainerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={heroContainerRef}
      className="relative overflow-hidden min-h-[calc(100vh-72px)] lg:h-[calc(100vh-72px)] lg:max-h-[760px] flex items-center select-none bg-[linear-gradient(160deg,#2f6bff_0%,#1a47b0_52%,#0d2468_100%)]"
    >
      {/* faint stamp-dot texture */}
      <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:26px_26px] pointer-events-none" />

      {/* fades in over the hero on scroll */}
      <div ref={darkOverlayRef} className="absolute inset-0 bg-white pointer-events-none opacity-0 z-30" />

      <div ref={heroContentRef} className="relative z-10 w-full max-w-[1240px] mx-auto px-5 sm:px-8 py-14 lg:py-0 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
        {/* ── text ── */}
        <div className="text-center lg:text-left">
          <h1 className="text-[40px] sm:text-[54px] lg:text-[62px] leading-[1.06] font-bold tracking-[-0.035em] !text-white">
            Design your rubber stamp
            <span className="block text-[#bcd0ff]">in minutes.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg !text-[#d5e0ff] max-w-[520px] mx-auto lg:mx-0 leading-relaxed">
            Company seals, notary stamps, address and date stamps — start from a template, type your details, and download a print-ready file.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
            <Link
              href="/editor"
              className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-white hover:bg-[#eaf0ff] text-[#1a47b0] text-[15px] font-bold shadow-[0_14px_30px_-12px_rgba(5,14,45,.7)] transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              Start designing free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/templates"
              className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/35 text-white text-[15px] font-semibold transition-all duration-200 flex items-center justify-center gap-2"
            >
              <LayoutGrid className="w-4 h-4" />
              Browse templates
            </Link>
          </div>

          <ul className="mt-9 grid grid-cols-2 gap-x-6 gap-y-2.5 max-w-[440px] mx-auto lg:mx-0 text-left">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-2 text-[13.5px] !text-[#e6edff]">
                <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
                  <Check className="w-3 h-3 text-white" strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* ── a real template stamped onto paper ── */}
        <div className="relative flex justify-center lg:justify-end">
          <div
            ref={paperRef}
            className="relative w-full max-w-[440px] aspect-[4/5] rounded-[22px] bg-[#fdfdfb] shadow-[0_40px_80px_-30px_rgba(5,14,45,.8)] rotate-[3deg] p-8 flex flex-col"
          >
            {/* faint lines of a document */}
            <div className="space-y-3" aria-hidden="true">
              <div className="h-2.5 w-2/5 rounded-full bg-slate-200" />
              <div className="h-2 w-full rounded-full bg-slate-100" />
              <div className="h-2 w-11/12 rounded-full bg-slate-100" />
              <div className="h-2 w-4/5 rounded-full bg-slate-100" />
              <div className="h-2 w-3/5 rounded-full bg-slate-100" />
            </div>

            <div className="flex-1 flex items-center justify-center">
              <div
                ref={stampRef}
                className="w-[62%] aspect-square -rotate-6 opacity-90 mix-blend-multiply [&>svg]:w-full [&>svg]:h-full"
                aria-label={`${stamp.title} stamp`}
                role="img"
                // template artwork from the bundled catalog
                dangerouslySetInnerHTML={{ __html: stamp.svg }}
              />
            </div>

            <div className="flex items-end justify-between gap-4" aria-hidden="true">
              <div className="space-y-2 flex-1">
                <div className="h-2 w-3/4 rounded-full bg-slate-100" />
                <div className="h-2 w-1/2 rounded-full bg-slate-100" />
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#eaf0ff] text-[#1a47b0] text-[11px] font-bold font-mono">{stamp.size}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};


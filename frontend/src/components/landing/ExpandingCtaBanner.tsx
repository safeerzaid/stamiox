'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { InteractiveGridCanvas } from './InteractiveGridCanvas';
import { StampSeal } from '../common/StampSeal';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export const ExpandingCtaBanner: React.FC = () => {
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const container = containerRef.current;
    const card = cardRef.current;

    if (!container || !card) return;

    // Small delay to ensure DOM dimensions on route change are ready
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 100);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        card,
        {
          width: '82%',
          borderRadius: '20px',
          scale: 0.92,
          y: 40,
        },
        {
          width: '98%',
          borderRadius: '70px',
          scale: 1.0,
          y: -40,
          ease: 'none',
          scrollTrigger: {
            trigger: container,
            start: 'top bottom-=20',
            end: 'center center+=60',
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        }
      );
    }, containerRef);

    return () => {
      clearTimeout(timer);
      ctx.revert();
    };
  }, [pathname]);

  return (
    <section ref={containerRef} className="w-full py-16 sm:py-24 overflow-hidden flex items-center justify-center">
      <div
        ref={cardRef}
        className="relative py-32 lg:py-40 min-h-[480px] bg-[linear-gradient(155deg,#3a76ff_0%,#1f54d6_45%,#0d2468_100%)] text-white border border-white/10 shadow-2xl flex items-center justify-center overflow-hidden will-change-transform mx-auto"
        style={{ width: '80%', borderRadius: '16px' }}
      >
        {/* Smooth Floating Ambient Blue Glows */}
        <div className="absolute -top-10 -right-10 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-ambient-glow-1 pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl animate-ambient-glow-2 pointer-events-none" />

        {/* rubber-stamp seals */}
        <StampSeal top="★ STAMPDRAW ★" className="absolute -top-24 -left-20 w-[360px] h-[360px] text-white/[0.09] rotate-12 pointer-events-none" />
        <div className="hidden md:block absolute -bottom-16 -right-10 w-[230px] h-[230px] rounded-full bg-[radial-gradient(circle_at_32%_28%,#5d8dff_0%,#2a5ee0_45%,#163c9a_100%)] shadow-[0_24px_50px_-12px_rgba(5,14,45,.6)] p-5 pointer-events-none">
          <StampSeal top="START · DESIGNING · FREE ·" bottom="★ 90 DAYS ★" className="w-full h-full text-white/85 -rotate-[14deg]" />
        </div>

        {/* Dynamic Interactive Grid with Cursor Warp & Glow Physics */}
        <InteractiveGridCanvas />
        
        {/* Soft Radial Gradient Vignette for Grid */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(2,6,23,0.45)_100%)] pointer-events-none" />

        {/* Foreground Content */}
        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center space-y-6 select-none pointer-events-none">
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-normal tracking-[-0.035em] text-white leading-[1.14]">
            Start Designing Your Stamps Today
          </h2>

          <p className="!text-[#d5e0ff] text-base sm:text-lg max-w-xl mx-auto font-normal leading-relaxed">
            Use a ready-made design or create your own, then download it ready to print.
          </p>

          <div className="pt-4 flex justify-center">
            <Link
              href="/editor"
              className="px-9 py-4 rounded-full font-bold text-[15px] bg-white hover:bg-[#eaf0ff] text-[#1a47b0] shadow-2xl transition-all duration-200 hover:scale-105 flex items-center gap-2.5 cursor-pointer pointer-events-auto"
            >
              <span>Get Started Free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

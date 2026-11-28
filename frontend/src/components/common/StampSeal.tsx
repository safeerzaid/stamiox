'use client';

import React, { useId } from 'react';

/**
 * A decorative rubber-stamp seal: rings, curved lettering and a star or tick in the middle.
 * Drawn in currentColor, so set the colour with a text-* class. Used by the sign-in pages.
 */
export function StampSeal({ top, bottom, className, center = 'star' }: { top: string; bottom?: string; className?: string; center?: 'star' | 'check' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <path id={`t${id}`} d="M 100 100 m -70 0 a 70 70 0 1 1 140 0" />
        <path id={`b${id}`} d="M 100 100 m -79 0 a 79 79 0 0 0 158 0" />
      </defs>
      <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" strokeWidth="4" />
      <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="54" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="49" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="1.5 4.5" strokeLinecap="round" />
      <text fill="currentColor" fontSize="15" fontWeight="800" letterSpacing="4" fontFamily="'Plus Jakarta Sans', sans-serif">
        <textPath href={`#t${id}`} startOffset="50%" textAnchor="middle">{top}</textPath>
      </text>
      {bottom && (
        <text fill="currentColor" fontSize="9.5" fontWeight="700" letterSpacing="3.5" fontFamily="'Plus Jakarta Sans', sans-serif">
          <textPath href={`#b${id}`} startOffset="50%" textAnchor="middle">{bottom}</textPath>
        </text>
      )}
      {center === 'star' ? (
        <path d="M100 74 l7.6 15.6 17.2 2.5 -12.4 12.1 2.9 17.1 -15.3 -8.1 -15.3 8.1 2.9 -17.1 -12.4 -12.1 17.2 -2.5 z" fill="currentColor" />
      ) : (
        <path d="M84 101 l11 11 22 -24" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/**
 * The blue split-card layout shared by the sign-in pages: blue page, rounded card, a blue
 * welcome side with stamp circles and a white side that curves into it. `children` is the form.
 */
export function StampAuthLayout({
  title = 'WELCOME',
  subtitle,
  text,
  sealText,
  children,
  topLeft,
}: {
  title?: string;
  subtitle: string;
  text: string;
  sealText: string;
  children: React.ReactNode;
  topLeft?: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-[linear-gradient(160deg,#2f6bff_0%,#1a47b0_48%,#0d2468_100%)]">
      {/* background: faint stamp impressions */}
      <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:26px_26px]" />
      <StampSeal top="★ STAMPDRAW ★" className="absolute -top-24 -left-24 w-[380px] h-[380px] text-white/[0.07] rotate-12" />
      <StampSeal top="RUBBER · STAMP · STUDIO ·" bottom="EST. 2026" className="absolute -bottom-32 -right-20 w-[460px] h-[460px] text-white/[0.06] -rotate-12" />

      {topLeft && <header className="relative z-20 h-16 px-5 flex items-center">{topLeft}</header>}

      <div className="relative flex-1 flex items-center justify-center p-4 sm:p-8">
        {/* bg-[#ffffff] rather than bg-white: the site's dark-mode stylesheet repaints .bg-white */}
        <div className="relative w-full max-w-[1020px] md:min-h-[600px] rounded-[30px] overflow-hidden bg-[#ffffff] dark:bg-slate-900 md:bg-[linear-gradient(155deg,#3a76ff_0%,#1f54d6_45%,#1a47b0_100%)] md:dark:bg-[linear-gradient(155deg,#3a76ff_0%,#1f54d6_45%,#1a47b0_100%)] shadow-[0_50px_100px_-35px_rgba(5,14,45,.75)] flex">
          {/* blue side */}
          <div className="hidden md:flex relative w-[46%] flex-col justify-center pl-12 lg:pl-14 pr-6 py-14 text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/stamiox-logo.png" alt="StampDraw" className="absolute top-10 left-12 lg:left-14 h-9 w-auto brightness-0 invert" />
            <div className="relative z-10 max-w-[330px] -mt-10">
              <h1 className="text-[46px] lg:text-[52px] leading-none font-extrabold tracking-[0.04em] !text-white">{title}</h1>
              <p className="mt-3 text-[15px] font-bold tracking-[0.16em] uppercase !text-white">{subtitle}</p>
              <p className="mt-5 text-[13.5px] leading-relaxed !text-[#d5e0ff]">{text}</p>
            </div>
            <div className="absolute -bottom-20 left-[30%] w-[250px] h-[250px] rounded-full bg-[radial-gradient(circle_at_32%_28%,#5d8dff_0%,#2a5ee0_45%,#163c9a_100%)] shadow-[0_24px_50px_-12px_rgba(5,14,45,.6)] p-5">
              <StampSeal top={sealText} bottom="★ AUTHORISED ★" className="w-full h-full text-white/90 -rotate-[14deg]" />
            </div>
            <div className="absolute -left-24 -bottom-24 w-[230px] h-[230px] rounded-full bg-[radial-gradient(circle_at_70%_30%,#3f72f0,#1a47b0)] opacity-80 p-4">
              <StampSeal top="APPROVED · APPROVED ·" center="check" className="w-full h-full text-white/50 rotate-[20deg]" />
            </div>
          </div>

          {/* the white side curves into the blue */}
          <div className="hidden md:block absolute top-1/2 -translate-y-1/2 left-[42%] w-[820px] h-[820px] rounded-full bg-[#ffffff] dark:bg-slate-900" />
          <div className="hidden md:block absolute -right-14 -bottom-14 w-[150px] h-[150px] rounded-full bg-[radial-gradient(circle_at_30%_30%,#5d8dff,#1a47b0)] p-3 z-[1]">
            <StampSeal top="SECURE · SECURE ·" className="w-full h-full text-white/80 rotate-[-25deg]" />
          </div>

          {/* form side */}
          <div className="relative z-10 w-full md:w-[54%] md:ml-auto flex items-center px-6 py-10 sm:px-12 md:pl-14 md:pr-16">
            <div className="w-full max-w-[380px] mx-auto md:mx-0">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ExpandingCtaBanner } from '../landing/ExpandingCtaBanner';
import { StampSeal } from '../common/StampSeal';

export const Footer: React.FC = () => {
  const pathname = usePathname();

  // full-screen pages: Studio, the sign-in page and the other account pages
  // the admin dashboard has its own shell
  const FULL_SCREEN = ['/editor', '/login', '/forgot-password', '/reset-password', '/verify-email', '/add-email', '/ar-preview'];
  if (FULL_SCREEN.includes(pathname) || pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <>
      {/* EXPANDING CTA BANNER (SHOWN ON ALL PAGES RIGHT ABOVE FOOTER) */}
      <ExpandingCtaBanner />

      <footer className="relative w-full bg-[linear-gradient(160deg,#1f54d6_0%,#1a47b0_40%,#0d2468_100%)] text-white pt-16 pb-10 overflow-hidden select-none">
      {/* stamp texture + seals */}
      <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:26px_26px] pointer-events-none" />
      <StampSeal top="★ STAMPDRAW ★" className="absolute -top-32 -right-24 w-[440px] h-[440px] text-white/[0.07] -rotate-12 pointer-events-none" />
      <div className="relative site-container">
        {/* --- TOP ROW: HEADLINE + LINK COLUMNS --- */}
        <div className="flex flex-col lg:flex-row justify-between items-start gap-10 mb-16">
          {/* Left Headline */}
          <div className="max-w-md">
            <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight !text-white">
              Experience liftoff
            </h3>
          </div>

          {/* Right Navigation Columns */}
          <div className="grid grid-cols-2 gap-12 sm:gap-24 text-sm">
            {/* Product Column */}
            <div>
              <h4 className="font-semibold text-[#a9c1ff] mb-4 text-xs uppercase tracking-wider">Product</h4>
              <ul className="space-y-2.5 font-medium text-[#e6edff] text-xs sm:text-sm">
                <li>
                  <Link href="/editor" className="hover:text-white hover:underline transition-colors">
                    Download
                  </Link>
                </li>
                <li>
                  <Link href="/editor" className="hover:text-white hover:underline transition-colors">
                    Product
                  </Link>
                </li>
                <li>
                  <Link href="/templates" className="hover:text-white hover:underline transition-colors">
                    Docs
                  </Link>
                </li>
                <li>
                  <Link href="/resources" className="hover:text-white hover:underline transition-colors">
                    Changelog
                  </Link>
                </li>
                <li>
                  <Link href="/resources" className="hover:text-white hover:underline transition-colors">
                    Press
                  </Link>
                </li>
                <li>
                  <Link href="/resources" className="hover:text-white hover:underline transition-colors">
                    Releases
                  </Link>
                </li>
              </ul>
            </div>

            {/* Resources Column */}
            <div>
              <h4 className="font-semibold text-[#a9c1ff] mb-4 text-xs uppercase tracking-wider">Resources</h4>
              <ul className="space-y-2.5 font-medium text-[#e6edff] text-xs sm:text-sm">
                <li>
                  <Link href="/blogs" className="hover:text-white hover:underline transition-colors">
                    Blog
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* --- MASSIVE DISPLAY BRAND TYPOGRAPHY (ANTIGRAVITY FULL-WIDTH STYLE) --- */}
        <div className="w-full my-6 select-none overflow-hidden">
          {/* "StampDraw" is longer than the old name: sized so the word fills the width exactly */}
          <svg viewBox="0 0 1020 165" className="w-full h-auto block">
            <text
              x="0"
              y="141"
              fill="#ffffff" fillOpacity="0.12"
              fontSize="168"
              fontWeight="900"
              fontFamily="'Montserrat', 'Plus Jakarta Sans', 'Outfit', 'Inter', system-ui, sans-serif"
              letterSpacing="-2.4"
              textLength="1016"
              lengthAdjust="spacingAndGlyphs"
            >
              StampDraw
            </text>
          </svg>
        </div>

        {/* --- BOTTOM SUB-FOOTER BAR --- */}
        <div className="pt-8 mt-4 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-[#c8d3f5]">
          <div className="flex items-center gap-2">
            <a
              href="https://clixdot.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-white hover:text-[#a9c1ff] transition-all text-xs sm:text-sm tracking-tight"
            >
              Clixdot Technologies
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-[#c8d3f5] font-medium">
            <Link href="/resources" className="hover:text-white transition-colors">
              About StampDraw
            </Link>
            <Link href="/templates" className="hover:text-white transition-colors">
              Products & Features
            </Link>
            <Link href="/resources" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/resources" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
    </>
  );
};

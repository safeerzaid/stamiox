'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ExpandingCtaBanner } from '../landing/ExpandingCtaBanner';
import { StampSeal } from '../common/StampSeal';

const FOOTER_COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Product',
    links: [
      { label: 'Stamp Studio', href: '/editor' },
      { label: 'Ready designs', href: '/templates' },
      { label: 'Interactive Studio', href: '/interactive' },
      { label: 'AI Stamp Maker', href: '/ai-stamp-maker' },
      { label: 'Enterprise', href: '/enterprise' },
    ],
  },
  {
    title: 'Stamps for',
    links: [
      { label: 'Companies', href: '/use-cases/corporate' },
      { label: 'Notaries & lawyers', href: '/use-cases/notary' },
      { label: 'Doctors & clinics', href: '/use-cases/medical' },
      { label: 'Shipping & logistics', href: '/use-cases/logistics' },
      { label: 'Stamp makers', href: '/use-cases/stamp-makers' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'How to design a stamp', href: '/resources/studio-guide' },
      { label: 'Which size do I need?', href: '/resources/mount-matrix' },
      { label: 'File types', href: '/resources/export-formats' },
      { label: 'Help center', href: '/resources/help-center' },
      { label: 'Blog', href: '/blogs' },
    ],
  },
];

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
        {/* --- TOP ROW: WHAT STAMPDRAW IS + LINK COLUMNS (real pages only) --- */}
        <div className="flex flex-col lg:flex-row justify-between items-start gap-10 lg:gap-16 mb-10 sm:mb-14">
          <div className="max-w-sm">
            <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight !text-white">Design your stamp online</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#c8d3f5]">
              Company seals, address, notary and doctor stamps — start from a ready design or make your own, then download it ready for printing.
            </p>
          </div>

          <nav aria-label="Footer" className="w-full lg:w-auto grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-8 sm:gap-x-16">
            {FOOTER_COLUMNS.map((col, i) => (
              // phones: 2 columns side by side, the third one full width (its longer links stay on one line)
              <div key={col.title} className={i === FOOTER_COLUMNS.length - 1 ? 'col-span-2 sm:col-span-1' : undefined}>
                <h4 className="font-semibold text-[#a9c1ff] mb-2 text-xs uppercase tracking-wider">{col.title}</h4>
                {/* each link is a 48 px tap target (site-theme.css), so no extra gap between them */}
                <ul className="font-medium text-[#e6edff] text-sm">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="whitespace-nowrap hover:text-white hover:underline transition-colors">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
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

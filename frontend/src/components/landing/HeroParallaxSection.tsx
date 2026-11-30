'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { STAMP_TEMPLATES } from '../../../../backend/src/data/templates';
import { generateStampSvg } from '../../lib/svg-generator';
import { StampSeal } from '../common/StampSeal';

/**
 * Homepage hero (blue brand theme): what the site does, two clear actions, and an example of
 * the kind of stamp you can make. No moving parts, so nothing to switch off for "reduce motion".
 */

const SAMPLE_ID = 'template-pro-company-common-seal';

// a clear white ring for keyboard focus on the blue background
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-white';

export const HeroParallaxSection: React.FC = () => {
  const sampleSvg = useMemo(() => {
    const t = STAMP_TEMPLATES.find((x) => x.id === SAMPLE_ID) || STAMP_TEMPLATES.find((x) => x.shape === 'ROUND') || STAMP_TEMPLATES[0];
    return generateStampSvg({
      widthMm: t.widthMm,
      heightMm: t.heightMm,
      inkColor: '#1a47b0',
      elements: t.defaultData.elements || [],
      distressEffect: false,
    });
  }, []);

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-[linear-gradient(160deg,#2f6bff_0%,#1a47b0_48%,#0d2468_100%)] text-white"
    >
      {/* same background as the sign-in page: dot texture + two large, very faint stamp seals in the corners */}
      <div aria-hidden className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:26px_26px] pointer-events-none" />
      <StampSeal top="★ STAMPDRAW ★" className="absolute -top-24 -left-24 w-[380px] h-[380px] text-white/[0.07] rotate-12 pointer-events-none" />
      <StampSeal top="RUBBER · STAMP · STUDIO ·" bottom="EST. 2026" className="absolute -bottom-32 -right-20 w-[460px] h-[460px] text-white/[0.06] -rotate-12 pointer-events-none" />

      <div className="relative site-container py-10 sm:py-14 lg:py-16 grid lg:grid-cols-[1fr_auto] gap-10 items-center">
        <div className="max-w-2xl">
          <h1 id="hero-title" className="text-[40px] sm:text-[52px] lg:text-[60px] font-bold tracking-tight leading-[1.1] !text-white">
            Design Your Own Stamp
          </h1>
          <p className="mt-4 text-[20px] sm:text-[24px] !text-white">
            Choose a shape, type your text, and download.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
            <Link
              href="/editor"
              data-tour="start-designing"
              className={`inline-flex items-center justify-center gap-2.5 !min-h-[60px] px-5 sm:px-7 rounded-xl bg-white hover:bg-[#eaf0ff] text-[#1a47b0] text-[clamp(15px,4.4vw,17px)] sm:text-[19px] font-bold text-center leading-tight whitespace-nowrap max-w-full shadow-[0_14px_30px_-12px_rgba(5,14,45,.6)] transition-colors ${FOCUS}`}
            >
              Start Designing
              <ArrowRight className="w-5 h-5" aria-hidden />
            </Link>
            <Link
              href="/templates"
              data-tour="ready-designs"
              className={`inline-flex items-center justify-center gap-2.5 !min-h-[60px] px-5 sm:px-7 rounded-xl bg-[#3b6cf0] hover:bg-[#3363e8] !text-white text-[clamp(15px,4.4vw,17px)] sm:text-[19px] font-bold text-center leading-tight whitespace-nowrap max-w-full shadow-[0_14px_30px_-12px_rgba(5,14,45,.6)] transition-colors ${FOCUS}`}
            >
              <LayoutGrid className="w-5 h-5" aria-hidden />
              Choose a Ready-Made Design
            </Link>
          </div>
        </div>

        {/* what you will make */}
        <figure className="hidden lg:flex flex-col items-center gap-3">
          <div
            className="w-[280px] h-[280px] rounded-full bg-white shadow-[0_24px_60px_-20px_rgba(5,14,45,0.6)] p-6 [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: sampleSvg }}
            role="img"
            aria-label="Example of a round company stamp"
          />
        </figure>
      </div>
    </section>
  );
};

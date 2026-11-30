'use client';

import React from 'react';
import { HelpCircle } from 'lucide-react';
import { useTour } from './TourProvider';

/**
 * "? Help" — replays the guide for the page you are on (from step 1).
 * `site`: the main header (word under the icon on small phones, beside it from 400px up).
 * `editor`: the editor's top bar (same size as its other buttons).
 */
export const HelpTourButton: React.FC<{ variant: 'site' | 'editor' }> = ({ variant }) => {
  const { replay } = useTour();

  if (variant === 'editor') {
    return (
      <button
        type="button"
        onClick={replay}
        title="Help: show the guide for this page"
        aria-label="Help"
        className="h-8 min-w-8 px-1.5 xl:px-2.5 rounded-lg flex flex-row items-center justify-center gap-1.5 text-[12px] whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0d99ff] transition-colors shrink-0 cursor-pointer"
      >
        <HelpCircle className="w-4 h-4" aria-hidden />
        <span className="tb-label-mid">Help</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={replay}
      title="Show the guide for this page"
      className="site-header-icon max-[419px]:hidden shrink-0 min-h-[48px] min-w-[48px] px-1.5 md:px-3 flex flex-col md:flex-row items-center justify-center md:gap-1.5 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors text-[16px] leading-none md:leading-normal font-semibold"
    >
      <HelpCircle className="w-6 h-6" aria-hidden />
      <span>Help</span>
    </button>
  );
};

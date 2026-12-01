'use client';

import React from 'react';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StampAuthLayout } from '../common/StampSeal';

/** The same split layout as the login page, for the other account pages. */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <StampAuthLayout
      subtitle="To StampDraw Studio"
      text="Design rubber stamps, company seals and notary stamps in minutes — with ready-made templates and laser-ready exports."
      sealText="★ STAMPDRAW ★"
      topLeft={<BackButton />}
    >
      <div className="w-full">{children}</div>
    </StampAuthLayout>
  );
}

/** pages that would just send the visitor back here (login, the account pages, the design tools) */
const LOOPS_BACK = /^\/(login|forgot-password|reset-password|verify-email|add-email|editor|dashboard|interactive|ai-stamp-maker|ar-preview)(\/|$)/;

/** Back to the previous page of this site; to the home page when there is none, or it would only redirect here again. */
function BackButton() {
  const router = useRouter();
  const goBack = () => {
    let prev: URL | null = null;
    try {
      prev = document.referrer ? new URL(document.referrer) : null;
    } catch {
      prev = null;
    }
    if (prev && prev.origin === window.location.origin && !LOOPS_BACK.test(prev.pathname) && window.history.length > 1) router.back();
    else router.push('/');
  };
  return (
    <button
      type="button"
      onClick={goBack}
      className="h-9 pl-2.5 pr-3.5 rounded-full flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur border border-slate-200/80 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" aria-hidden />
      Back
    </button>
  );
}

export const Title = ({ children, intro }: { children: React.ReactNode; intro?: React.ReactNode }) => (
  <>
    <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight !text-[#0f1838] dark:!text-white">{children}</h2>
    {intro && <p className="mt-1 mb-6 text-[15px] text-slate-600 dark:text-slate-300">{intro}</p>}
  </>
);

/** text field with a label inside the box that floats up (same as the login page) */
export const Field = ({
  id,
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  bad,
  maxLength,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  bad?: boolean;
  maxLength?: number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) => (
  <div
    className={`group relative h-14 rounded-xl border bg-[#f1f4fa] focus-within:bg-[#ffffff] dark:bg-slate-800 dark:focus-within:bg-slate-800 transition-all focus-within:border-[#1a47b0] focus-within:ring-4 focus-within:ring-[#1a47b0]/10 ${
      bad ? 'border-rose-400' : 'border-transparent dark:border-slate-700'
    }`}
  >
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      maxLength={maxLength}
      inputMode={inputMode}
      aria-invalid={bad || undefined}
      placeholder=" "
      className="peer absolute inset-0 w-full h-full bg-transparent outline-none rounded-xl pt-5 pl-4 pr-4 text-[16px] text-slate-900 dark:text-white"
    />
    <label
      htmlFor={id}
      className="absolute left-4 pointer-events-none text-slate-500 dark:text-slate-400 transition-all duration-200 top-1/2 -translate-y-1/2 text-[15px] peer-focus:top-[15px] peer-focus:text-[11px] peer-focus:text-[#1a47b0] peer-[:not(:placeholder-shown)]:top-[15px] peer-[:not(:placeholder-shown)]:text-[11px]"
    >
      {label}
    </label>
  </div>
);

export const PrimaryButton = ({
  busy,
  busyText,
  children,
  type = 'submit',
  onClick,
}: {
  busy?: boolean;
  busyText?: string;
  children: React.ReactNode;
  type?: 'submit' | 'button';
  onClick?: () => void;
}) => (
  <button
    type={type}
    onClick={onClick}
    disabled={busy}
    className="w-full h-12 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] active:scale-[0.99] disabled:opacity-70 text-white text-[15px] font-semibold shadow-[0_10px_24px_-10px_rgba(26,71,176,0.85)] flex items-center justify-center gap-2 transition-all cursor-pointer"
  >
    {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
    {busy && busyText ? busyText : children}
  </button>
);

/** a message in the page: role=alert for errors, role=status for everything else */
export const Notice = ({ tone, children }: { tone: 'error' | 'success' | 'info'; children: React.ReactNode }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    aria-live="polite"
    className={`rounded-xl px-4 py-3 text-[14px] leading-relaxed ${
      tone === 'error'
        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
        : tone === 'success'
          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
          : 'bg-[#eaf0ff] text-[#1a3a8f] dark:bg-blue-950/40 dark:text-blue-200'
    }`}
  >
    {children}
  </div>
);

export const Spinner = ({ label }: { label: string }) => (
  <div role="status" aria-live="polite" className="flex items-center gap-2 text-[15px] text-slate-500 dark:text-slate-400">
    <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
    {label}
  </div>
);

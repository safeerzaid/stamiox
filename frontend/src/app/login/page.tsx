'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { PhoneField } from '../../components/common/PhoneField';
import { COUNTRIES, guessCountry, type Country } from '../../lib/countries';
import { StampAuthLayout } from '../../components/common/StampSeal';
import { safeNext } from '../../lib/auth-client';

type Tab = 'register' | 'login';


/** field with a label that sits inside the box and floats up when there is a value or focus */
const Floating = ({
  id, label, value, onChange, type = 'text', autoComplete, inputMode, maxLength, prefix, bad, suffix,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; maxLength?: number; prefix?: string; bad?: boolean; suffix?: React.ReactNode;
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
      inputMode={inputMode}
      maxLength={maxLength}
      placeholder=" "
      className={`peer absolute inset-0 w-full h-full bg-transparent outline-none rounded-xl pt-5 text-[15px] text-slate-900 dark:text-white ${prefix ? 'pl-[52px]' : 'pl-4'} ${suffix ? 'pr-11' : 'pr-4'}`}
    />
    {prefix && (
      <span className="absolute left-4 top-[27px] text-[15px] text-slate-500 dark:text-slate-400 pointer-events-none opacity-0 peer-focus:opacity-100 peer-[:not(:placeholder-shown)]:opacity-100 transition-opacity">
        {prefix}
      </span>
    )}
    <label
      htmlFor={id}
      className="absolute left-4 pointer-events-none text-slate-500 dark:text-slate-400 transition-all duration-200 top-1/2 -translate-y-1/2 text-[15px] peer-focus:top-[15px] peer-focus:text-[11px] peer-focus:text-[#1a47b0] peer-[:not(:placeholder-shown)]:top-[15px] peer-[:not(:placeholder-shown)]:text-[11px]"
    >
      {label}
    </label>
    {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2">{suffix}</span>}
  </div>
);

/** where a signed-in user goes next: confirm an email first, otherwise the requested page */
/** where a signed-in user goes next: the requested page (no email confirmation step) */
const afterLoginPath = (_u: unknown, next: string) => next;

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isLoading: authLoading, registerAccount, loginAccount } = useAuth();

  // Register is the default; ?tab=login opens Log in
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'login' ? 'login' : 'register');
  // only same-site paths are followed after login (never another website)
  const next = safeNext(params.get('next'));

  const [mobile, setMobile] = useState('');
  // country for the mobile number: India until the browser's region is known (avoids a server/client mismatch)
  const [country, setCountry] = useState<Country>(() => COUNTRIES.find((c) => c.iso === 'in')!);
  useEffect(() => setCountry(guessCountry()), []);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  /** after sign-up: the address the confirmation email went to */
  const [sentTo, setSentTo] = useState<string | null>(null);

  // already signed in → confirm an email first if needed, else straight to where they were going
  useEffect(() => {
    if (!authLoading && user) router.replace(afterLoginPath(user, next));
  }, [authLoading, user, next, router]);

  const switchTab = (t: Tab) => {
    setTab(t);
    setError(null);
    setSentTo(null);
    router.replace(`/login?tab=${t}${next !== '/editor' ? `&next=${encodeURIComponent(next)}` : ''}`);
  };

  const mobileDigits = mobile.replace(/\D/g, '').replace(/^0+/, ''); // local number, without the country code

  const validate = (): { field?: string; text: string } | null => {
    if (tab === 'register') {
      const isIndia = country.dial === '+91';
      if (isIndia ? !/^[6-9]\d{9}$/.test(mobileDigits) : !/^\d{6,14}$/.test(mobileDigits))
        return { field: 'mobile', text: isIndia ? 'Enter a valid 10-digit mobile number' : `Enter a valid mobile number for ${country.name}` };
      if (!/^[a-zA-Z0-9_.]{3,20}$/.test(username.trim())) return { field: 'username', text: 'Username: 3–20 letters, numbers, _ or .' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { field: 'email', text: 'Enter a valid email address' };
      if (password.length < 8) return { field: 'password', text: 'Password must be at least 8 characters' };
      if (password.length > 128) return { field: 'password', text: 'Password can be at most 128 characters' };
    } else {
      if (!identifier.trim()) return { field: 'identifier', text: 'Enter your email, mobile number or username' };
      if (!password) return { field: 'password', text: 'Enter your password' };
    }
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validate();
    setError(v);
    if (v) return;
    setBusy(true);
    try {
      if (tab === 'register') {
        // signed in straight away → open the page
        const u = await registerAccount({ mobile: mobileDigits, countryCode: country.dial, username: username.trim(), email: email.trim(), password });
        router.replace(afterLoginPath(u, next));
        setPassword('');
      } else {
        const u = await loginAccount(identifier.trim(), password);
        router.replace(afterLoginPath(u, next));
      }
    } catch (err: any) {
      const text = err?.message || 'Something went wrong. Please try again.';
      setError({
        text,
        field: /mobile/i.test(text) ? 'mobile' : /username/i.test(text) ? 'username' : /password/i.test(text) && tab === 'register' ? 'password' : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const errOn = (f: string) => error?.field === f;

  const eye = (
    <button
      type="button"
      onClick={() => setShowPw((v) => !v)}
      aria-label={showPw ? 'Hide password' : 'Show password'}
      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
    >
      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  );

  return (
    <div className="w-full">
      {/* brand + Register / Log in switch */}
      <div className="flex items-center justify-between gap-3 mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/stamiox-logo.png"
          alt="StampDraw"
          width={126}
          height={35}
          className="h-[35px] w-auto min-w-0 object-contain object-left dark:brightness-0 dark:invert md:invisible"
        />
        <div role="tablist" className="relative shrink-0 grid grid-cols-2 p-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[12px] font-semibold">
          <span
            aria-hidden
            className={`absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-white dark:bg-slate-700 shadow-sm transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${tab === 'login' ? 'translate-x-full' : ''}`}
          />
          {(['register', 'login'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => switchTab(t)}
              className={`relative z-10 h-7 px-3.5 rounded-full whitespace-nowrap transition-colors cursor-pointer ${tab === t ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
            >
              {t === 'register' ? 'Register' : 'Log in'}
            </button>
          ))}
        </div>
      </div>

      {sentTo ? (
        // sign-up done: the account is used only after the email is confirmed
        <div role="status" aria-live="polite">
          <h2 className="text-[28px] font-bold tracking-tight !text-[#0f1838] dark:!text-white">Check your email</h2>
          <p className="mt-2 text-[15px] text-slate-600 dark:text-slate-300">
            If <strong className="break-all">{sentTo}</strong> can be used, we have sent a link to confirm it. Open the link, then log in.
          </p>
          <p className="mt-3 text-[14px] text-slate-500 dark:text-slate-400">The link expires in 1 hour. Check your spam folder if it does not arrive.</p>
          <button
            type="button"
            onClick={() => switchTab('login')}
            className="mt-6 w-full h-12 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[15px] font-semibold cursor-pointer"
          >
            Go to Log in
          </button>
        </div>
      ) : (
        <>
          <h2 className="text-[32px] font-bold tracking-tight !text-[#0f1838] dark:!text-white">
            {tab === 'register' ? 'Create account' : 'Sign in'}
          </h2>
          <p className="mt-1 mb-6 text-[13.5px] text-slate-500 dark:text-slate-400">
            {tab === 'register' ? 'It takes less than a minute.' : 'Log in to continue to the Studio.'}
          </p>

          <form onSubmit={submit} className="space-y-3" noValidate aria-busy={busy}>
            {tab === 'register' ? (
              <>
                <PhoneField country={country} onCountry={setCountry} value={mobile} onChange={setMobile} bad={errOn('mobile')} />
                <Floating id="username" label="Username" autoComplete="username" maxLength={20}
                  value={username} onChange={(v) => setUsername(v.replace(/\s/g, ''))} bad={errOn('username')} />
                <Floating id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={254}
                  value={email} onChange={(v) => setEmail(v.replace(/\s/g, ''))} bad={errOn('email')} />
              </>
            ) : (
              <Floating id="identifier" label="Email, mobile number or username" autoComplete="username"
                value={identifier} onChange={setIdentifier} bad={errOn('identifier')} />
            )}
            <Floating id="password" label={tab === 'register' ? 'Password (8+ characters)' : 'Password'} type={showPw ? 'text' : 'password'}
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'} maxLength={128} value={password} onChange={setPassword} bad={errOn('password')} suffix={eye} />

            {error && (
              <div role="alert" className="text-[13px] text-rose-600 dark:text-rose-400 px-0.5">
                {error.text}
                {tab === 'login' && error.field !== 'identifier' && (
                  <Link
                    href={`/forgot-password${identifier.includes('@') ? `?email=${encodeURIComponent(identifier.trim())}` : ''}`}
                    className="block mt-1.5 text-[14px] font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline"
                  >
                    Forgot password? Reset it by email
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 !mt-5 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] active:scale-[0.99] disabled:opacity-70 text-white text-[15px] font-semibold shadow-[0_10px_24px_-10px_rgba(26,71,176,0.85)] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
              {busy ? (tab === 'register' ? 'Creating account…' : 'Logging in…') : tab === 'register' ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="mt-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
            {tab === 'register' ? 'Already registered? ' : "Don't have an account? "}
            <button type="button" onClick={() => switchTab(tab === 'register' ? 'login' : 'register')} className="font-semibold text-[#1a47b0] hover:underline cursor-pointer">
              {tab === 'register' ? 'Log in' : 'Register'}
            </button>
          </p>
        </>
      )}
    </div>
  );
}

function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      className="h-9 pl-2.5 pr-3.5 rounded-full flex items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur border border-slate-200/80 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" />
      Back
    </button>
  );
}

export default function LoginPage() {
  return (
    <StampAuthLayout
      subtitle="To StampDraw Studio"
      text="Design rubber stamps, company seals and notary stamps in minutes — with ready-made templates and laser-ready exports."
      sealText="★ STAMPDRAW ★"
      topLeft={<BackButton />}
    >
      <Suspense fallback={<Loader2 className="w-6 h-6 animate-spin text-slate-400" />}>
        <AuthForm />
      </Suspense>
    </StampAuthLayout>
  );
}

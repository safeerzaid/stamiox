'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Lock, AlertCircle, Check, Info, ArrowRight } from 'lucide-react';
import { useAdmin } from '@/components/admin/AdminProviders';
import { StampSeal } from '@/components/common/StampSeal';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, admin, loading } = useAdmin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const next = (() => {
    const n = params.get('next') || '/admin';
    return n.startsWith('/admin') && !n.startsWith('/admin/login') ? n : '/admin';
  })();

  useEffect(() => {
    if (!loading && admin) router.replace(next);
  }, [admin, loading, next, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Enter your email or username and your password.');
    setBusy(true);
    try {
      await login(email.trim(), password, remember);
      router.replace(next);
    } catch (err: any) {
      setError(err.message || 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const field =
    'w-full h-12 rounded-xl bg-[#f1f4fa] border border-transparent pl-12 text-[14.5px] text-[#0f1838] placeholder:text-[#9aa1bb] outline-none transition focus:bg-white focus:border-[#4c7dff] focus:ring-4 focus:ring-[#4c7dff]/15 [&:-webkit-autofill]:shadow-[inset_0_0_0_40px_#f1f4fa]';

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-8 overflow-hidden bg-[linear-gradient(160deg,#2f6bff_0%,#1a47b0_48%,#0d2468_100%)]">
      {/* background: faint stamp impressions */}
      <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:26px_26px]" />
      <StampSeal top="★ STAMPDRAW ★" className="absolute -top-24 -left-24 w-[380px] h-[380px] text-white/[0.07] rotate-12" />
      <StampSeal top="OFFICIAL · ADMIN · SEAL ·" bottom="EST. 2026" className="absolute -bottom-32 -right-20 w-[460px] h-[460px] text-white/[0.06] -rotate-12" />

      {/* ── card ── */}
      <div className="adm-fade-up relative w-full max-w-[1020px] md:min-h-[600px] rounded-[30px] overflow-hidden bg-white md:bg-[linear-gradient(155deg,#3a76ff_0%,#1f54d6_45%,#1a47b0_100%)] shadow-[0_50px_100px_-35px_rgba(5,14,45,.75)] flex">
        {/* blue side: welcome + stamp circles */}
        <div className="hidden md:flex relative w-[46%] flex-col justify-center pl-12 lg:pl-14 pr-6 py-14 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stamiox-logo.png" alt="StampDraw" className="absolute top-10 left-12 lg:left-14 h-9 w-auto brightness-0 invert" />
          <div className="relative z-10 max-w-[330px] -mt-10">
            <h1 className="text-[46px] lg:text-[52px] leading-none font-extrabold tracking-[0.04em] !text-white">WELCOME</h1>
            <p className="mt-3 text-[15px] font-bold tracking-[0.16em] uppercase !text-white">To StampDraw Admin</p>
            <p className="mt-5 text-[13.5px] leading-relaxed !text-[#d5e0ff]">
              Manage users, stamp designs, the template catalog and the blog — with analytics from your live data.
            </p>
          </div>

          {/* the big stamp, like a seal pressed into the corner */}
          <div className="absolute -bottom-20 left-[30%] w-[250px] h-[250px] rounded-full bg-[radial-gradient(circle_at_32%_28%,#5d8dff_0%,#2a5ee0_45%,#163c9a_100%)] shadow-[0_24px_50px_-12px_rgba(5,14,45,.6)] p-5">
            <StampSeal top="★ STAMPDRAW ★" bottom="★ AUTHORISED ★" className="w-full h-full text-white/90 -rotate-[14deg]" />
          </div>
          {/* a second, fainter impression in the corner */}
          <div className="absolute -left-24 -bottom-24 w-[230px] h-[230px] rounded-full bg-[radial-gradient(circle_at_70%_30%,#3f72f0,#1a47b0)] opacity-80 p-4">
            <StampSeal top="APPROVED · APPROVED ·" center="check" className="w-full h-full text-white/50 rotate-[20deg]" />
          </div>
        </div>

        {/* curved white edge (the white side bulges into the blue) */}
        <div className="hidden md:block absolute top-1/2 -translate-y-1/2 left-[42%] w-[820px] h-[820px] rounded-full bg-white" />

        {/* small blue stamp in the bottom-right corner of the white side */}
        <div className="hidden md:block absolute -right-14 -bottom-14 w-[150px] h-[150px] rounded-full bg-[radial-gradient(circle_at_30%_30%,#5d8dff,#1a47b0)] p-3 z-[1]">
          <StampSeal top="SECURE · SECURE ·" className="w-full h-full text-white/80 rotate-[-25deg]" />
        </div>

        {/* form */}
        <div className="relative z-10 w-full md:w-[54%] md:ml-auto flex items-center px-6 py-10 sm:px-12 md:pl-14 md:pr-16">
          <div className="w-full max-w-[380px] mx-auto md:mx-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/stamiox-logo.png" alt="StampDraw" className="h-8 w-auto md:hidden mb-8" />
            <h2 className="text-[34px] font-bold tracking-tight !text-[#0f1838]">Sign in</h2>
            <p className="mt-1.5 mb-8 text-[13.5px] !text-[#646d8c]">Welcome back — sign in with your StampDraw admin account.</p>

            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="relative">
                <User className="w-[18px] h-[18px] text-[#1a47b0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  aria-label="Email or username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email or username"
                  className={field}
                  autoFocus
                />
              </div>

              <div className="relative">
                <Lock className="w-[18px] h-[18px] text-[#1a47b0] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className={`${field} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md text-[11px] font-extrabold tracking-[0.12em] text-[#1a47b0] hover:bg-[#e6edff]"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? 'HIDE' : 'SHOW'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="peer sr-only" />
                  <span className="w-[18px] h-[18px] rounded-[5px] border-2 border-[#1a47b0] flex items-center justify-center transition peer-checked:bg-[#1a47b0] peer-focus-visible:ring-4 peer-focus-visible:ring-[#4c7dff]/25">
                    {remember && <Check className="w-3 h-3 text-white" strokeWidth={3.5} />}
                  </span>
                  <span className="text-[13px] text-[#3b4366]">Remember me</span>
                </label>
                <button type="button" onClick={() => setForgot((f) => !f)} className="text-[13px] font-semibold text-[#1a47b0] hover:underline">
                  Forgot password?
                </button>
              </div>

              {forgot && (
                <div className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-[#2557d6] bg-[#eaf0ff] rounded-xl px-3.5 py-3">
                  <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>Passwords are changed from a signed-in account (Profile → Change password). If you can’t sign in, ask your Super Admin for help.</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2.5 text-[13px] text-[#b4233a] bg-[#fdecee] border border-[#f8cfd5] rounded-xl px-3.5 py-3" role="alert">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 mt-2 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white font-bold text-[15px] tracking-wide shadow-[0_12px_26px_-12px_rgba(26,71,176,.9)] transition flex items-center justify-center disabled:opacity-60"
              >
                {busy ? <span className="w-5 h-5 border-[2.5px] border-white border-t-transparent rounded-full animate-spin" aria-label="Signing in" /> : 'Sign in'}
              </button>

              <div className="flex items-center gap-3 py-1" aria-hidden="true">
                <span className="h-px flex-1 bg-[#e3e6ef]" />
                <span className="text-[11px] font-semibold text-[#9aa1bb]">OR</span>
                <span className="h-px flex-1 bg-[#e3e6ef]" />
              </div>

              <a
                href="/"
                className="w-full h-12 rounded-xl border-2 border-[#1a47b0]/80 text-[#1a47b0] font-bold text-[14.5px] hover:bg-[#eaf0ff] transition flex items-center justify-center gap-2"
              >
                Go to the StampDraw website <ArrowRight className="w-4 h-4" />
              </a>
            </form>

            <p className="mt-8 text-[11.5px] !text-[#9aa1bb]">Restricted area · sign-ins are logged</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

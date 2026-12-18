'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { authClient, TOO_MANY, FORGOT_PASSWORD_ON } from '../../lib/auth-client';
import { AuthPage, Title, Field, PrimaryButton, Notice } from '../../components/auth/AuthUi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BAD_CODE = 'That code is wrong or has expired. Check the email, or send a new code.';
const NET = 'Could not reach the server. Check your connection and try again.';

type Err = { field?: 'email' | 'otp' | 'password' | 'confirm'; text: string } | null;

/**
 * Forgot password: 1) enter the email → a 6-digit code is emailed; 2) enter the code and a new
 * password. The answer to step 1 is the same whether or not an account uses the email.
 */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Err>(null);
  const [info, setInfo] = useState<string | null>(null);

  // coming from a failed login: the email typed there is filled in
  React.useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('email');
    if (e && EMAIL_RE.test(e)) setEmail(e.slice(0, 254));
  }, []);

  const sendCode = async (again = false) => {
    const v = email.trim();
    if (!EMAIL_RE.test(v)) return setError({ field: 'email', text: 'Enter a valid email address' });
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await authClient.emailOtp.requestPasswordReset({ email: v });
      if (res.error?.status === 429) setError({ text: TOO_MANY });
      else if (res.error && res.error.status >= 500) setError({ text: 'Something went wrong. Please try again in a moment.' });
      else {
        setStep('code');
        setOtp('');
        if (again) setInfo('A new code was sent. Only the newest code works.');
      }
    } catch {
      setError({ text: NET });
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) return setError({ field: 'otp', text: 'Enter the 6-digit code from the email' });
    if (password.length < 8) return setError({ field: 'password', text: 'Password must be at least 8 characters' });
    if (password.length > 128) return setError({ field: 'password', text: 'Password can be at most 128 characters' });
    if (password !== confirm) return setError({ field: 'confirm', text: 'The two passwords do not match' });
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await authClient.emailOtp.resetPassword({ email: email.trim(), otp: code, password });
      if (!res.error) {
        setStep('done');
        setOtp('');
        setPassword('');
        setConfirm('');
      } else if (res.error.status === 429) setError({ text: TOO_MANY });
      else if (/compromised|breach|data leak/i.test(res.error.message || ''))
        setError({ field: 'password', text: 'This password has appeared in a data breach. Please choose a different one.' });
      else if (/TOO_MANY_ATTEMPTS/i.test(res.error.code || '')) setError({ field: 'otp', text: 'Too many wrong codes. Send a new code and try again.' });
      else if (/OTP|USER_NOT_FOUND/i.test(res.error.code || '')) setError({ field: 'otp', text: BAD_CODE });
      else setError({ text: res.error.message || 'The password could not be changed. Please try again.' });
    } catch {
      setError({ text: NET });
    } finally {
      setBusy(false);
    }
  };

  if (!FORGOT_PASSWORD_ON) {
    return (
      <AuthPage>
        <Title>Forgot password</Title>
        <div className="space-y-4">
          <Notice tone="info">Password reset is not available right now. Please contact support if you cannot log in.</Notice>
          <Link href="/login?tab=login" className="block text-center text-[14px] font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline">
            Back to Log in
          </Link>
        </div>
      </AuthPage>
    );
  }

  if (step === 'done') {
    return (
      <AuthPage>
        <Title>Password changed</Title>
        <div className="space-y-4">
          <Notice tone="success">Your password was changed. For your safety you have been signed out on all devices.</Notice>
          <Link
            href="/login?tab=login"
            className="w-full h-12 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[15px] font-semibold flex items-center justify-center"
          >
            Log in
          </Link>
        </div>
      </AuthPage>
    );
  }

  if (step === 'code') {
    return (
      <AuthPage>
        <Title intro={<>If an account uses <strong className="break-all">{email.trim()}</strong>, we have sent a 6-digit code to it. The code expires in 10 minutes.</>}>
          Enter the code
        </Title>
        <form onSubmit={reset} noValidate aria-busy={busy} className="space-y-3">
          <Field id="otp" label="6-digit code" autoComplete="one-time-code" inputMode="numeric" maxLength={6}
            value={otp} onChange={(v) => setOtp(v.replace(/\D/g, ''))} bad={error?.field === 'otp'} />
          <Field id="new-password" label="New password (8+ characters)" type="password" autoComplete="new-password" maxLength={128}
            value={password} onChange={setPassword} bad={error?.field === 'password'} />
          <Field id="confirm-password" label="Repeat new password" type="password" autoComplete="new-password" maxLength={128}
            value={confirm} onChange={setConfirm} bad={error?.field === 'confirm'} />
          {error && <Notice tone="error">{error.text}</Notice>}
          {info && !error && <Notice tone="info">{info}</Notice>}
          <div className="pt-2">
            <PrimaryButton busy={busy} busyText="Saving…">Save new password</PrimaryButton>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <button type="button" disabled={busy} onClick={() => sendCode(true)} className="font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline cursor-pointer disabled:opacity-50">
              Send a new code
            </button>
            <button type="button" onClick={() => { setStep('email'); setError(null); setInfo(null); }} className="text-slate-500 hover:underline cursor-pointer">
              Use a different email
            </button>
          </div>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">Check your spam folder if the email does not arrive.</p>
        </form>
      </AuthPage>
    );
  }

  return (
    <AuthPage>
      <Title intro="Enter the email on your account and we will send you a 6-digit code to choose a new password.">Forgot password</Title>
      <form onSubmit={(e) => { e.preventDefault(); sendCode(); }} noValidate aria-busy={busy} className="space-y-4">
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={email} onChange={setEmail} bad={error?.field === 'email'} />
        {error && <Notice tone="error">{error.text}</Notice>}
        <PrimaryButton busy={busy} busyText="Sending…">Send code</PrimaryButton>
        <Link href="/login?tab=login" className="block text-center text-[14px] font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline">
          Back to Log in
        </Link>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          Signed up with only a mobile number or username? Log in first, add an email to your account, then you can reset the password by email.
        </p>
      </form>
    </AuthPage>
  );
}

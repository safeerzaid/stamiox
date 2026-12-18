'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { authClient, TOO_MANY } from '../../lib/auth-client';
import { AuthPage, Title, Field, PrimaryButton, Notice } from '../../components/auth/AuthUi';

/** The same answer whether or not an account uses this email (nobody can probe for accounts). */
const SENT = 'If an account uses this email, we have sent a link to reset the password. The link expires in 30 minutes.';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  // coming from a failed login: the email typed there is filled in
  React.useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('email');
    if (e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) setEmail(e.slice(0, 254));
  }, []);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      setError('Enter a valid email address');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await authClient.requestPasswordReset({ email: v, redirectTo: '/reset-password' });
      if (res.error?.status === 429) setError(TOO_MANY);
      else if (res.error && res.error.status >= 500) setError('Something went wrong. Please try again in a moment.');
      else setDone(true);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage>
      <Title intro="Enter the email on your account and we will send you a link to choose a new password.">Forgot password</Title>
      {done ? (
        <div className="space-y-4">
          <Notice tone="success">{SENT}</Notice>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">Check your spam folder if it does not arrive.</p>
          <Link href="/login?tab=login" className="block text-center text-[14px] font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline">
            Back to Log in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
          <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={email} onChange={setEmail} bad={!!error} />
          {error && <Notice tone="error">{error}</Notice>}
          <PrimaryButton busy={busy} busyText="Sending…">Send reset link</PrimaryButton>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Signed up with only a mobile number or username? Log in first, add an email to your account, then you can reset the password by email.
          </p>
        </form>
      )}
    </AuthPage>
  );
}

'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authClient, TOO_MANY, FORGOT_PASSWORD_ON } from '../../lib/auth-client';
import { AuthPage, Title, Field, PrimaryButton, Notice, Spinner } from '../../components/auth/AuthUi';

const BAD_LINK = 'This reset link is invalid, has expired or was already used. Ask for a new one.';

function ResetForm() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const linkError = params.get('error');

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<{ field?: 'password' | 'confirm'; text: string } | null>(null);

  if (linkError || !token) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{BAD_LINK}</Notice>
        {FORGOT_PASSWORD_ON && (
          <Link href="/forgot-password" className="block text-center text-[14px] font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline">
            Get a new link
          </Link>
        )}
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Notice tone="success">Your password was changed. For your safety you have been signed out on all devices.</Notice>
        <Link
          href="/login?tab=login"
          className="w-full h-12 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[15px] font-semibold flex items-center justify-center"
        >
          Log in
        </Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError({ field: 'password', text: 'Password must be at least 8 characters' });
    if (password.length > 128) return setError({ field: 'password', text: 'Password can be at most 128 characters' });
    if (password !== confirm) return setError({ field: 'confirm', text: 'The two passwords do not match' });
    setError(null);
    setBusy(true);
    try {
      const res = await authClient.resetPassword({ newPassword: password, token });
      if (!res.error) {
        setDone(true);
        setPassword('');
        setConfirm('');
      } else if (res.error.status === 429) setError({ text: TOO_MANY });
      else if (/compromised|breach|data leak/i.test(res.error.message || ''))
        setError({ field: 'password', text: 'This password has appeared in a data breach. Please choose a different one.' });
      else if (/token/i.test(res.error.code || res.error.message || '')) setError({ text: BAD_LINK });
      else setError({ text: res.error.message || 'The password could not be changed. Please try again.' });
    } catch {
      setError({ text: 'Could not reach the server. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-3">
      <Field id="new-password" label="New password (8+ characters)" type="password" autoComplete="new-password" maxLength={128}
        value={password} onChange={setPassword} bad={error?.field === 'password'} />
      <Field id="confirm-password" label="Repeat new password" type="password" autoComplete="new-password" maxLength={128}
        value={confirm} onChange={setConfirm} bad={error?.field === 'confirm'} />
      {error && <Notice tone="error">{error.text}</Notice>}
      <div className="pt-2">
        <PrimaryButton busy={busy} busyText="Saving…">Save new password</PrimaryButton>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthPage>
      <Title intro="Choose a new password for your account.">Reset password</Title>
      <Suspense fallback={<Spinner label="Loading…" />}>
        <ResetForm />
      </Suspense>
    </AuthPage>
  );
}

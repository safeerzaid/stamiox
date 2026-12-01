'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { authClient, safeNext, TOO_MANY } from '../../lib/auth-client';
import { useAuth } from '../../context/AuthContext';
import { AuthPage, Title, Field, PrimaryButton, Notice, Spinner } from '../../components/auth/AuthUi';

function AddEmail() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isLoading, refreshUser, logout } = useAuth();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace(`/login?tab=login&next=${encodeURIComponent(`/add-email?next=${encodeURIComponent(next)}`)}`);
    else if (user.emailVerified) router.replace(next);
  }, [isLoading, user, next, router]);

  if (isLoading || !user || user.emailVerified) return <Spinner label="Checking your account…" />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setError('Enter a valid email address');
    setError(null);
    setBusy(true);
    try {
      const callbackURL = `/verify-email?verified=1&next=${encodeURIComponent(next)}`;
      const res = await authClient.changeEmail({ newEmail: v, callbackURL });
      if (res.error) {
        setError(res.error.status === 429 ? TOO_MANY : 'This email cannot be used. Try a different one.');
        return;
      }
      // Better Auth saves the address unconfirmed and sends the confirmation link itself.
      // If the address belongs to another account it changes nothing (and says so to nobody).
      const u = await refreshUser();
      if (u?.hasEmail && u.email?.toLowerCase() === v.toLowerCase()) router.replace(`/verify-email?next=${encodeURIComponent(next)}`);
      else setError('This email cannot be used for your account. Try a different one.');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
      <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={email} onChange={setEmail} bad={!!error} />
      {error && <Notice tone="error">{error}</Notice>}
      <PrimaryButton busy={busy} busyText="Saving…">Send confirmation link</PrimaryButton>
      <p className="text-right text-[13px]">
        <button type="button" onClick={() => logout().then(() => router.replace('/login?tab=login'))} className="text-slate-500 hover:underline cursor-pointer">
          Log out
        </button>
      </p>
    </form>
  );
}

export default function AddEmailPage() {
  return (
    <AuthPage>
      <Title intro="Your account needs a confirmed email. It is used to keep your account safe and to reset your password.">Add your email</Title>
      <Suspense fallback={<Spinner label="Loading…" />}>
        <AddEmail />
      </Suspense>
    </AuthPage>
  );
}

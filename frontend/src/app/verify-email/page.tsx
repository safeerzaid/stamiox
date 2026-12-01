'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { authClient, safeNext, TOO_MANY } from '../../lib/auth-client';
import { useAuth } from '../../context/AuthContext';
import { AuthPage, Title, PrimaryButton, Notice, Spinner } from '../../components/auth/AuthUi';

function VerifyEmail() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isLoading, logout } = useAuth();
  const next = safeNext(params.get('next'));
  const justVerified = params.get('verified') === '1';
  const linkError = params.get('error');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (isLoading || !user) return;
    // confirmed → carry on; no email yet → add one first
    if (user.emailVerified) router.replace(next);
    else if (!user.hasEmail) router.replace(`/add-email?next=${encodeURIComponent(next)}`);
  }, [isLoading, user, next, router]);

  if (isLoading) return <Spinner label="Checking your account…" />;

  const resend = async () => {
    if (!user?.email) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authClient.sendVerificationEmail({ email: user.email, callbackURL: `/verify-email?verified=1&next=${encodeURIComponent(next)}` });
      if (res.error?.status === 429) setMsg({ tone: 'error', text: TOO_MANY });
      else if (res.error) setMsg({ tone: 'error', text: 'The email could not be sent. Please try again in a moment.' });
      else setMsg({ tone: 'success', text: `We sent a new link to ${user.email}. It expires in 1 hour.` });
    } catch {
      setMsg({ tone: 'error', text: 'Could not reach the server. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    // not signed in: show the result of clicking the link
    return (
      <div className="space-y-4">
        {linkError ? (
          <Notice tone="error">This confirmation link is invalid, has expired or was already used. Log in to get a new one.</Notice>
        ) : justVerified ? (
          <Notice tone="success">Your email is confirmed. You can now log in.</Notice>
        ) : (
          <Notice tone="info">Log in to confirm your email.</Notice>
        )}
        <Link
          href={`/login?tab=login${next !== '/editor' ? `&next=${encodeURIComponent(next)}` : ''}`}
          className="w-full h-12 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[15px] font-semibold flex items-center justify-center"
        >
          Log in
        </Link>
      </div>
    );
  }

  if (user.emailVerified || !user.hasEmail) return <Spinner label="Redirecting…" />;

  return (
    <div className="space-y-4">
      {linkError && <Notice tone="error">That link is invalid, has expired or was already used. Send a new one below.</Notice>}
      <p className="text-[15px] text-slate-600 dark:text-slate-300">
        We sent a confirmation link to <strong className="break-all">{user.email}</strong>. Open it to start using StampDraw.
      </p>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <PrimaryButton type="button" busy={busy} busyText="Sending…" onClick={resend}>
        Send the link again
      </PrimaryButton>
      <div className="flex items-center justify-between text-[13px]">
        <Link href={`/add-email?next=${encodeURIComponent(next)}`} className="font-semibold text-[#1a47b0] dark:text-blue-300 hover:underline">
          Use a different email
        </Link>
        <button type="button" onClick={() => logout().then(() => router.replace('/login?tab=login'))} className="text-slate-500 hover:underline cursor-pointer">
          Log out
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthPage>
      <Title>Confirm your email</Title>
      <div className="mt-4">
        <Suspense fallback={<Spinner label="Loading…" />}>
          <VerifyEmail />
        </Suspense>
      </div>
    </AuthPage>
  );
}

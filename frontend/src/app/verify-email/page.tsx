'use client';

import React, { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { safeNext } from '../../lib/auth-client';
import { useAuth } from '../../context/AuthContext';
import { AuthPage, Title, Notice, Spinner } from '../../components/auth/AuthUi';

function VerifyEmail() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, isLoading } = useAuth();
  const next = safeNext(params.get('next'));
  const justVerified = params.get('verified') === '1';
  const linkError = params.get('error');

  useEffect(() => {
    // No email confirmation step any more: a signed-in user always carries on.
    if (!isLoading && user) router.replace(next);
  }, [isLoading, user, next, router]);

  if (isLoading) return <Spinner label="Checking your account…" />;

  if (!user) {
    // not signed in: show the result of clicking the link
    return (
      <div className="space-y-4">
        {linkError ? (
          <Notice tone="error">This link is invalid, has expired or was already used. You can still log in as usual.</Notice>
        ) : justVerified ? (
          <Notice tone="success">Your email is confirmed. You can now log in.</Notice>
        ) : (
          <Notice tone="info">Log in to continue.</Notice>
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

  return <Spinner label="Redirecting…" />;
}

export default function VerifyEmailPage() {
  return (
    <AuthPage>
      <Title>Log in to continue</Title>
      <div className="mt-4">
        <Suspense fallback={<Spinner label="Loading…" />}>
          <VerifyEmail />
        </Suspense>
      </div>
    </AuthPage>
  );
}

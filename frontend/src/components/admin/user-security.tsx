'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, KeyRound, LogOut, Mail, Power, ShieldAlert, Smartphone, Monitor } from 'lucide-react';
import { useAdmin, useToast } from '@/components/admin/AdminProviders';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Modal, Pagination, Skeleton, Tabs, Textarea, fmtDate } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';

const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const RESULT: Record<string, { label: string; tone: 'green' | 'red' | 'amber' | 'gray' }> = {
  success: { label: 'Success', tone: 'green' },
  wrong_password: { label: 'Wrong password', tone: 'red' },
  unknown_account: { label: 'Unknown account', tone: 'red' },
  rate_limited: { label: 'Too many tries', tone: 'amber' },
  disabled: { label: 'Disabled account', tone: 'amber' },
  error: { label: 'Failed', tone: 'red' },
};
const METHOD: Record<string, string> = { email: 'Email', username: 'Username', mobile: 'Mobile', sign_up: 'New account', sign_out: 'Sign-out', password_reset: 'Password reset' };
export const ResultBadge = ({ result }: { result: string }) => <Badge tone={RESULT[result]?.tone || 'gray'}>{RESULT[result]?.label || result}</Badge>;
export const methodLabel = (m: string) => METHOD[m] || m;

/** a paged list from the admin API (fetched when shown) */
function usePagedAdmin<T>(path: string | null) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: T[]; page: number; pages: number; total: number; pageSize: number; [k: string]: any } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    setError(null);
    adminFetch(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=15`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path, page]);
  return { data, error, setPage };
}

/* ───────────── admin (not super admin): the basics only ───────────── */
export function BasicUserView({ user, reload }: { user: any; reload: () => void }) {
  const toast = useToast();
  const { can } = useAdmin();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast(done);
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const active = user.status === 'ACTIVE';
  return (
    <div className="space-y-5 max-w-2xl">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-semibold text-adm-muted hover:text-adm-ink">
        <ArrowLeft className="w-4 h-4" /> All users
      </Link>
      <Card title={user.name}>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <dt className="text-adm-muted">Username</dt>
            <dd className="font-medium">{user.username ? `@${user.username}` : '—'}</dd>
          </div>
          <div>
            <dt className="text-adm-muted">Email</dt>
            <dd className="font-medium break-all">{user.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-adm-muted">Status</dt>
            <dd>
              <Badge tone={active ? 'green' : 'gray'}>{active ? 'Active' : 'Disabled'}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-adm-muted">Joined</dt>
            <dd className="font-medium">{fmtDate(user.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-adm-muted">Last login</dt>
            <dd className="font-medium">{user.lastLoginAt ? fmtDate(user.lastLoginAt, true) : 'Not yet'}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          {can('users.status') && (
            <Button
              variant="secondary"
              icon={<Power className="w-4 h-4" />}
              disabled={busy}
              onClick={() => run(() => adminFetch(`/users/${user.id}/status`, { method: 'PATCH', json: { status: active ? 'INACTIVE' : 'ACTIVE' } }), active ? 'Account disabled and signed out' : 'Account enabled')}
            >
              {active ? 'Disable account' : 'Enable account'}
            </Button>
          )}
          {can('users.sessions') && (
            <Button variant="secondary" icon={<LogOut className="w-4 h-4" />} disabled={busy} onClick={() => run(() => adminFetch(`/users/${user.id}/revoke-sessions`, { method: 'POST' }), 'Signed out on every device')}>
              Sign out everywhere
            </Button>
          )}
        </div>
      </Card>
      <p className="text-sm text-adm-muted">Your role shows the basic details only. A super admin can see designs, downloads and login activity.</p>
    </div>
  );
}

/* ───────────── super admin: security actions and "view as user" ───────────── */
export function SecurityPanel({ user, onChanged }: { user: any; onChanged: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const { can } = useAdmin();
  const [modal, setModal] = useState<null | 'force' | 'viewas'>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!can('users.security') && !can('viewas') && !can('users.sessions')) return null;

  const call = async (fn: () => Promise<any>, done: (r: any) => string) => {
    setBusy(true);
    try {
      const r = await fn();
      toast(done(r));
      setModal(null);
      setReason('');
      onChanged();
      return r;
    } catch (e: any) {
      toast(e.message, 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Security and support">
      <div className="flex flex-wrap gap-2">
        {can('users.security') && (
          <Button
            variant="secondary"
            icon={<Mail className="w-4 h-4" />}
            disabled={busy || !user.email}
            title={user.email ? 'Email a link to choose a new password' : 'This account has no email address'}
            onClick={() => call(() => adminFetch(`/users/${user.id}/send-reset-link`, { method: 'POST' }), () => 'Reset link sent to the account’s email')}
          >
            Send reset link
          </Button>
        )}
        {can('users.security') && (
          <Button variant="secondary" icon={<KeyRound className="w-4 h-4" />} disabled={busy} onClick={() => setModal('force')}>
            Ask for a new password
          </Button>
        )}
        {can('users.sessions') && (
          <Button variant="secondary" icon={<LogOut className="w-4 h-4" />} disabled={busy} onClick={() => call(() => adminFetch(`/users/${user.id}/revoke-sessions`, { method: 'POST' }), (r) => `Signed out on ${r.signedOut} device(s)`)}>
            Sign out everywhere
          </Button>
        )}
        {can('viewas') && (
          <Button icon={<Eye className="w-4 h-4" />} disabled={busy} onClick={() => setModal('viewas')}>
            View as user
          </Button>
        )}
      </div>
      <p className="mt-3 text-xs text-adm-muted">Every look at this account and every action here is written to the audit log.</p>

      <Modal
        open={modal !== null}
        onClose={() => !busy && setModal(null)}
        title={modal === 'viewas' ? 'View as user (read-only)' : 'Ask for a new password'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              loading={busy}
              disabled={modal === 'viewas' ? reason.trim().length < 10 : false}
              onClick={async () => {
                if (modal === 'force') {
                  await call(() => adminFetch(`/users/${user.id}/force-password-change`, { method: 'POST', json: { reason } }), () => 'The user must choose a new password at the next login');
                } else {
                  const r = await call(() => adminFetch('/view-as', { method: 'POST', json: { userId: user.id, reason } }), () => 'Read-only view started (15 minutes)');
                  if (r?.grant?.id) router.push(`/admin/view-as/${r.grant.id}`);
                }
              }}
            >
              {modal === 'viewas' ? 'Start read-only view' : 'Sign out and ask'}
            </Button>
          </>
        }
      >
        {modal === 'viewas' ? (
          <div className="space-y-3 text-sm">
            <p>You will see this account’s designs, templates, downloads and favourites as they see them — nothing can be changed. The view ends after 15 minutes.</p>
            <Field label="Why do you need this? (kept in the audit log)" hint="At least 10 characters, e.g. a support ticket number">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} autoFocus />
            </Field>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p>The account is signed out on every device and must choose a new password at the next login.</p>
            <Field label="Reason (optional, kept in the audit log)">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
            </Field>
          </div>
        )}
      </Modal>
    </Card>
  );
}

/* ───────────── super admin: logins, devices, AI use, storage ───────────── */
type InsightTab = 'logins' | 'sessions' | 'ai' | 'storage';
export function UserInsights({ userId }: { userId: string }) {
  const [tab, setTab] = useState<InsightTab>('logins');
  const logins = usePagedAdmin<any>(tab === 'logins' ? `/users/${userId}/logins` : null);
  const ai = usePagedAdmin<any>(tab === 'ai' ? `/users/${userId}/ai-usage` : null);
  const [sessions, setSessions] = useState<any[] | null>(null);
  const [storage, setStorage] = useState<any>(null);
  useEffect(() => {
    if (tab === 'sessions') adminFetch(`/users/${userId}/sessions`).then((r) => setSessions(r.items)).catch(() => setSessions([]));
    if (tab === 'storage') adminFetch(`/users/${userId}/storage`).then((r) => setStorage(r.storage)).catch(() => setStorage(null));
  }, [tab, userId]);

  return (
    <Card padded={false}>
      <div className="px-4">
        <Tabs<InsightTab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'logins', label: 'Logins' },
            { value: 'sessions', label: 'Devices' },
            { value: 'ai', label: 'AI use' },
            { value: 'storage', label: 'Storage' },
          ]}
        />
      </div>
      <div className="p-4">
        {tab === 'logins' &&
          (logins.error ? (
            <ErrorState message={logins.error} />
          ) : !logins.data ? (
            <Skeleton className="h-40" />
          ) : !logins.data.items.length ? (
            <EmptyState title="No logins in the last 90 days" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-adm-muted">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Result</th>
                      <th className="py-2 pr-3">Method</th>
                      <th className="py-2 pr-3">IP</th>
                      <th className="py-2 pr-3">Device / browser</th>
                      <th className="py-2 pr-3">Approx. location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-adm-line">
                    {logins.data.items.map((e: any) => (
                      <tr key={e.id}>
                        <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(e.at, true)}</td>
                        <td className="py-2 pr-3">
                          <ResultBadge result={e.result} />
                        </td>
                        <td className="py-2 pr-3">{methodLabel(e.method)}</td>
                        <td className="py-2 pr-3 font-mono text-xs">{e.ip || '—'}</td>
                        <td className="py-2 pr-3">{[e.device, e.browser, e.os].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="py-2 pr-3">{e.location || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={logins.data.page} pages={logins.data.pages} total={logins.data.total} pageSize={logins.data.pageSize} onPage={logins.setPage} />
            </>
          ))}
        {tab === 'sessions' &&
          (!sessions ? (
            <Skeleton className="h-28" />
          ) : !sessions.length ? (
            <EmptyState title="Not signed in anywhere" />
          ) : (
            <ul className="divide-y divide-adm-line text-sm">
              {sessions.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center gap-3">
                  {s.device === 'Mobile' ? <Smartphone className="w-4 h-4 text-adm-muted" /> : <Monitor className="w-4 h-4 text-adm-muted" />}
                  <span className="flex-1">{[s.browser, s.os].filter(Boolean).join(' on ') || 'Unknown device'}</span>
                  <span className="text-adm-muted">since {fmtDate(s.signedInAt, true)}</span>
                  <span className="font-mono text-xs text-adm-muted">{s.ip || ''}</span>
                </li>
              ))}
            </ul>
          ))}
        {tab === 'ai' &&
          (ai.error ? (
            <ErrorState message={ai.error} />
          ) : !ai.data ? (
            <Skeleton className="h-32" />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 mb-4 text-sm">
                <div className="rounded-xl bg-adm-bg p-3">
                  <p className="text-adm-muted">Last 24 hours</p>
                  <p className="text-xl font-bold">{ai.data.totals.last24h}</p>
                </div>
                <div className="rounded-xl bg-adm-bg p-3">
                  <p className="text-adm-muted">Last 30 days</p>
                  <p className="text-xl font-bold">{ai.data.totals.last30d}</p>
                </div>
                <div className="rounded-xl bg-adm-bg p-3">
                  <p className="text-adm-muted">Daily limit</p>
                  <p className="text-xl font-bold">{ai.data.totals.dailyLimit ?? 'Default'}</p>
                </div>
              </div>
              <AiLimitControl userId={userId} current={ai.data.totals.dailyLimit} />
              {!ai.data.items.length ? (
                <EmptyState title="No AI requests yet" />
              ) : (
                <>
                  <ul className="divide-y divide-adm-line text-sm">
                    {ai.data.items.map((r: any) => (
                      <li key={r.id} className="py-2 flex flex-wrap gap-3">
                        <span className="w-40">{fmtDate(r.at, true)}</span>
                        <span className="w-20">{r.kind}</span>
                        <Badge tone={r.status === 'ok' ? 'green' : r.status === 'limited' ? 'amber' : 'red'}>{r.status}</Badge>
                        <span className="text-adm-muted">{r.ms ? `${(r.ms / 1000).toFixed(1)} s` : ''}</span>
                      </li>
                    ))}
                  </ul>
                  <Pagination page={ai.data.page} pages={ai.data.pages} total={ai.data.total} pageSize={ai.data.pageSize} onPage={ai.setPage} />
                </>
              )}
            </>
          ))}
        {tab === 'storage' &&
          (!storage ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-adm-bg p-3">
                <p className="text-adm-muted">Designs</p>
                <p className="text-lg font-bold">
                  {storage.designs.count} · {bytes(storage.designs.bytes)}
                </p>
              </div>
              <div className="rounded-xl bg-adm-bg p-3">
                <p className="text-adm-muted">Templates</p>
                <p className="text-lg font-bold">
                  {storage.templates.count} · {bytes(storage.templates.bytes)}
                </p>
              </div>
              <div className="rounded-xl bg-adm-bg p-3">
                <p className="text-adm-muted">Total</p>
                <p className="text-lg font-bold">{bytes(storage.totalBytes)}</p>
              </div>
            </div>
          ))}
      </div>
    </Card>
  );
}

/** this account's own AI limit (empty = the platform limit) — super admin, audited */
function AiLimitControl({ userId, current }: { userId: string; current: number | null }) {
  const { can } = useAdmin();
  const toast = useToast();
  const [value, setValue] = useState(current === null ? '' : String(current));
  const [busy, setBusy] = useState(false);
  if (!can('limits.manage')) return null;
  const save = async (v: string) => {
    setBusy(true);
    try {
      await adminFetch(`/users/${userId}/ai-limit`, { method: 'PATCH', json: { aiDailyLimit: v === '' ? null : Number(v) } });
      setValue(v);
      toast(v === '' ? 'This account now uses the platform AI limit' : `AI limit set to ${v} per day`);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-4 flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-adm-muted">AI requests per day for this account</span>
        <input type="number" min={0} max={10000} value={value} placeholder="Platform default" onChange={(e) => setValue(e.target.value)} className="h-10 w-44 rounded-xl border border-adm-line px-3" />
      </label>
      <Button size="sm" loading={busy} onClick={() => save(value)}>
        Save
      </Button>
      <Button size="sm" variant="secondary" disabled={busy || value === ''} onClick={() => save('')}>
        Use platform limit
      </Button>
    </div>
  );
}

export const _icons = { ShieldAlert };

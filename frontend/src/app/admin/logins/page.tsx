'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Card, EmptyState, ErrorState, PageHeader, Pagination, Select, TableSkeleton, fmtDate } from '@/components/admin/ui';
import { ResultBadge, methodLabel } from '@/components/admin/user-security';
import { qs } from '@/lib/admin-api';

/** Login activity of every account (super admin). Kept 90 days; location is approximate. */
export default function LoginActivityPage() {
  const [result, setResult] = useState('');
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAdminData<any>(`/logins${qs({ result, method, page, pageSize: 30 })}`);

  return (
    <div className="space-y-6">
      <PageHeader title="Login activity" subtitle="Every login, failed attempt, sign-out and password reset of the last 90 days. Locations are approximate." />
      {data?.summary && (
        <div className="grid grid-cols-2 gap-4 max-w-xl">
          <div className="adm-card p-4">
            <p className="text-xs text-adm-muted font-medium">Successful logins (24 h)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{data.summary.successLast24h}</p>
          </div>
          <div className="adm-card p-4">
            <p className="text-xs text-adm-muted font-medium">Failed attempts (24 h)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{data.summary.failedLast24h}</p>
          </div>
        </div>
      )}
      <Card padded={false}>
        <div className="flex flex-wrap gap-3 p-4 border-b border-adm-line">
          <Select value={result} onChange={(e) => { setResult(e.target.value); setPage(1); }} aria-label="Result" className="w-56">
            <option value="">All results</option>
            <option value="success">Success</option>
            <option value="wrong_password">Wrong password</option>
            <option value="unknown_account">Unknown account</option>
            <option value="rate_limited">Too many tries</option>
            <option value="disabled">Disabled account</option>
            <option value="error">Failed</option>
          </Select>
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} aria-label="Method" className="w-56">
            <option value="">All methods</option>
            <option value="email">Email</option>
            <option value="username">Username</option>
            <option value="mobile">Mobile number</option>
            <option value="sign_up">New account</option>
            <option value="sign_out">Sign-out</option>
            <option value="password_reset">Password reset</option>
          </Select>
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={8} cols={6} />
        ) : !data.items.length ? (
          <EmptyState title="No login activity matches" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-adm-muted border-b border-adm-line">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">IP</th>
                    <th className="px-4 py-3">Device / browser</th>
                    <th className="px-4 py-3">Approx. location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-adm-line">
                  {data.items.map((e: any) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(e.at, true)}</td>
                      <td className="px-4 py-2.5">
                        {e.userId ? (
                          <Link href={`/admin/users/${e.userId}`} className="font-medium text-adm-brand hover:underline">
                            {e.userName}
                          </Link>
                        ) : (
                          <span className="text-adm-muted">No matching account</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <ResultBadge result={e.result} />
                      </td>
                      <td className="px-4 py-2.5">{methodLabel(e.method)}</td>
                      <td className="px-4 py-2.5 font-mono text-xs">{e.ip || '—'}</td>
                      <td className="px-4 py-2.5">{[e.device, e.browser, e.os].filter(Boolean).join(' · ') || '—'}</td>
                      <td className="px-4 py-2.5">{e.location || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4">
              <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} onPage={setPage} />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

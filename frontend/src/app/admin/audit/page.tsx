'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Pagination, Select, TableSkeleton, fmtDate } from '@/components/admin/ui';
import { qs } from '@/lib/admin-api';

const LABELS: Record<string, string> = {
  'user.view': 'Opened account details',
  'user.designs.view': 'Viewed designs',
  'user.templates.view': 'Viewed templates',
  'user.exports.view': 'Viewed downloads',
  'user.favourites.view': 'Viewed favourites',
  'user.ai.view': 'Viewed AI use',
  'user.storage.view': 'Viewed storage',
  'user.logins.view': 'Viewed login history',
  'user.sessions.view': 'Viewed devices',
  'user.enable': 'Enabled account',
  'user.disable': 'Disabled account',
  'user.revoke_sessions': 'Signed out everywhere',
  'user.send_reset_link': 'Sent reset link',
  'user.force_password_change': 'Asked for a new password',
  'logins.view': 'Viewed login activity',
  'limits.update': 'Changed usage limits',
  'viewas.start': 'Started “view as user”',
  'viewas.end': 'Ended “view as user”',
  'viewas.designs': 'View as user: designs',
  'viewas.templates': 'View as user: templates',
  'viewas.exports': 'View as user: downloads',
  'viewas.favourites': 'View as user: favourites',
};

/** Who did what in the admin dashboard — including every super-admin look at a user's data. */
export default function AuditLogPage() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAdminData<any>(`/audit${qs({ action, page, pageSize: 30 })}`);
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" subtitle="Every admin action and every look at a user’s data. Entries cannot be changed or deleted." />
      <Card padded={false}>
        <div className="flex flex-wrap gap-3 p-4 border-b border-adm-line">
          <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Action" className="w-64">
            <option value="">All actions</option>
            <option value="user.">Account views and actions</option>
            <option value="viewas.">View as user</option>
            <option value="logins.">Login activity views</option>
            <option value="limits.">Usage limits</option>
          </Select>
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={8} cols={5} />
        ) : !data.items.length ? (
          <EmptyState title="Nothing logged yet" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-adm-muted border-b border-adm-line">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-adm-line">
                  {data.items.map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(r.at, true)}</td>
                      <td className="px-4 py-2.5">
                        {r.actorName} <Badge tone="gray">{String(r.actorRole).replace('_', ' ').toLowerCase()}</Badge>
                      </td>
                      <td className="px-4 py-2.5">{LABELS[r.action] || r.action}</td>
                      <td className="px-4 py-2.5">
                        {r.targetUserId ? (
                          <Link href={`/admin/users/${r.targetUserId}`} className="text-adm-brand hover:underline">
                            {r.targetName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-2.5 max-w-xs truncate" title={r.reason || ''}>
                        {r.reason || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{r.ip || '—'}</td>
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

'use client';

import React from 'react';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Badge, Button, Card, ErrorState, PageHeader, Skeleton, fmtDate } from '@/components/admin/ui';

const dur = (s: number) => {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return [d && `${d} d`, h && `${h} h`, `${m} min`].filter(Boolean).join(' ');
};

/** Health of the server and its services (super admin). Shows yes / no and numbers only — no secrets. */
export default function SystemStatusPage() {
  const { data, error, loading, reload } = useAdminData<any>('/system/status');
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;
  const s = data.status;
  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-adm-muted">{label}</span>
      <span className="font-medium text-right">{children}</span>
    </div>
  );
  const ok = (v: boolean, yes = 'OK', no = 'Problem') => <Badge tone={v ? 'green' : 'red'}>{v ? yes : no}</Badge>;
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="System status"
        subtitle="Health of the StampDraw server and its services."
        actions={
          <Button variant="secondary" onClick={reload} loading={loading}>
            Refresh
          </Button>
        }
      />
      <div className="grid md:grid-cols-2 gap-5">
        <Card title="Services">
          <div className="divide-y divide-adm-line">
            <Row label="Database">
              {ok(s.database.ok)} {s.database.ms !== null && <span className="ml-2 text-adm-muted">{s.database.ms} ms</span>}
            </Row>
            <Row label="Designs are stored in">{s.contentStore === 'postgresql' ? 'PostgreSQL' : 'db.json (not migrated yet)'}</Row>
            <Row label="Email">
              {s.email.mode} {ok(s.email.configured, 'Set up', 'Not set up')}
            </Row>
            <Row label="AI design help">{ok(s.ai.configured, 'Set up', 'Not set up')}</Row>
            <Row label="Login rate limits">{ok(s.rateLimits, 'On', 'Off (development)')}</Row>
          </div>
        </Card>
        <Card title="Server">
          <div className="divide-y divide-adm-line">
            <Row label="Version">{s.version || '—'}</Row>
            <Row label="Environment">{s.environment}</Row>
            <Row label="Node.js">{s.node}</Row>
            <Row label="Running for">{dur(s.uptimeSeconds)}</Row>
            <Row label="Memory">{s.memoryMb} MB</Row>
            <Row label="Daily cleanup">{s.maintenance.lastRunAt ? `${fmtDate(s.maintenance.lastRunAt, true)} — ${s.maintenance.lastResult}` : s.maintenance.lastResult}</Row>
          </div>
        </Card>
        <Card title="Numbers" className="md:col-span-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            {[
              ['Login accounts', s.counts.accounts],
              ['Signed-in sessions', s.counts.activeSessions],
              ['Saved designs', s.counts.designs],
              ['Login records (90 days)', s.counts.loginEvents90d],
              ['Audit log entries', s.counts.auditEntries],
              ['AI requests (24 h)', s.counts.aiRequests24h],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-xl bg-adm-bg p-3">
                <p className="text-adm-muted">{label}</p>
                <p className="text-xl font-bold tabular-nums">{value ?? '—'}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Segmented, Select, TableSkeleton, cx } from '@/components/admin/ui';
import { ACTIVITY_TYPES, ActivityRow } from '@/components/admin/activity-meta';
import { DateRangeFilter, RangeValue, rangeQuery } from '@/components/admin/widgets';
import { qs } from '@/lib/admin-api';

export default function ActivityPage() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [scope, setScope] = useState<'platform' | 'admin' | 'all'>('platform');
  const [range, setRange] = useState<RangeValue | null>(null);
  const [page, setPage] = useState(1);
  const path = `/activities${qs({ q, type, scope: scope === 'all' ? '' : scope, page, pageSize: 30 })}${range ? `&${rangeQuery(range)}` : ''}`;
  const { data, error, loading, reload } = useAdminData<any>(path.includes('?') ? path : path.replace('&', '?'));

  return (
    <div className="space-y-6">
      <PageHeader title="Activity Logs" subtitle="Every recorded event on the platform, newest first." />
      <Card padded={false}>
        <div className="flex flex-col gap-3 p-4 border-b border-adm-line">
          <div className="flex flex-col lg:flex-row gap-3">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by user, email or description" className="lg:w-80" />
            <Segmented
              value={scope}
              onChange={(v) => { setScope(v); setType('all'); setPage(1); }}
              options={[
                { value: 'platform', label: 'User activity' },
                { value: 'admin', label: 'Admin actions' },
                { value: 'all', label: 'Everything' },
              ]}
            />
            <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="lg:w-56 lg:ml-auto" aria-label="Activity type">
              <option value="all">All activity types</option>
              {Object.entries(ACTIVITY_TYPES)
                .filter(([k]) => (scope === 'admin' ? k === 'admin.action' : scope === 'platform' ? k !== 'admin.action' : true))
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label} {data?.types?.[k] ? `(${data.types[k]})` : ''}
                  </option>
                ))}
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {range ? (
              <>
                <DateRangeFilter value={range} onChange={(r) => { setRange(r); setPage(1); }} />
                <button className="text-xs font-semibold text-adm-muted hover:text-adm-ink" onClick={() => setRange(null)}>
                  Clear dates
                </button>
              </>
            ) : (
              <button className="text-xs font-semibold text-adm-brand hover:underline" onClick={() => setRange({ range: '7d' })}>
                + Filter by date
              </button>
            )}
          </div>
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={10} cols={3} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={<Activity className="w-6 h-6" />} title="No activity found" text={data.trackingSince ? 'Try a different filter.' : 'Events are recorded from now on: registrations, sign-ins, stamps, saves, template use and blog publishing.'} />
        ) : (
          <div className={cx('px-5 pb-4 transition-opacity', loading && 'opacity-60')}>
            <div className="divide-y divide-adm-line">
              {data.items.map((a: any) => (
                <div key={a.id} className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <ActivityRow a={a} />
                  </div>
                  <span className="hidden md:block text-[11px] text-adm-faint pt-4 whitespace-nowrap tabular-nums">
                    {new Date(a.createdAt).toLocaleString('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}

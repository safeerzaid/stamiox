'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { UserPlus, UserCheck, Stamp, Bookmark, MousePointerClick, Info } from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Card, ErrorState, PageHeader, Skeleton, StatCard, Table, Td, Th, fmtNum, titleCase } from '@/components/admin/ui';
import { BarList, DateRangeFilter, RANGE_LABEL, RangeValue, rangeQuery } from '@/components/admin/widgets';
import { BLOG_POSTS } from '@/data/blogs';

const TrendArea = dynamic(() => import('@/components/admin/charts').then((m) => m.TrendArea), { ssr: false, loading: () => <Skeleton className="h-[220px]" /> });
const TrendBars = dynamic(() => import('@/components/admin/charts').then((m) => m.TrendBars), { ssr: false, loading: () => <Skeleton className="h-[220px]" /> });

export default function AnalyticsPage() {
  const [range, setRange] = useState<RangeValue>({ range: '30d' });
  const { data, error, loading, reload } = useAdminData<any>(`/analytics?${rangeQuery(range)}`, []);
  const label = RANGE_LABEL[range.range];
  const total = (k: string) => (data ? data.series.reduce((s: number, p: any) => s + p[k], 0) : 0);
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" subtitle="Growth and engagement, calculated from live platform records." actions={<DateRangeFilter value={range} onChange={setRange} />} />

      {error && !data ? (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="New registrations" value={fmtNum(total('users'))} icon={<UserPlus className="w-5 h-5" />} tone="navy" loading={!data} hint={label} />
            <StatCard label="Active users" value={fmtNum(data?.metrics.activeUsers.value)} growth={data?.metrics.activeUsers.growth} icon={<UserCheck className="w-5 h-5" />} tone="pink" loading={!data} hint="vs previous period" />
            <StatCard label="Stamps created" value={fmtNum(total('stamps'))} growth={data?.metrics.createdStamps.growth} icon={<Stamp className="w-5 h-5" />} tone="blue" loading={!data} hint="vs previous period" />
            <StatCard label="Stamps saved" value={fmtNum(total('saves'))} growth={data?.metrics.savedStamps.growth} icon={<Bookmark className="w-5 h-5" />} tone="lilac" loading={!data} hint="vs previous period" />
            <StatCard label="Template uses" value={fmtNum(total('templateUses'))} icon={<MousePointerClick className="w-5 h-5" />} tone="mint" loading={!data} hint={label} />
          </div>

          {data?.trackingSince !== undefined && (
            <div className="flex items-start gap-3 rounded-2xl bg-adm-brand-50 border border-[#d4e0ff] px-4 py-3 text-[13px] text-adm-blue-ink">
              <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>
                Registrations and stamps come from their creation dates. Active users, saves and template uses are recorded as they happen
                {data.trackingSince ? ` — tracking started ${new Date(data.trackingSince).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })}` : ' — no events recorded yet'}.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="User registrations">{data ? <TrendArea data={data.series} dataKey="users" unit="new users" height={220} /> : <Skeleton className="h-[220px]" />}</Card>
            <Card title="Active users">{data ? <TrendArea data={data.series} dataKey="activeUsers" unit="active users" height={220} /> : <Skeleton className="h-[220px]" />}</Card>
            <Card title="Stamps created">{data ? <TrendBars data={data.series} dataKey="stamps" unit="stamps" /> : <Skeleton className="h-[220px]" />}</Card>
            <Card title="Stamps saved">{data ? <TrendBars data={data.series} dataKey="saves" unit="saves" /> : <Skeleton className="h-[220px]" />}</Card>
            <Card title="Exports" className="lg:col-span-2">{data ? <TrendBars data={data.series} dataKey="exports" unit="exports" /> : <Skeleton className="h-[220px]" />}</Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Daily · weekly · monthly active">
              {data ? (
                <BarList
                  unit="users"
                  rows={[
                    { key: 'd', label: 'Daily active (24h)', value: data.activeCounts.daily },
                    { key: 'w', label: 'Weekly active (7 days)', value: data.activeCounts.weekly },
                    { key: 'm', label: 'Monthly active (30 days)', value: data.activeCounts.monthly },
                  ]}
                />
              ) : (
                <Skeleton className="h-32" />
              )}
            </Card>
            <Card title="Most popular templates">
              {data ? (
                <BarList unit="uses" empty="No template activity yet" rows={data.topTemplates.map((t: any) => ({ key: t.id, label: t.title, value: t.uses + t.saves }))} />
              ) : (
                <Skeleton className="h-32" />
              )}
              <p className="text-[11px] text-adm-faint mt-3">Uses (opened or customized) + saves, all time.</p>
            </Card>
            <Card title="Blog performance">
              {data ? (
                <BarList unit="views" empty="No article views yet" rows={data.topBlogs.map((b: any) => ({ key: b.slug, label: b.title || BLOG_POSTS.find((p) => p.slug === b.slug)?.title || b.slug, value: b.views }))} />
              ) : (
                <Skeleton className="h-32" />
              )}
            </Card>
            <Card title="Exports by type">
              {data ? (
                <BarList
                  unit="exports"
                  empty="No exports yet"
                  rows={Object.entries(data.exportsByFormat as Record<string, number>)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => ({ key: k, label: k.replace('a4-', 'A4 sheet ').toUpperCase(), value: v }))}
                />
              ) : (
                <Skeleton className="h-32" />
              )}
            </Card>
            <Card title="Stamps by category">
              {data ? (
                <BarList
                  unit="stamps"
                  empty="No stamps yet"
                  rows={Object.entries(data.projectCategories as Record<string, number>)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => ({ key: k, label: titleCase(k), value: v }))}
                />
              ) : (
                <Skeleton className="h-32" />
              )}
            </Card>
            <Card title="Most active users">
              {data ? (
                <BarList unit="actions" empty="No user activity yet" rows={data.mostActiveUsers.map((u: any) => ({ key: u.id, label: u.name, value: u.activities + u.stamps + u.saves }))} />
              ) : (
                <Skeleton className="h-32" />
              )}
              <p className="text-[11px] text-adm-faint mt-3">Stamps + saves + recorded actions in the period.</p>
            </Card>
          </div>

          <Card title="Data table" action={<button className="text-xs font-semibold text-adm-brand" onClick={() => setShowTable((s) => !s)}>{showTable ? 'Hide' : 'Show'} table</button>}>
            {showTable && data ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Period</Th>
                    <Th className="text-right">Registrations</Th>
                    <Th className="text-right">Active users</Th>
                    <Th className="text-right">Stamps created</Th>
                    <Th className="text-right">Saves</Th>
                    <Th className="text-right">Template uses</Th>
                    <Th className="text-right">Exports</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.series.map((r: any) => (
                    <tr key={r.key}>
                      <Td className="text-xs">{r.label}</Td>
                      <Td className="text-right tabular-nums">{r.users}</Td>
                      <Td className="text-right tabular-nums">{r.activeUsers}</Td>
                      <Td className="text-right tabular-nums">{r.stamps}</Td>
                      <Td className="text-right tabular-nums">{r.saves}</Td>
                      <Td className="text-right tabular-nums">{r.templateUses}</Td>
                      <Td className="text-right tabular-nums">{r.exports}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-adm-faint">{loading ? 'Loading…' : 'The exact numbers behind the charts, per day (or per month for long ranges).'}</p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

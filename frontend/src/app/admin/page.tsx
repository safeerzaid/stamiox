'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Users, UserPlus, Stamp, Download, ArrowRight, FilePlus2, LayoutTemplate, UserCog, ExternalLink, BarChart3, Sparkles } from 'lucide-react';
import { useAdmin, useAdminData } from '@/components/admin/AdminProviders';
import { Card, ErrorState, PageHeader, Segmented, Skeleton, StatCard, fmtNum, timeAgo } from '@/components/admin/ui';
import { DateRangeFilter, RANGE_LABEL, RangeValue, StampPreview, rangeQuery } from '@/components/admin/widgets';
import { ACTIVITY_TYPES } from '@/components/admin/activity-meta';

const TrendArea = dynamic(() => import('@/components/admin/charts').then((m) => m.TrendArea), { ssr: false, loading: () => <Skeleton className="h-[240px]" /> });

type Metric = 'users' | 'stamps' | 'exports';
const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'users', label: 'New users', unit: 'new users' },
  { value: 'stamps', label: 'Stamps created', unit: 'stamps' },
  { value: 'exports', label: 'Exports', unit: 'exports' },
];

/** Dashboard home — the few numbers that matter, shortcuts, and what's happening. Details live in Analytics. */
export default function DashboardPage() {
  const { admin, can } = useAdmin();
  const [range, setRange] = useState<RangeValue>({ range: '30d' });
  const [metric, setMetric] = useState<Metric>('users');
  const { data, error, loading, reload } = useAdminData<any>(`/analytics?${rangeQuery(range)}`, []);
  const m = data?.metrics;
  const rangeLabel = RANGE_LABEL[range.range];
  const busy = loading && !data;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const actions = [
    can('blogs.manage') && { href: '/admin/blogs/new', label: 'Write a blog post', icon: FilePlus2, tone: 'bg-adm-pink text-adm-pink-ink' },
    can('templates.manage') && { href: '/admin/templates', label: 'Manage templates', icon: LayoutTemplate, tone: 'bg-adm-lilac text-adm-lilac-ink' },
    can('users.view') && { href: '/admin/users', label: 'View users', icon: UserCog, tone: 'bg-adm-mint text-adm-mint-ink' },
    { href: '/', label: 'Open the website', icon: ExternalLink, tone: 'bg-adm-blue text-adm-blue-ink', external: true },
  ].filter(Boolean) as { href: string; label: string; icon: React.ElementType; tone: string; external?: boolean }[];

  return (
    <div className="space-y-6">
      <PageHeader title={`${greet}, ${admin?.name.split(' ')[0] || 'there'}`} subtitle="Here’s a quick look at StampDraw." actions={<DateRangeFilter value={range} onChange={setRange} />} />

      {error && !data ? (
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      ) : (
        <>
          {/* 1. four key numbers */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard label="Total users" icon={<Users className="w-5 h-5" />} tone="navy" loading={busy} value={fmtNum(m?.totalUsers.value)} hint={m ? `+${m.totalUsers.change} in ${rangeLabel}` : undefined} href="/admin/users" />
            <StatCard label="New users this month" icon={<UserPlus className="w-5 h-5" />} tone="mint" loading={busy} value={fmtNum(m?.newUsersThisMonth.value)} hint={m ? `${m.newUsersToday.value} today` : undefined} href="/admin/users" />
            <StatCard label="Stamps created" icon={<Stamp className="w-5 h-5" />} tone="pink" loading={busy} value={fmtNum(m?.createdStamps.value)} hint={m ? `+${m.createdStamps.change} in ${rangeLabel}` : undefined} href="/admin/stamps" />
            <StatCard
              label="Exports"
              icon={<Download className="w-5 h-5" />}
              tone="lilac"
              loading={busy}
              value={fmtNum(m?.exports.value)}
              hint={m ? (m.exports.atLimit ? `${m.exports.atLimit} user(s) at their limit` : `+${m.exports.change} in ${rangeLabel}`) : undefined}
              href={m?.exports.atLimit ? '/admin/users?exports=limit' : '/admin/analytics'}
            />
          </div>

          {/* 2. shortcuts */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {actions.map((a) => {
              const Icon = a.icon;
              const body = (
                <>
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${a.tone}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-sm font-semibold text-adm-ink flex-1">{a.label}</span>
                  <ArrowRight className="w-4 h-4 text-adm-faint group-hover:text-adm-brand group-hover:translate-x-0.5 transition" />
                </>
              );
              const cls = 'group adm-card adm-lift flex items-center gap-3 p-4 hover:border-adm-accent';
              return a.external ? (
                <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className={cls}>
                  {body}
                </a>
              ) : (
                <Link key={a.label} href={a.href} className={cls}>
                  {body}
                </Link>
              );
            })}
          </div>

          {/* 3. one simple chart */}
          <Card
            title="Growth"
            action={<Segmented<Metric> value={metric} onChange={setMetric} options={METRICS.map((x) => ({ value: x.value, label: x.label }))} />}
          >
            {busy ? (
              <Skeleton className="h-[240px]" />
            ) : (
              <>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-2xl font-bold tabular-nums">{fmtNum(data.series.reduce((s: number, p: any) => s + p[metric], 0))}</span>
                  <span className="text-xs text-adm-muted">
                    {METRICS.find((x) => x.value === metric)!.unit} · {rangeLabel}
                  </span>
                </div>
                <TrendArea data={data.series} dataKey={metric} unit={METRICS.find((x) => x.value === metric)!.unit} height={240} />
              </>
            )}
          </Card>

          {/* 4. what's happening — cards keep their own height (no stretched blank space) */}
          <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-4 items-start">
            <Card
              title="Recent activity"
              action={
                <Link href="/admin/activity" className="text-xs font-semibold text-adm-brand inline-flex items-center gap-1 hover:underline">
                  See all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            >
              {busy ? (
                <Skeleton className="h-40" />
              ) : data.recentActivity.length === 0 ? (
                <p className="text-sm text-adm-muted py-4">Nothing yet — sign-ups, new stamps and exports will show up here.</p>
              ) : (
                <ol className="relative">
                  {/* timeline line */}
                  <span aria-hidden className="absolute left-[15px] top-3 bottom-3 w-px bg-adm-line" />
                  {data.recentActivity.slice(0, 6).map((a: any) => {
                    const meta = ACTIVITY_TYPES[a.type] || ACTIVITY_TYPES['admin.action'];
                    const Icon = meta.icon;
                    const name = a.user?.name || 'Visitor';
                    // descriptions often start with the user's name — don't show it twice
                    const text = a.description.startsWith(name) ? a.description.slice(name.length).trim() : a.description;
                    return (
                      <li key={a.id} className="relative flex items-start gap-3 py-2">
                        <span className={`relative z-10 w-8 h-8 rounded-full ring-4 ring-white flex items-center justify-center flex-shrink-0 ${meta.tone}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1 pt-1">
                          <p className="text-[13px] text-adm-ink leading-snug">
                            {a.user && !a.user.isAdmin ? (
                              <Link href={`/admin/users/${a.user.id}`} className="font-semibold hover:text-adm-brand">
                                {name}
                              </Link>
                            ) : (
                              <span className="font-semibold">{name}</span>
                            )}{' '}
                            <span className="text-adm-muted">{text}</span>
                          </p>
                        </div>
                        <span className="pt-1 text-[11px] text-adm-faint whitespace-nowrap">{timeAgo(a.createdAt)}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>

            <Card
              title="Popular templates"
              action={
                <Link href="/admin/templates" className="text-xs font-semibold text-adm-brand inline-flex items-center gap-1 hover:underline">
                  All templates <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            >
              {busy ? (
                <Skeleton className="h-40" />
              ) : data.topTemplates.length === 0 ? (
                <div className="flex items-center gap-4 rounded-2xl bg-[#fafbfe] border border-dashed border-adm-line p-4">
                  <span className="w-11 h-11 rounded-xl bg-adm-brand-50 text-adm-brand flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-adm-ink">No template use yet</p>
                    <p className="text-xs text-adm-muted mt-0.5">Templates people open and save will rank here.</p>
                  </div>
                  <Link href="/admin/templates" className="text-xs font-semibold text-adm-brand whitespace-nowrap hover:underline">
                    Browse
                  </Link>
                </div>
              ) : (
                <ul className="space-y-1">
                  {data.topTemplates.slice(0, 5).map((t: any, i: number) => (
                    <li key={t.id}>
                      <Link href={`/admin/templates?open=${encodeURIComponent(t.id)}`} className="flex items-center gap-3 p-2 -mx-2 rounded-xl hover:bg-adm-bg">
                        <span className="w-6 text-center text-xs font-bold text-adm-faint">{i + 1}</span>
                        <span className="w-11 h-11 rounded-xl bg-[#fafbfe] border border-adm-line p-1 flex-shrink-0">
                          <StampPreview design={{ ...t, elements: t.defaultData.elements, inkColor: '#1a47b0' }} size={36} />
                        </span>
                        <span className="min-w-0 flex-1 text-[13px] font-semibold text-adm-ink truncate">{t.title}</span>
                        <span className="text-[11px] text-adm-muted whitespace-nowrap">{fmtNum(t.uses)} uses</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* 5. link to the detailed numbers */}
          <Link
            href="/admin/analytics"
            className="group relative overflow-hidden flex items-center gap-4 rounded-2xl px-5 py-4 text-white bg-[linear-gradient(110deg,#2f6bff_0%,#1a47b0_60%,#163c9a_100%)] shadow-[0_14px_30px_-18px_rgba(13,36,104,.8)]"
          >
            <span className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:22px_22px] pointer-events-none" />
            <span className="relative w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <BarChart3 className="w-5 h-5" />
            </span>
            <span className="relative flex-1 min-w-0">
              <span className="block text-sm font-bold">Want more detail?</span>
              <span className="block text-xs text-[#d5e0ff]">Active users, blog views, exports by type and more in Analytics.</span>
            </span>
            <span className="relative inline-flex items-center gap-1.5 text-sm font-semibold bg-white text-adm-brand rounded-xl px-3.5 py-2 group-hover:bg-[#eaf0ff] transition whitespace-nowrap">
              Open analytics <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </>
      )}
    </div>
  );
}

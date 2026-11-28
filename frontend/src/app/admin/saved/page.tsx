'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bookmark, Users, LayoutTemplate, CalendarClock, Info } from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminProviders';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  StatCard,
  Table,
  TableSkeleton,
  Td,
  Th,
  cx,
  fmtDate,
  fmtNum,
  timeAgo,
  titleCase,
} from '@/components/admin/ui';
import { StampPreview } from '@/components/admin/widgets';
import { qs } from '@/lib/admin-api';

export default function SavedStampsPage() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('savedAt');
  const [page, setPage] = useState(1);
  const [templateId, setTemplateId] = useState('');
  const stats = useAdminData<any>('/saved/stats');
  const list = useAdminData<any>(`/saved${qs({ q, sort, page, templateId, pageSize: 20 })}`);
  const s = stats.data?.stats;
  const focused = templateId ? stats.data?.mostSaved?.find((t: any) => t.id === templateId) : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Saved Stamps" subtitle="Stamp templates users have saved (starred) to their accounts." />

      <div className="flex items-start gap-3 rounded-2xl bg-adm-brand-50 border border-[#d4e0ff] px-4 py-3 text-[13px] text-adm-blue-ink">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <span>Saves are recorded for signed-in users. Favourites a visitor kept in their browser before signing in are added to their account the next time they sign in.</span>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total saves" value={fmtNum(s?.totalSaves)} icon={<Bookmark className="w-5 h-5" />} tone="navy" loading={!s} />
        <StatCard label="Different templates saved" value={fmtNum(s?.uniqueTemplates)} icon={<LayoutTemplate className="w-5 h-5" />} tone="lilac" loading={!s} />
        <StatCard label="Users who saved" value={fmtNum(s?.usersSaving)} icon={<Users className="w-5 h-5" />} tone="pink" loading={!s} />
        <StatCard label="Saves this week" value={fmtNum(s?.savesLast7Days)} icon={<CalendarClock className="w-5 h-5" />} tone="mint" loading={!s} />
      </div>

      <Card title="Most saved stamps">
        {stats.loading && !stats.data ? (
          <Skeleton className="h-48" />
        ) : !stats.data?.mostSaved?.length ? (
          <EmptyState icon={<Bookmark className="w-6 h-6" />} title="Nothing saved yet" text="When users star templates on the templates page, the most popular ones rank here." />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
            {stats.data.mostSaved.map((t: any, i: number) => (
              <button
                key={t.id}
                onClick={() => {
                  setTemplateId(templateId === t.id ? '' : t.id);
                  setPage(1);
                }}
                className={cx('relative rounded-2xl border p-3 text-left transition', templateId === t.id ? 'border-adm-accent bg-adm-brand-50' : 'border-adm-line bg-[#fafbfe] hover:border-adm-faint')}
              >
                <span className="absolute top-2 left-2 text-[10px] font-bold bg-adm-navy text-white rounded-md px-1.5">#{i + 1}</span>
                <StampPreview design={{ ...t, inkColor: '#1a47b0' }} size={80} className="pt-3" />
                <div className="text-[12px] font-semibold line-clamp-2 mt-2 min-h-[32px]">{t.title}</div>
                <div className="text-[11px] text-adm-muted mt-1">
                  <b className="text-adm-ink">{t.count}</b> user{t.count === 1 ? '' : 's'}
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card padded={false}>
        <div className="flex flex-col md:flex-row gap-3 p-4 border-b border-adm-line">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by template or user" className="md:w-80" />
          {focused && (
            <button onClick={() => setTemplateId('')} className="self-start md:self-center">
              <Badge tone="blue">Only “{focused.title}” ✕</Badge>
            </button>
          )}
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="md:w-52 md:ml-auto" aria-label="Sort">
            <option value="savedAt">Recently saved</option>
            <option value="popularity">Most saved templates</option>
            <option value="title">Template A–Z</option>
          </Select>
        </div>
        {list.error && !list.data ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <TableSkeleton />
        ) : list.data.items.length === 0 ? (
          <EmptyState title="No saved stamps" text={q || templateId ? 'Try a different search.' : 'Saves will appear here as users star templates.'} />
        ) : (
          <div className="px-4 pb-4">
            <Table>
              <thead>
                <tr>
                  <Th>Stamp</Th>
                  <Th>Saved by</Th>
                  <Th>Date saved</Th>
                  <Th className="text-right">Users who saved it</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((r: any) => (
                  <tr key={r.id} className="hover:bg-[#fafbfe]">
                    <Td>
                      <Link href={`/admin/templates?open=${encodeURIComponent(r.template.id)}`} className="flex items-center gap-3 min-w-[220px] group">
                        <div className="w-12 h-12 rounded-xl bg-[#fafbfe] border border-adm-line p-1 flex-shrink-0">
                          <StampPreview design={{ ...r.template, inkColor: '#1a47b0' }} size={40} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold truncate group-hover:text-adm-brand">{r.template.title}</div>
                          <div className="text-xs text-adm-faint">{titleCase(r.template.category || '—')}</div>
                        </div>
                      </Link>
                    </Td>
                    <Td>
                      <Link href={`/admin/users/${r.user.id}`} className="inline-flex items-center gap-2 hover:text-adm-brand">
                        <Avatar name={r.user.name} src={r.user.avatarUrl} size={26} />
                        <span className="font-medium">{r.user.name}</span>
                      </Link>
                    </Td>
                    <Td className="text-xs text-adm-muted whitespace-nowrap" title={fmtDate(r.savedAt, true)}>
                      {fmtDate(r.savedAt)} · {timeAgo(r.savedAt)}
                    </Td>
                    <Td className="text-right font-semibold tabular-nums">{r.totalSavesOfTemplate}</Td>
                    <Td>{r.template.published ? <Badge tone="green">In catalog</Badge> : <Badge>Unpublished</Badge>}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}

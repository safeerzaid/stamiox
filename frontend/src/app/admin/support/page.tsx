'use client';

import React, { useState } from 'react';
import { LifeBuoy, Lightbulb, ClipboardList, Mail, ChevronDown } from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminProviders';
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, Segmented, TableSkeleton, cx, fmtDate, timeAgo } from '@/components/admin/ui';

type Filter = 'all' | 'SUGGESTION' | 'REQUIREMENT';
const PAGE = 15;

/** Messages from the website's support form — a simple inbox: one row each, click to read. */
export default function SupportPage() {
  // the inbox is small, so load it once and filter here
  const { data, error, loading, reload } = useAdminData<any>('/support-tickets?pageSize=100');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const all: any[] = data?.items || [];
  const count = (t: Filter) => (t === 'all' ? all.length : all.filter((x) => x.type === t).length);
  const list = filter === 'all' ? all : all.filter((x) => x.type === filter);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE);

  return (
    <div className="space-y-6">
      <PageHeader title="Support Inbox" subtitle="Messages sent from the website’s support form." />

      <Card padded={false}>
        <div className="p-4 border-b border-adm-line">
          <Segmented<Filter>
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setPage(1);
              setOpenId(null);
            }}
            options={[
              { value: 'all', label: `All · ${count('all')}` },
              { value: 'SUGGESTION', label: `Suggestions · ${count('SUGGESTION')}` },
              { value: 'REQUIREMENT', label: `Requirements · ${count('REQUIREMENT')}` },
            ]}
          />
        </div>

        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={4} cols={3} />
        ) : list.length === 0 ? (
          <EmptyState icon={<LifeBuoy className="w-6 h-6" />} title="No messages" text="When visitors use the support form on the website, their messages arrive here." />
        ) : (
          <>
            <ul className="divide-y divide-adm-line">
              {shown.map((t) => {
                const isReq = t.type === 'REQUIREMENT';
                const Icon = isReq ? ClipboardList : Lightbulb;
                const open = openId === t.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : t.id)}
                      aria-expanded={open}
                      className={cx('w-full flex items-center gap-3.5 px-5 py-3.5 text-left transition-colors', open ? 'bg-[#f6f8ff]' : 'hover:bg-[#fafbfe]')}
                    >
                      <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', isReq ? 'bg-adm-blue text-adm-blue-ink' : 'bg-adm-lilac text-adm-lilac-ink')}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-adm-ink truncate">{t.subject}</span>
                        {!open && <span className="block text-[13px] text-adm-muted truncate">{t.message}</span>}
                      </span>
                      <span className="text-xs text-adm-faint whitespace-nowrap" title={fmtDate(t.createdAt, true)}>
                        {timeAgo(t.createdAt)}
                      </span>
                      <ChevronDown className={cx('w-4 h-4 text-adm-faint transition-transform flex-shrink-0', open && 'rotate-180 text-adm-brand')} />
                    </button>

                    {open && (
                      <div className="px-5 pb-5 pl-[70px] bg-[#f6f8ff]">
                        <p className="text-[14px] text-adm-ink leading-relaxed whitespace-pre-wrap">{t.message}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          {t.email ? (
                            <a href={`mailto:${t.email}?subject=${encodeURIComponent('Re: ' + t.subject)}`}>
                              <Button size="sm" icon={<Mail className="w-3.5 h-3.5" />}>
                                Reply to {t.email}
                              </Button>
                            </a>
                          ) : (
                            <span className="text-xs text-adm-faint">No email was given, so this can’t be replied to.</span>
                          )}
                          <span className="text-[11px] text-adm-faint">
                            {isReq ? 'Requirement' : 'Suggestion'} · {fmtDate(t.createdAt, true)} · {t.id}
                          </span>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {pages > 1 && (
              <div className="px-4 pb-4">
                <Pagination page={Math.min(page, pages)} pages={pages} total={list.length} pageSize={PAGE} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

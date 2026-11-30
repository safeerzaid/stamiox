'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, UserPlus, LifeBuoy, FileText, CreditCard, AlertTriangle, Circle, CheckCircle2 } from 'lucide-react';
import { useAdmin, useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, Segmented, TableSkeleton, cx, fmtDate, timeAgo } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';

const ICONS: Record<string, { icon: React.ElementType; tone: string }> = {
  'user.registered': { icon: UserPlus, tone: 'bg-adm-mint text-adm-mint-ink' },
  'support.ticket': { icon: LifeBuoy, tone: 'bg-adm-pink text-adm-pink-ink' },
  'blog.published': { icon: FileText, tone: 'bg-adm-lilac text-adm-lilac-ink' },
  'subscription.changed': { icon: CreditCard, tone: 'bg-adm-peach text-adm-peach-ink' },
  system: { icon: AlertTriangle, tone: 'bg-adm-danger-50 text-adm-danger' },
};

export default function NotificationsPage() {
  const router = useRouter();
  const toast = useToast();
  const { setUnread } = useAdmin();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload, setData } = useAdminData<any>(`/notifications?filter=${filter}&page=${page}&pageSize=20`);

  const mark = async (n: any, read: boolean) => {
    try {
      await adminFetch(`/notifications/${n.id}/read`, { method: 'POST', json: { read } });
      setData((d: any) => ({ ...d, unread: d.unread + (read ? -1 : 1), items: d.items.map((x: any) => (x.id === n.id ? { ...x, read } : x)) }));
      setUnread(Math.max(0, (data?.unread || 0) + (read ? -1 : 1)));
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };
  const markAll = async () => {
    try {
      await adminFetch('/notifications/read-all', { method: 'POST' });
      setUnread(0);
      toast('All notifications marked as read');
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle={data ? `${data.unread} unread` : 'Platform alerts for admins'}
        actions={
          <Button variant="secondary" icon={<CheckCheck className="w-4 h-4" />} onClick={markAll} disabled={!data?.unread}>
            Mark all as read
          </Button>
        }
      />
      <Card padded={false}>
        <div className="p-4 border-b border-adm-line">
          <Segmented
            value={filter}
            onChange={(v) => { setFilter(v); setPage(1); }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread' },
              { value: 'user.registered', label: 'New users' },
              { value: 'support.ticket', label: 'Support' },
              { value: 'blog.published', label: 'Blog' },
              { value: 'subscription.changed', label: 'Subscriptions' },
              { value: 'system', label: 'System' },
            ]}
          />
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={6} cols={3} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={<Bell className="w-6 h-6" />} title={filter === 'unread' ? 'You’re all caught up' : 'No notifications'} text="New registrations, support requests, published posts and system alerts appear here. Choose which ones in Settings → Notifications." />
        ) : (
          <div className="p-2">
            {data.items.map((n: any) => {
              const m = ICONS[n.type] || ICONS.system;
              const Icon = m.icon;
              return (
                <div key={n.id} className={cx('flex items-start gap-4 p-4 rounded-2xl transition', n.read ? 'hover:bg-[#fafbfe]' : 'bg-[#f6f8ff] hover:bg-[#eef2ff]')}>
                  <span className={cx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', m.tone)}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <button
                    className="flex-1 min-w-0 text-left"
                    onClick={() => {
                      if (!n.read) mark(n, true);
                      if (n.link) router.push(n.link);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className={cx('text-sm', n.read ? 'font-semibold' : 'font-bold')}>{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-adm-accent" aria-label="Unread" />}
                    </div>
                    <p className="text-sm text-adm-muted mt-0.5">{n.message}</p>
                    <span className="text-[11px] text-adm-faint" title={fmtDate(n.createdAt, true)}>
                      {timeAgo(n.createdAt)}
                    </span>
                  </button>
                  <button
                    onClick={() => mark(n, !n.read)}
                    className="text-[11px] font-semibold text-adm-muted hover:text-adm-ink inline-flex items-center gap-1 whitespace-nowrap pt-1"
                  >
                    {n.read ? <Circle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    {n.read ? 'Mark unread' : 'Mark read'}
                  </button>
                </div>
              );
            })}
            <div className="px-3 pb-2">
              <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} onPage={setPage} />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, Pencil, Ban, Power, Trash2, MoreHorizontal, Users as UsersIcon, UserCheck, UserX, ShieldAlert, Stamp, Bookmark, Download } from 'lucide-react';
import { useAdmin, useAdminData, useToast } from '@/components/admin/AdminProviders';
import {
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatusBadge,
  Table,
  TableSkeleton,
  Td,
  Th,
  fmtDate,
  fmtNum,
  timeAgo,
  cx,
} from '@/components/admin/ui';
import { adminFetch, qs } from '@/lib/admin-api';
import { EditUserModal, UserActionConfirm, UserRow } from '@/components/admin/users';

function UsersContent() {
  const router = useRouter();
  const toast = useToast();
  const { can } = useAdmin();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  // ?exports=limit (from the dashboard card) shows only users who have used their allowance
  const params = useSearchParams();
  const [exportsFilter, setExportsFilter] = useState(params.get('exports') === 'limit' ? 'limit' : 'all');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: string; order: 'asc' | 'desc' }>({ key: 'createdAt', order: 'desc' });
  const { data, error, loading, reload } = useAdminData<any>(`/users${qs({ q, status, exports: exportsFilter, page, pageSize: 15, sort: sort.key, order: sort.order })}`);
  const [menu, setMenu] = useState<string | null>(null);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [confirm, setConfirm] = useState<{ user: UserRow; action: 'delete' | 'block' | 'unblock' | 'deactivate' | 'activate' } | null>(null);
  const [busy, setBusy] = useState(false);

  const onSort = (key: string) => setSort((s) => ({ key, order: s.key === key && s.order === 'desc' ? 'asc' : 'desc' }));

  const run = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const { user, action } = confirm;
      if (action === 'delete') {
        await adminFetch(`/users/${user.id}`, { method: 'DELETE', json: { confirm: user.id } });
        toast(`${user.name} was deleted`);
      } else {
        const status = action === 'block' ? 'BLOCKED' : action === 'deactivate' ? 'INACTIVE' : 'ACTIVE';
        await adminFetch(`/users/${user.id}`, { method: 'PATCH', json: { status } });
        toast(`${user.name} is now ${status.toLowerCase()}`);
      }
      setConfirm(null);
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const s = data?.summary;
  return (
    <div className="space-y-6">
      <PageHeader title="Users" subtitle="Everyone registered on StampDraw, with their stamps and saved templates." />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="All users" value={fmtNum(s?.total)} icon={<UsersIcon className="w-5 h-5" />} tone="navy" loading={!s} />
        <StatCard label="Active" value={fmtNum(s?.active)} icon={<UserCheck className="w-5 h-5" />} tone="mint" loading={!s} />
        <StatCard label="Deactivated" value={fmtNum(s?.inactive)} icon={<UserX className="w-5 h-5" />} tone="peach" loading={!s} />
        <StatCard label="Blocked" value={fmtNum(s?.blocked)} icon={<ShieldAlert className="w-5 h-5" />} tone="pink" loading={!s} />
      </div>

      <Card padded={false}>
        <div className="flex flex-col lg:flex-row lg:flex-wrap gap-3 p-4 border-b border-adm-line">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, email, username or phone" className="lg:w-80" />
          <Segmented
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Deactivated' },
              { value: 'BLOCKED', label: 'Blocked' },
            ]}
          />
          <Select value={exportsFilter} onChange={(e) => { setExportsFilter(e.target.value); setPage(1); }} className="lg:w-52 lg:ml-auto" aria-label="Filter by exports">
            <option value="all">All export usage</option>
            <option value="limit">Export allowance used up</option>
          </Select>
        </div>

        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton rows={8} cols={6} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No users found" text={q || status !== 'all' || exportsFilter !== 'all' ? 'Try a different search or filter.' : 'Users will appear here when they register.'} />
        ) : (
          <div className={cx('transition-opacity', loading && 'opacity-60')}>
            <Table>
              <thead>
                <tr>
                  <Th sortKey="name" sort={sort} onSort={onSort}>User</Th>
                  <Th sortKey="createdAt" sort={sort} onSort={onSort}>Joined</Th>
                  <Th sortKey="lastActiveAt" sort={sort} onSort={onSort}>Last active</Th>
                  <Th sortKey="stamps" sort={sort} onSort={onSort}>Activity</Th>
                  <Th>Status</Th>
                  <Th className="w-12"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u: UserRow) => (
                  <tr key={u.id} className="group hover:bg-[#f6f8ff] cursor-pointer transition-colors" onClick={() => router.push(`/admin/users/${u.id}`)}>
                    <Td className="py-3.5">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <Avatar name={u.name} src={u.avatarUrl} size={38} />
                        <div className="min-w-0">
                          <div className="font-semibold truncate group-hover:text-adm-brand transition-colors">{u.name}</div>
                          <div className="text-xs text-adm-faint truncate tabular-nums">
                            {[u.mobile, u.email].filter(Boolean).join(' · ') || (u.username ? `@${u.username}` : 'No contact details')}
                          </div>
                        </div>
                      </div>
                    </Td>
                    <Td className="text-[13px] text-adm-muted whitespace-nowrap">{fmtDate(u.createdAt)}</Td>
                    <Td className="whitespace-nowrap">
                      {u.lastActiveAt ? (
                        <span className="text-[13px] text-adm-ink">{timeAgo(u.lastActiveAt)}</span>
                      ) : (
                        <span className="text-[13px] text-adm-faint">Not yet</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-adm-pink text-adm-pink-ink px-2 py-1 text-[11.5px] font-semibold" title="Stamps created">
                          <Stamp className="w-3 h-3" /> {u.stamps}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-adm-lilac text-adm-lilac-ink px-2 py-1 text-[11.5px] font-semibold" title="Templates saved">
                          <Bookmark className="w-3 h-3" /> {u.saves}
                        </span>
                        <span
                          className={cx(
                            'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold tabular-nums',
                            u.exportsRemaining <= 0 ? 'bg-adm-danger-50 text-adm-danger' : 'bg-adm-blue text-adm-blue-ink'
                          )}
                          title={u.exportsRemaining <= 0 ? 'Export allowance used up' : `${u.exportsRemaining} export(s) left`}
                        >
                          <Download className="w-3 h-3" /> {u.exportsUsed}/{u.exportLimit}
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap">
                        <span
                          className={cx(
                            'w-2 h-2 rounded-full',
                            u.status === 'ACTIVE' ? 'bg-adm-success' : u.status === 'BLOCKED' ? 'bg-adm-danger' : 'bg-adm-faint'
                          )}
                        />
                        <span className={u.status === 'ACTIVE' ? 'text-adm-ink' : u.status === 'BLOCKED' ? 'text-adm-danger' : 'text-adm-muted'}>
                          {u.status === 'ACTIVE' ? 'Active' : u.status === 'BLOCKED' ? 'Blocked' : 'Deactivated'}
                        </span>
                      </span>
                    </Td>
                    <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="relative inline-block">
                        <button
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-adm-muted hover:bg-adm-bg hover:text-adm-ink"
                          aria-label={`Actions for ${u.name}`}
                          onClick={() => setMenu(menu === u.id ? null : u.id)}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {menu === u.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setMenu(null)} />
                            <div className="adm-pop absolute right-0 mt-1 w-48 bg-white rounded-xl border border-adm-line shadow-[var(--adm-shadow-lg)] p-1.5 z-20 text-left">
                              <MenuItem icon={Eye} onClick={() => router.push(`/admin/users/${u.id}`)}>View details</MenuItem>
                              {can('users.manage') && (
                                <>
                                  <MenuItem icon={Pencil} onClick={() => { setEditing(u); setMenu(null); }}>Edit information</MenuItem>
                                  {u.status === 'INACTIVE' ? (
                                    <MenuItem icon={Power} onClick={() => { setConfirm({ user: u, action: 'activate' }); setMenu(null); }}>Activate</MenuItem>
                                  ) : u.status === 'ACTIVE' ? (
                                    <MenuItem icon={Power} onClick={() => { setConfirm({ user: u, action: 'deactivate' }); setMenu(null); }}>Deactivate</MenuItem>
                                  ) : null}
                                  {u.status === 'BLOCKED' ? (
                                    <MenuItem icon={Ban} onClick={() => { setConfirm({ user: u, action: 'unblock' }); setMenu(null); }}>Unblock</MenuItem>
                                  ) : (
                                    <MenuItem icon={Ban} onClick={() => { setConfirm({ user: u, action: 'block' }); setMenu(null); }}>Block</MenuItem>
                                  )}
                                </>
                              )}
                              {can('users.delete') && (
                                <MenuItem icon={Trash2} danger onClick={() => { setConfirm({ user: u, action: 'delete' }); setMenu(null); }}>Delete user</MenuItem>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="px-4 pb-4">
              <Pagination page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} onPage={setPage} />
            </div>
          </div>
        )}
      </Card>

      <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      <UserActionConfirm confirm={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={run} />
    </div>
  );
}

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: React.ElementType; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={cx('w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium', danger ? 'text-adm-danger hover:bg-adm-danger-50' : 'text-adm-ink hover:bg-adm-bg')}>
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

export default function UsersPage() {
  return (
    <React.Suspense fallback={null}>
      <UsersContent />
    </React.Suspense>
  );
}

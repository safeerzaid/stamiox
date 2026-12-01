'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Pencil, Ban, Power, Trash2, Mail, Phone, Building2, Calendar, LogIn, Stamp, Bookmark, Clock, Globe, Lock, Download, Copy, Check, Activity } from 'lucide-react';
import { useAdmin, useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Skeleton, Tabs, cx, fmtDate, timeAgo } from '@/components/admin/ui';
import { StampPreview } from '@/components/admin/widgets';
import { ActivityRow } from '@/components/admin/activity-meta';
import { EditUserModal, ExportAllowance, UserActionConfirm, UserRow } from '@/components/admin/users';
import { StampSeal } from '@/components/common/StampSeal';
import { adminFetch } from '@/lib/admin-api';
import { BasicUserView, SecurityPanel, UserInsights } from '@/components/admin/user-security';

type Tab = 'created' | 'saved' | 'activity' | 'exports';

const STATUS: Record<string, { label: string; dot: string }> = {
  ACTIVE: { label: 'Active', dot: 'bg-emerald-400' },
  INACTIVE: { label: 'Deactivated', dot: 'bg-slate-300' },
  BLOCKED: { label: 'Blocked', dot: 'bg-rose-400' },
};

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { can } = useAdmin();
  const { data, error, loading, reload } = useAdminData<any>(`/users/${id}`, [id]);
  const [tab, setTab] = useState<Tab>('created');
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<{ user: UserRow; action: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (error && !data) {
    return (
      <Card>
        <ErrorState message={error} onRetry={reload} />
        <div className="text-center pb-6">
          <Link href="/admin/users" className="text-sm font-semibold text-adm-brand">
            Back to users
          </Link>
        </div>
      </Card>
    );
  }
  if (loading && !data) {
    return (
      <div className="grid lg:grid-cols-[340px_1fr] gap-5">
        <Skeleton className="h-[520px]" />
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  // admin (not super admin): the basics only
  if (data.basic) return <BasicUserView user={data.user} reload={reload} />;

  const u: UserRow = data.user;
  const st = STATUS[u.status] || STATUS.ACTIVE;
  const run = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.action === 'delete') {
        await adminFetch(`/users/${u.id}`, { method: 'DELETE', json: { confirm: u.id } });
        toast(`${u.name} was deleted`);
        router.replace('/admin/users');
        return;
      }
      const status = confirm.action === 'block' ? 'BLOCKED' : confirm.action === 'deactivate' ? 'INACTIVE' : 'ACTIVE';
      await adminFetch(`/users/${u.id}`, { method: 'PATCH', json: { status } });
      toast(`Account is now ${status.toLowerCase()}`);
      setConfirm(null);
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const copyId = () => {
    navigator.clipboard?.writeText(u.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-5">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-semibold text-adm-muted hover:text-adm-ink">
        <ArrowLeft className="w-4 h-4" /> All users
      </Link>

      <div className="grid lg:grid-cols-[340px_1fr] gap-5 items-start">
        {/* ── profile card ── */}
        <aside className="adm-card overflow-hidden lg:sticky lg:top-28">
          <div className="relative overflow-hidden px-6 pt-7 pb-6 text-center bg-[linear-gradient(155deg,#3a76ff_0%,#1f54d6_45%,#1a47b0_100%)]">
            <div className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:22px_22px] pointer-events-none" />
            <StampSeal top="★ STAMPDRAW ★" bottom="MEMBER" className="absolute -right-16 -top-16 w-[200px] h-[200px] text-white/[0.1] rotate-12 pointer-events-none" />
            <div className="relative inline-block rounded-full ring-4 ring-white/30">
              <Avatar name={u.name} src={u.avatarUrl} size={88} />
            </div>
            <h1 className="relative mt-3 text-xl font-bold tracking-tight !text-white truncate">{u.name}</h1>
            <p className="relative text-sm text-[#d5e0ff] truncate">{u.username ? `@${u.username}` : u.company || 'StampDraw user'}</p>
            <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-xs font-semibold text-white">
              <span className={cx('w-2 h-2 rounded-full', st.dot)} /> {st.label}
            </span>
          </div>

          <dl className="px-6 py-5 space-y-3.5 text-sm">
            <Info icon={Phone} label="Phone" value={u.mobile} />
            <Info icon={Mail} label="Email" value={u.email} />
            <Info icon={Building2} label="Company" value={u.company} />
            <Info icon={Calendar} label="Joined" value={fmtDate(u.createdAt)} />
            <Info icon={LogIn} label="Last login" value={u.lastLoginAt ? fmtDate(u.lastLoginAt, true) : ''} empty="Not yet" />
          </dl>

          <div className="px-6 pb-5">
            <button
              type="button"
              onClick={copyId}
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-adm-bg px-3 py-2 text-xs text-adm-muted hover:text-adm-ink transition"
              title="Copy user ID"
            >
              <span className="font-mono truncate">{u.id}</span>
              {copied ? <Check className="w-3.5 h-3.5 text-adm-success" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {(can('users.manage') || can('users.delete')) && (
            <div className="px-6 pb-6 pt-1 border-t border-adm-line space-y-2">
              <div className="pt-4" />
              {can('users.manage') && (
                <>
                  <Button className="w-full" icon={<Pencil className="w-4 h-4" />} onClick={() => setEditing(true)}>
                    Edit details
                  </Button>
                  <div className="grid grid-cols-2 gap-2">
                    {u.status !== 'BLOCKED' ? (
                      <Button variant="secondary" size="sm" icon={<Power className="w-3.5 h-3.5" />} onClick={() => setConfirm({ user: u, action: u.status === 'ACTIVE' ? 'deactivate' : 'activate' })}>
                        {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button variant="secondary" size="sm" icon={<Ban className="w-3.5 h-3.5" />} onClick={() => setConfirm({ user: u, action: u.status === 'BLOCKED' ? 'unblock' : 'block' })}>
                      {u.status === 'BLOCKED' ? 'Unblock' : 'Block'}
                    </Button>
                  </div>
                </>
              )}
              {can('users.delete') && (
                <button
                  type="button"
                  onClick={() => setConfirm({ user: u, action: 'delete' })}
                  className="w-full flex items-center justify-center gap-1.5 h-9 rounded-xl text-[13px] font-semibold text-adm-danger hover:bg-adm-danger-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete user
                </button>
              )}
            </div>
          )}
        </aside>

        {/* ── details ── */}
        <div className="space-y-5 min-w-0">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <MiniStat icon={Stamp} label="Stamps created" value={u.stamps} tone="bg-adm-pink text-adm-pink-ink" />
            <MiniStat icon={Bookmark} label="Templates saved" value={u.saves} tone="bg-adm-lilac text-adm-lilac-ink" />
            <MiniStat icon={Download} label="Exports used" value={`${u.exportsUsed} / ${u.exportLimit}`} tone={u.exportsRemaining <= 0 ? 'bg-adm-danger-50 text-adm-danger' : 'bg-adm-blue text-adm-blue-ink'} />
            <MiniStat icon={Clock} label="Last active" value={u.lastActiveAt ? timeAgo(u.lastActiveAt) : 'Not yet'} tone="bg-adm-mint text-adm-mint-ink" />
          </div>

          <SecurityPanel user={u} onChanged={reload} />

          <Card title="Export allowance">
            <ExportAllowance userId={u.id} quota={data.exportQuota} total={u.exportsTotal} canManage={can('users.manage')} onChanged={reload} />
          </Card>

          <Card padded={false}>
            <div className="px-4">
              <Tabs<Tab>
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'created', label: 'Stamps', count: data.projects.length },
                  { value: 'saved', label: 'Saved', count: data.saved.length },
                  { value: 'activity', label: 'Activity', count: data.activities.length },
                  { value: 'exports', label: 'Exports', count: data.exports.length },
                ]}
              />
            </div>
            <div className="p-5">
              {tab === 'created' &&
                (data.projects.length === 0 ? (
                  <EmptyState icon={<Stamp className="w-6 h-6" />} title="No stamps yet" text="Designs this user saves in the Studio will appear here." />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-3">
                    {data.projects.map((p: any) => (
                      <Link key={p.id} href={`/admin/stamps?open=${p.id}`} className="adm-lift rounded-2xl border border-adm-line p-3 hover:border-adm-accent transition bg-[#fafbfe]">
                        <StampPreview design={p} size={110} className="py-2" />
                        <div className="text-[13px] font-semibold truncate mt-2">{p.title}</div>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {p.isPublic ? (
                            <Badge tone="green">
                              <Globe className="w-3 h-3" />
                              Published
                            </Badge>
                          ) : (
                            <Badge>
                              <Lock className="w-3 h-3" />
                              Draft
                            </Badge>
                          )}
                          {p.isTemplate && <Badge tone="violet">Template</Badge>}
                        </div>
                        <div className="text-[11px] text-adm-faint mt-1.5">Edited {timeAgo(p.updatedAt)}</div>
                      </Link>
                    ))}
                  </div>
                ))}

              {tab === 'saved' &&
                (data.saved.length === 0 ? (
                  <EmptyState icon={<Bookmark className="w-6 h-6" />} title="No saved templates" text="Templates this user stars on the templates page appear here." />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-3">
                    {data.saved.map((s: any) => (
                      <Link key={s.id} href={`/admin/templates?open=${encodeURIComponent(s.template.id)}`} className="adm-lift rounded-2xl border border-adm-line p-3 hover:border-adm-accent transition bg-[#fafbfe]">
                        <StampPreview design={{ ...s.template, inkColor: '#1a47b0' }} size={110} className="py-2" />
                        <div className="text-[13px] font-semibold line-clamp-2 mt-2">{s.template.title}</div>
                        <div className="text-[11px] text-adm-faint mt-1">Saved {timeAgo(s.savedAt)}</div>
                      </Link>
                    ))}
                  </div>
                ))}

              {tab === 'activity' &&
                (data.activities.length === 0 ? (
                  <EmptyState icon={<Activity className="w-6 h-6" />} title="No activity yet" text="Sign-ins, new stamps, saves and exports will appear here." />
                ) : (
                  <div className="divide-y divide-adm-line">
                    {data.activities.map((a: any) => (
                      <ActivityRow key={a.id} a={a} compact />
                    ))}
                  </div>
                ))}

              {tab === 'exports' &&
                (data.exports.length === 0 ? (
                  <EmptyState icon={<Download className="w-6 h-6" />} title="No exports yet" text="Every SVG, PNG or PDF download, print and image copy this user makes is listed here." />
                ) : (
                  <div className="divide-y divide-adm-line">
                    {data.exports.map((e: any) => (
                      <div key={e.id} className="flex items-center gap-3 py-2.5">
                        <span className="w-9 h-9 rounded-xl bg-adm-blue text-adm-blue-ink flex items-center justify-center flex-shrink-0">
                          <Download className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold truncate">{e.title || 'Untitled design'}</div>
                          <div className="text-[11px] text-adm-faint">{fmtDate(e.createdAt, true)}</div>
                        </div>
                        <Badge tone="blue">{e.format.replace('a4-', 'A4 ').toUpperCase()}</Badge>
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          </Card>

          {can('users.details') && <UserInsights userId={u.id} />}
        </div>
      </div>

      <EditUserModal user={editing ? u : null} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
      <UserActionConfirm confirm={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={run} />
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, tone }: { icon: React.ElementType; label: string; value: React.ReactNode; tone: string }) {
  return (
    <div className="adm-card p-4">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${tone}`}>
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <div className="mt-3 text-[20px] leading-none font-bold text-adm-ink truncate tabular-nums">{value}</div>
      <div className="mt-1 text-[12px] text-adm-muted font-medium">{label}</div>
    </div>
  );
}

function Info({ icon: Icon, label, value, empty = 'Not provided' }: { icon: React.ElementType; label: string; value?: string; empty?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-8 h-8 rounded-lg bg-adm-bg text-adm-muted flex items-center justify-center flex-shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-adm-faint">{label}</dt>
        <dd className={cx('text-[13.5px] break-all', value ? 'text-adm-ink font-medium' : 'text-adm-faint')}>{value || empty}</dd>
      </div>
    </div>
  );
}

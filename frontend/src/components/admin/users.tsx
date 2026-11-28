'use client';

import React, { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-api';
import { useToast } from './AdminProviders';
import { Button, ConfirmModal, Field, Input, Modal, Select } from './ui';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  username: string;
  mobile: string;
  company: string;
  avatarUrl: string;
  role: string;
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  createdAt: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  stamps: number;
  saves: number;
  exportsTotal: number;
  exportsUsed: number;
  exportLimit: number;
  exportsRemaining: number;
  exportLimitCustom: boolean;
}

export function EditUserModal({ user, onClose, onSaved }: { user: UserRow | null; onClose: () => void; onSaved: (u: UserRow) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', username: '', mobile: '', company: '', status: 'ACTIVE' });
  const [err, setErr] = useState<{ field?: string; message?: string }>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user) {
      setForm({ name: user.name, email: user.email, username: user.username, mobile: user.mobile, company: user.company, status: user.status });
      setErr({});
    }
  }, [user]);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!user) return;
    setBusy(true);
    setErr({});
    try {
      const res = await adminFetch<{ user: UserRow }>(`/users/${user.id}`, { method: 'PATCH', json: form });
      toast('User details saved');
      onSaved(res.user);
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      if (!e.field) toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const fe = (f: string) => (err.field === f ? err.message : undefined);

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      title="Edit user"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Full name" error={fe('name')}>
          <Input value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Username" error={fe('username')}>
          <Input value={form.username} onChange={set('username')} placeholder="—" />
        </Field>
        <Field label="Email" error={fe('email')} className="sm:col-span-2">
          <Input type="email" value={form.email} onChange={set('email')} placeholder="No email on file" />
        </Field>
        <Field label="Phone number" error={fe('mobile')} hint="With country code, e.g. +91 98765 43210">
          <Input value={form.mobile} onChange={set('mobile')} placeholder="—" />
        </Field>
        <Field label="Company" error={fe('company')}>
          <Input value={form.company} onChange={set('company')} placeholder="—" />
        </Field>
        <Field label="Account status" error={fe('status')} className="sm:col-span-2">
          <Select value={form.status} onChange={set('status')}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Deactivated — can’t sign in</option>
            <option value="BLOCKED">Blocked — can’t sign in</option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

export function UserActionConfirm({
  confirm,
  busy,
  onClose,
  onConfirm,
}: {
  confirm: { user: UserRow; action: string } | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!confirm) return null;
  const { user, action } = confirm;
  const copy: Record<string, { title: string; msg: React.ReactNode; label: string; danger?: boolean }> = {
    delete: {
      title: 'Delete this user?',
      msg: (
        <>
          <b className="text-adm-ink">{user.name}</b>’s account, their {user.stamps} stamp design(s) and {user.saves} saved template(s) will be permanently removed. This cannot be undone.
        </>
      ),
      label: 'Delete permanently',
      danger: true,
    },
    block: { title: 'Block this user?', msg: <>{user.name} will be signed out and won’t be able to sign in until unblocked.</>, label: 'Block user', danger: true },
    unblock: { title: 'Unblock this user?', msg: <>{user.name} will be able to sign in again.</>, label: 'Unblock' },
    deactivate: { title: 'Deactivate this account?', msg: <>{user.name} won’t be able to sign in until the account is activated again. Their designs are kept.</>, label: 'Deactivate', danger: true },
    activate: { title: 'Activate this account?', msg: <>{user.name} will be able to sign in again.</>, label: 'Activate' },
  };
  const c = copy[action];
  return (
    <ConfirmModal
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title={c.title}
      message={c.msg}
      confirmLabel={c.label}
      danger={c.danger}
      loading={busy}
      requireText={action === 'delete' ? 'DELETE' : undefined}
    />
  );
}

export interface ExportQuotaInfo {
  limit: number;
  used: number;
  remaining: number;
  period: 'total' | 'day' | 'month';
  resetsAt: string | null;
  custom: boolean;
}

/**
 * StampDraw is free; the one limit is exports. Shows a user's allowance and lets an admin
 * reset it or give the account its own allowance.
 */
export function ExportAllowance({
  userId,
  quota,
  total,
  canManage,
  onChanged,
}: {
  userId: string;
  quota: ExportQuotaInfo;
  total: number;
  canManage: boolean;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(quota.limit));
  const [err, setErr] = useState('');
  const pct = quota.limit > 0 ? Math.min(100, (quota.used / quota.limit) * 100) : 100;
  const per = quota.period === 'day' ? 'per day' : quota.period === 'month' ? 'per month' : 'per account';

  const send = async (body: Record<string, unknown>, key: string, msg: string) => {
    setBusy(key);
    setErr('');
    try {
      await adminFetch(`/users/${userId}/exports`, { method: 'PATCH', json: body });
      toast(msg);
      setEditing(false);
      onChanged();
    } catch (e: any) {
      if (e.field) setErr(e.message);
      else toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-adm-line bg-[#fafbfe] p-4 space-y-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-adm-muted">Used {quota.period === 'total' ? '' : quota.period === 'day' ? 'today' : 'this month'}</span>
        <span>
          <b className={`text-lg tabular-nums ${quota.remaining <= 0 ? 'text-adm-danger' : 'text-adm-ink'}`}>
            {quota.used} / {quota.limit}
          </b>{' '}
          <span className="text-xs text-adm-faint">{per}</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#e6e9f4] overflow-hidden" role="progressbar" aria-valuenow={quota.used} aria-valuemin={0} aria-valuemax={quota.limit}>
        <div className={`h-full rounded-full ${quota.remaining <= 0 ? 'bg-adm-danger' : 'bg-adm-brand'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-adm-muted">
        <span>
          {quota.remaining > 0 ? `${quota.remaining} export${quota.remaining === 1 ? '' : 's'} left` : 'Allowance used up — exports are blocked'}
          {quota.resetsAt ? ` · renews ${new Date(quota.resetsAt).toLocaleDateString('en', { day: 'numeric', month: 'short' })}` : ''}
        </span>
        <span>{total} export{total === 1 ? '' : 's'} all time</span>
      </div>
      {quota.custom && <p className="text-xs text-adm-blue-ink bg-adm-blue rounded-lg px-2.5 py-1.5">This account has its own allowance (the platform default doesn’t apply).</p>}

      {canManage &&
        (editing ? (
          <div className="flex flex-wrap items-end gap-2 pt-1">
            <Field label="Exports allowed" error={err || undefined} className="flex-1 min-w-[140px]">
              <Input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
            </Field>
            <Button size="sm" loading={busy === 'limit'} onClick={() => send({ limit: Number(value) }, 'limit', 'Export allowance updated')}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="soft" loading={busy === 'reset'} onClick={() => send({ reset: true }, 'reset', 'Exports reset — the user can export again')}>
              Reset exports
            </Button>
            <Button size="sm" variant="secondary" onClick={() => { setValue(String(quota.limit)); setErr(''); setEditing(true); }}>
              Set custom allowance
            </Button>
            {quota.custom && (
              <Button size="sm" variant="ghost" loading={busy === 'default'} onClick={() => send({ limit: null }, 'default', 'Back to the default allowance')}>
                Use default
              </Button>
            )}
          </div>
        ))}
    </div>
  );
}

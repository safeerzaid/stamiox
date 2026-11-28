'use client';

import React, { useEffect, useState } from 'react';
import { Save, KeyRound, ShieldCheck } from 'lucide-react';
import { useAdmin, useToast } from '@/components/admin/AdminProviders';
import { Badge, Button, Card, Field, Input, PageHeader, fmtDate } from '@/components/admin/ui';
import { ImageUpload } from '@/components/admin/widgets';
import { adminFetch } from '@/lib/admin-api';

export default function ProfilePage() {
  const toast = useToast();
  const { admin, setAdmin } = useAdmin();
  const [form, setForm] = useState({ name: '', email: '', avatarUrl: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<{ field?: string; message?: string }>({});

  useEffect(() => {
    if (admin) setForm({ name: admin.name, email: admin.email, avatarUrl: admin.avatarUrl });
  }, [admin]);
  if (!admin) return null;
  const fe = (f: string) => (err.field === f ? err.message : undefined);

  const saveProfile = async () => {
    setBusy('profile');
    setErr({});
    try {
      const r = await adminFetch<any>('/profile', { method: 'PUT', json: form });
      setAdmin(r.admin);
      toast('Profile saved');
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      if (!e.field) toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const changePw = async () => {
    setErr({});
    if (pw.newPassword !== pw.confirm) return setErr({ field: 'confirm', message: 'The passwords don’t match' });
    setBusy('pw');
    try {
      const r = await adminFetch<any>('/profile/password', { method: 'POST', json: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast(r.message || 'Password updated');
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      if (!e.field) toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const roleLabel = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', EDITOR: 'Editor' }[admin.role];

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="Profile" subtitle="Your admin account details and password." />
      <div className="grid md:grid-cols-[260px_1fr] gap-4">
        <Card>
          <ImageUpload value={form.avatarUrl} onChange={(v) => setForm({ ...form, avatarUrl: v })} aspect="aspect-square" label="Upload photo" hint="Square image, max 5 MB" />
          <div className="mt-4 text-center">
            <div className="font-bold">{admin.name}</div>
            <div className="text-xs text-adm-faint">{admin.email}</div>
            <Badge tone="blue" className="mt-2">
              <ShieldCheck className="w-3 h-3" /> {roleLabel}
            </Badge>
            {admin.lastLoginAt && <p className="text-[11px] text-adm-faint mt-2">Signed in {fmtDate(admin.lastLoginAt, true)}</p>}
          </div>
        </Card>
        <div className="space-y-4">
          <Card title="Personal information">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Name" error={fe('name')}>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Email" error={fe('email')} hint="Used to sign in">
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end mt-5">
              <Button icon={<Save className="w-4 h-4" />} loading={busy === 'profile'} onClick={saveProfile}>
                Save profile
              </Button>
            </div>
          </Card>
          <Card title="Change password">
            <div className="grid sm:grid-cols-3 gap-4">
              <Field label="Current password" error={fe('currentPassword')}>
                <Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
              </Field>
              <Field label="New password" error={fe('newPassword')} hint="10+ characters, letters & numbers">
                <Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
              </Field>
              <Field label="Confirm new password" error={fe('confirm')}>
                <Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end mt-5">
              <Button variant="secondary" icon={<KeyRound className="w-4 h-4" />} loading={busy === 'pw'} onClick={changePw} disabled={!pw.currentPassword || !pw.newPassword}>
                Update password
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

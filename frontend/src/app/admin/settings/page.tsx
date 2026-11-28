'use client';

import React, { useEffect, useState } from 'react';
import { Save, ShieldCheck, UserPlus, Check, Minus, Lock } from 'lucide-react';
import { useAdmin, useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Avatar, Badge, Button, Card, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton, StatusBadge, Table, Tabs, Td, Textarea, Th, Toggle, timeAgo } from '@/components/admin/ui';
import { ImageUpload } from '@/components/admin/widgets';
import { adminFetch } from '@/lib/admin-api';

type Tab = 'general' | 'seo' | 'notifications' | 'access';

export default function SettingsPage() {
  const { can } = useAdmin();
  const [tab, setTab] = useState<Tab>('general');
  const tabs: { value: Tab; label: string }[] = [
    { value: 'general', label: 'General' },
    { value: 'seo', label: 'SEO' },
    { value: 'notifications', label: 'Exports & notifications' },
    ...(can('admins.manage') ? [{ value: 'access' as Tab, label: 'Admin access' }] : []),
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Admin Settings" subtitle="Platform information, SEO defaults, notifications and who can access this dashboard." />
      <Card padded={false}>
        <div className="px-4">
          <Tabs value={tab} onChange={setTab} tabs={tabs} />
        </div>
        <div className="p-5 sm:p-6">{tab === 'access' ? <AdminAccess /> : <PlatformSettings tab={tab} />}</div>
      </Card>
    </div>
  );
}

function PlatformSettings({ tab }: { tab: Exclude<Tab, 'access'> }) {
  const toast = useToast();
  const { refresh } = useAdmin();
  const { data, error, reload } = useAdminData<any>('/settings');
  const [s, setS] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: string; message?: string }>({});
  useEffect(() => {
    if (data) setS(JSON.parse(JSON.stringify(data.settings)));
  }, [data]);

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!s) return <Skeleton className="h-80" />;

  const set = (section: string, key: string, v: any) => setS((x: any) => ({ ...x, [section]: { ...x[section], [key]: v } }));
  const save = async () => {
    setBusy(true);
    setErr({});
    try {
      const r = await adminFetch<any>('/settings', { method: 'PUT', json: s });
      setS(r.settings);
      toast('Settings saved');
      refresh();
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const fe = (f: string) => (err.field === f ? err.message : undefined);

  return (
    <div className="max-w-3xl space-y-6">
      {tab === 'general' && (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Platform name" error={fe('platformName')}>
              <Input value={s.general.platformName} onChange={(e) => set('general', 'platformName', e.target.value)} />
            </Field>
            <Field label="Tagline">
              <Input value={s.general.tagline} onChange={(e) => set('general', 'tagline', e.target.value)} />
            </Field>
            <Field label="Website URL" error={fe('websiteUrl')}>
              <Input value={s.general.websiteUrl} onChange={(e) => set('general', 'websiteUrl', e.target.value)} placeholder="https://stamiox.com" />
            </Field>
            <Field label="Contact email" error={fe('contactEmail')}>
              <Input type="email" value={s.general.contactEmail} onChange={(e) => set('general', 'contactEmail', e.target.value)} placeholder="support@stamiox.com" />
            </Field>
            <Field label="Contact phone">
              <Input value={s.general.contactPhone} onChange={(e) => set('general', 'contactPhone', e.target.value)} />
            </Field>
            <Field label="Address">
              <Input value={s.general.address} onChange={(e) => set('general', 'address', e.target.value)} />
            </Field>
            <Field label="Website description" className="sm:col-span-2">
              <Textarea value={s.general.description} onChange={(e) => set('general', 'description', e.target.value)} rows={3} />
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Logo" hint="Shown in the dashboard sidebar. PNG or WEBP with transparency works best.">
              <ImageUpload value={s.general.logoUrl} onChange={(v) => set('general', 'logoUrl', v)} aspect="aspect-[3/1]" label="Upload logo" />
            </Field>
            <Field label="Favicon" hint="Square PNG or ICO, 64×64 or larger.">
              <ImageUpload value={s.general.faviconUrl} onChange={(v) => set('general', 'faviconUrl', v)} aspect="aspect-[3/1]" label="Upload favicon" />
            </Field>
          </div>
          <p className="text-xs text-adm-faint">These values are available to the site through the public settings API (<code>/api/settings/public</code>). The site’s built-in logo stays in place until a page is wired to use them.</p>
        </>
      )}

      {tab === 'seo' && (
        <>
          <Field label="Default meta title" hint={`${s.seo.defaultMetaTitle.length}/60 recommended`}>
            <Input value={s.seo.defaultMetaTitle} onChange={(e) => set('seo', 'defaultMetaTitle', e.target.value)} />
          </Field>
          <Field label="Default meta description" hint={`${s.seo.defaultMetaDescription.length}/160 recommended`}>
            <Textarea value={s.seo.defaultMetaDescription} onChange={(e) => set('seo', 'defaultMetaDescription', e.target.value)} rows={3} />
          </Field>
          <Field label="Social sharing image" hint="1200×630 recommended. Used when a page has no image of its own.">
            <ImageUpload value={s.seo.socialImage} onChange={(v) => set('seo', 'socialImage', v)} aspect="aspect-[1.91/1]" label="Upload sharing image" />
          </Field>
          <p className="text-xs text-adm-faint">Blog posts have their own SEO fields in the post editor; these are the fallbacks.</p>
        </>
      )}

      {tab === 'notifications' && (
        <>
          <div>
            <h3 className="text-sm font-bold text-adm-ink mb-3">Create a notification when…</h3>
            <div className="rounded-2xl border border-adm-line divide-y divide-adm-line">
              {[
                { k: 'newUsers', label: 'A new user registers' },
                { k: 'supportTickets', label: 'Someone sends a support request or suggestion' },
                { k: 'blogPublished', label: 'A blog post goes live' },
                { k: 'systemAlerts', label: 'System alerts (e.g. repeated failed admin sign-ins)' },
              ].map((o) => (
                <div key={o.k} className="flex items-center justify-between gap-4 p-4">
                  <span className="text-sm">{o.label}</span>
                  <Toggle checked={!!s.notifications[o.k]} onChange={(v) => set('notifications', o.k, v)} label={o.label} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold text-adm-ink mb-1">Export allowance</h3>
            <p className="text-xs text-adm-faint mb-3">StampDraw is free to use. The only limit is how many times each account can export a design (SVG, PNG or PDF download, print, image copy, A4 sheet). You can reset or change it for one user on their page.</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Exports per account" error={fe('exportLimit')}>
                <Input type="number" min={0} value={s.platform.exportLimit} onChange={(e) => set('platform', 'exportLimit', e.target.value === '' ? '' : Number(e.target.value))} />
              </Field>
              <Field label="Allowance renews" error={fe('exportPeriod')}>
                <Select value={s.platform.exportPeriod} onChange={(e) => set('platform', 'exportPeriod', e.target.value)}>
                  <option value="total">Never — a one-time allowance</option>
                  <option value="day">Every day</option>
                  <option value="month">Every month</option>
                </Select>
              </Field>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Default blog author" hint="Pre-filled on new posts">
              <Input value={s.platform.defaultBlogAuthor} onChange={(e) => set('platform', 'defaultBlogAuthor', e.target.value)} />
            </Field>
          </div>
          <div className="rounded-2xl bg-[#fafbfe] border border-adm-line p-4 text-xs text-adm-muted flex gap-3">
            <Lock className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Secrets such as database credentials, the JWT secret and API keys live only in the server’s environment file and are never sent to the dashboard. Maintenance mode isn’t offered because the site has no maintenance page to show.</span>
          </div>
        </>
      )}

      <div className="flex justify-end pt-2">
        <Button icon={<Save className="w-4 h-4" />} loading={busy} onClick={save}>
          Save settings
        </Button>
      </div>
    </div>
  );
}

function AdminAccess() {
  const toast = useToast();
  const { admin } = useAdmin();
  const { data, error, loading, reload } = useAdminData<any>('/admins');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', password: '', role: 'ADMIN' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: string; message?: string }>({});

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <Skeleton className="h-80" />;

  const update = async (id: string, body: any) => {
    try {
      await adminFetch(`/admins/${id}`, { method: 'PATCH', json: body });
      toast('Admin access updated');
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };
  const create = async () => {
    setBusy(true);
    setErr({});
    try {
      const r = await adminFetch<any>('/admins', { method: 'POST', json: form });
      toast(r.promoted ? 'Existing account given admin access' : 'Admin account created');
      setAdding(false);
      setForm({ email: '', name: '', password: '', role: 'ADMIN' });
      reload();
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
    } finally {
      setBusy(false);
    }
  };
  const fe = (f: string) => (err.field === f ? err.message : undefined);

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-bold text-adm-ink">Admin users</h3>
          <Button size="sm" icon={<UserPlus className="w-4 h-4" />} onClick={() => { setErr({}); setAdding(true); }}>
            Add admin
          </Button>
        </div>
        <Table>
          <thead>
            <tr>
              <Th>Admin</Th>
              <Th>Role</Th>
              <Th>Status</Th>
              <Th>Last sign-in</Th>
            </tr>
          </thead>
          <tbody>
            {data.admins.map((a: any) => {
              const self = a.id === admin?.id;
              return (
                <tr key={a.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={a.name} src={a.avatarUrl} size={34} />
                      <div>
                        <div className="font-semibold">
                          {a.name} {self && <Badge tone="blue">You</Badge>}
                        </div>
                        <div className="text-xs text-adm-faint">{a.email}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <Select value={a.role} disabled={self} onChange={(e) => update(a.id, { role: e.target.value })} className="h-9 w-44 text-xs" aria-label={`Role for ${a.name}`}>
                      {data.roles.map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                      <option value="USER">Remove admin access</option>
                    </Select>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={a.status} />
                      {!self && <Toggle checked={a.status === 'ACTIVE'} onChange={(v) => update(a.id, { status: v ? 'ACTIVE' : 'INACTIVE' })} label="Active" />}
                    </div>
                  </Td>
                  <Td className="text-xs text-adm-muted">{timeAgo(a.lastLoginAt)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>

      <div>
        <h3 className="text-sm font-bold text-adm-ink mb-1 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-adm-brand" /> Roles &amp; permissions
        </h3>
        <p className="text-xs text-adm-faint mb-3">Checked by the server on every request.</p>
        <Table>
          <thead>
            <tr>
              <Th>Permission</Th>
              {data.roles.map((r: any) => (
                <Th key={r.id} className="text-center">
                  {r.label}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.permissions.map((p: string) => (
              <tr key={p}>
                <Td className="text-xs font-mono text-adm-muted">{p}</Td>
                {data.roles.map((r: any) => (
                  <Td key={r.id} className="text-center">
                    {r.permissions.includes(p) ? <Check className="w-4 h-4 text-adm-success inline" aria-label="Allowed" /> : <Minus className="w-4 h-4 text-adm-faint inline" aria-label="Not allowed" />}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
        <div className="grid sm:grid-cols-3 gap-3 mt-4">
          {data.roles.map((r: any) => (
            <div key={r.id} className="rounded-2xl border border-adm-line p-4">
              <div className="text-sm font-bold">{r.label}</div>
              <p className="text-xs text-adm-muted mt-1">{r.description}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add an admin"
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={create} loading={busy}>
              Add admin
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-adm-muted">If the email belongs to an existing StampDraw account, that account gets admin access. Otherwise a new admin account is created.</p>
          <Field label="Email" error={fe('email')}>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus />
          </Field>
          <Field label="Role" error={fe('role')}>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {data.roles.map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.label} — {r.description}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Name (new accounts)" error={fe('name')}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Temporary password (new accounts)" error={fe('password')} hint="At least 10 characters with letters and numbers. Ask them to change it after signing in.">
            <Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          {err.message && !err.field && <p className="text-sm text-adm-danger">{err.message}</p>}
        </div>
      </Modal>
    </div>
  );
}

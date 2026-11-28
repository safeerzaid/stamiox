'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Stamp, Globe, Lock, Star, LayoutGrid, List, Trash2, Sparkles, Save, CalendarClock, LayoutTemplate, Layers } from 'lucide-react';
import { useAdmin, useAdminData, useToast } from '@/components/admin/AdminProviders';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmModal,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Pagination,
  SearchInput,
  Segmented,
  Select,
  Skeleton,
  StatCard,
  Table,
  Td,
  Textarea,
  Th,
  Toggle,
  cx,
  fmtDate,
  fmtNum,
  timeAgo,
  titleCase,
} from '@/components/admin/ui';
import { StampPreview } from '@/components/admin/widgets';
import { AddTemplateModal } from '@/components/admin/templates';
import { adminFetch, qs } from '@/lib/admin-api';
import { useSwipeScroll } from '@/hooks/useSwipeScroll';

function StampsContent() {
  const params = useSearchParams();
  const { can } = useAdmin();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [shape, setShape] = useState('all');
  const [sort, setSort] = useState('createdAt');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [openId, setOpenId] = useState<string | null>(params.get('open'));
  const stats = useAdminData<any>('/stamps/stats');
  const recentSwipe = useSwipeScroll<HTMLDivElement>();
  const list = useAdminData<any>(`/stamps${qs({ q, status, category, shape, sort, page, pageSize: 24 })}`);

  useEffect(() => {
    const o = params.get('open');
    if (o) setOpenId(o);
  }, [params]);

  const s = stats.data?.stats;
  const refresh = () => {
    list.reload();
    stats.reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Stamps" subtitle="Every stamp design users have saved in the Studio — the same records the Studio uses." />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total created" value={fmtNum(s?.total)} icon={<Stamp className="w-5 h-5" />} tone="navy" loading={!s} />
        <StatCard label="Published" value={fmtNum(s?.published)} icon={<Globe className="w-5 h-5" />} tone="mint" loading={!s} hint="shared publicly" />
        <StatCard label="Drafts" value={fmtNum(s?.drafts)} icon={<Lock className="w-5 h-5" />} tone="peach" loading={!s} hint="private" />
        <StatCard label="Featured" value={fmtNum(s?.featured)} icon={<Star className="w-5 h-5" />} tone="pink" loading={!s} />
        <StatCard label="Saved as templates" value={fmtNum(s?.personalTemplates)} icon={<Layers className="w-5 h-5" />} tone="lilac" loading={!s} hint="by their owners" />
        <StatCard label="New this week" value={fmtNum(s?.createdLast7Days)} icon={<CalendarClock className="w-5 h-5" />} tone="blue" loading={!s} />
      </div>

      {stats.data?.recent?.length > 0 && (
        <Card title="Recently created">
          <div ref={recentSwipe.ref} {...recentSwipe.handlers} className="flex gap-3 overflow-x-auto adm-noscrollbar adm-swipe pb-1">
            {stats.data.recent.map((p: any) => (
              <button key={p.id} onClick={() => setOpenId(p.id)} className="flex-shrink-0 w-40 rounded-2xl border border-adm-line bg-[#fafbfe] p-3 text-left hover:border-adm-accent transition">
                <StampPreview design={p} size={84} />
                <div className="text-[12px] font-semibold truncate mt-2">{p.title}</div>
                <div className="text-[11px] text-adm-faint truncate">{p.owner.name} · {timeAgo(p.createdAt)}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      <Card padded={false}>
        <div className="flex flex-col xl:flex-row xl:flex-wrap gap-3 p-4 border-b border-adm-line">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by stamp title or owner" className="xl:w-72" />
          <Segmented
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Drafts' },
              { value: 'featured', label: 'Featured' },
              { value: 'template', label: 'Saved as template' },
            ]}
          />
          <div className="flex gap-2 xl:ml-auto">
            <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category" className="w-40">
              <option value="all">All categories</option>
              {(list.data?.categories || []).map((c: string) => (
                <option key={c} value={c}>
                  {titleCase(c)}
                </option>
              ))}
            </Select>
            <Select value={shape} onChange={(e) => { setShape(e.target.value); setPage(1); }} aria-label="Shape" className="w-36">
              <option value="all">All shapes</option>
              {['ROUND', 'RECTANGULAR', 'OVAL', 'SQUARE', 'CUSTOM'].map((x) => (
                <option key={x} value={x}>
                  {titleCase(x.toLowerCase())}
                </option>
              ))}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="w-40">
              <option value="createdAt">Newest first</option>
              <option value="updatedAt">Recently edited</option>
              <option value="title">Title A–Z</option>
              <option value="owner">Owner A–Z</option>
            </Select>
            <div className="hidden sm:flex p-1 rounded-xl border border-adm-line bg-white">
              <button onClick={() => setView('grid')} className={cx('w-8 h-8 rounded-lg flex items-center justify-center', view === 'grid' ? 'bg-adm-navy text-white' : 'text-adm-muted')} aria-label="Grid view">
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setView('table')} className={cx('w-8 h-8 rounded-lg flex items-center justify-center', view === 'table' ? 'bg-adm-navy text-white' : 'text-adm-muted')} aria-label="Table view">
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4">
          {list.error && !list.data ? (
            <ErrorState message={list.error} onRetry={list.reload} />
          ) : list.loading && !list.data ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-52" />
              ))}
            </div>
          ) : list.data.items.length === 0 ? (
            <EmptyState icon={<Stamp className="w-6 h-6" />} title="No stamps found" text="Try different filters, or wait for users to save designs in the Studio." />
          ) : view === 'grid' ? (
            <div className={cx('grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 transition-opacity', list.loading && 'opacity-60')}>
              {list.data.items.map((p: any) => (
                <button key={p.id} onClick={() => setOpenId(p.id)} className="group adm-lift text-left rounded-2xl border border-adm-line bg-white p-3 hover:border-adm-accent">
                  <div className="relative rounded-xl bg-[#fafbfe] py-3">
                    <StampPreview design={p} size={104} />
                    {p.isFeatured && (
                      <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-adm-peach text-adm-peach-ink flex items-center justify-center" title="Featured">
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] font-semibold truncate mt-2.5">{p.title}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <Avatar name={p.owner.name} src={p.owner.avatarUrl} size={18} />
                    <span className="text-[11px] text-adm-muted truncate">{p.owner.name}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 mt-2">
                    {p.isPublic ? <Badge tone="green">Published</Badge> : <Badge>Draft</Badge>}
                    <span className="text-[10px] text-adm-faint">{fmtDate(p.createdAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <Table className={cx(list.loading && 'opacity-60')}>
              <thead>
                <tr>
                  <Th>Stamp</Th>
                  <Th>Created by</Th>
                  <Th>Category</Th>
                  <Th>Size</Th>
                  <Th>Created</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((p: any) => (
                  <tr key={p.id} className="hover:bg-[#fafbfe] cursor-pointer" onClick={() => setOpenId(p.id)}>
                    <Td>
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-12 h-12 rounded-xl bg-[#fafbfe] border border-adm-line p-1">
                          <StampPreview design={p} size={40} />
                        </div>
                        <span className="font-semibold truncate">{p.title}</span>
                      </div>
                    </Td>
                    <Td className="text-sm">{p.owner.name}</Td>
                    <Td className="text-xs text-adm-muted">{titleCase(p.category)}</Td>
                    <Td className="text-xs text-adm-muted tabular-nums whitespace-nowrap">{p.widthMm}×{p.heightMm} mm</Td>
                    <Td className="text-xs text-adm-muted whitespace-nowrap">{fmtDate(p.createdAt)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        {p.isPublic ? <Badge tone="green">Published</Badge> : <Badge>Draft</Badge>}
                        {p.isFeatured && <Badge tone="amber">Featured</Badge>}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {list.data && <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onPage={setPage} />}
        </div>
      </Card>

      <StampDrawer id={openId} onClose={() => setOpenId(null)} onChanged={refresh} canManage={can('stamps.manage')} canTemplates={can('templates.manage')} />
    </div>
  );
}

function StampDrawer({ id, onClose, onChanged, canManage, canTemplates }: { id: string | null; onClose: () => void; onChanged: () => void; canManage: boolean; canTemplates: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ title: '', description: '', category: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [promote, setPromote] = useState(false);

  useEffect(() => {
    if (!id) return;
    setData(null);
    adminFetch(`/stamps/${id}`)
      .then((r: any) => {
        setData(r);
        setForm({ title: r.stamp.title, description: r.stamp.description, category: r.stamp.category });
      })
      .catch((e) => {
        toast(e.message, 'error');
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const patch = async (body: any, label: string) => {
    if (!data) return;
    setBusy(label);
    try {
      const r = await adminFetch<any>(`/stamps/${data.stamp.id}`, { method: 'PATCH', json: body });
      setData((d: any) => ({ ...d, stamp: r.stamp }));
      toast('Stamp updated');
      onChanged();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const del = async () => {
    setBusy('delete');
    try {
      await adminFetch(`/stamps/${data.stamp.id}`, { method: 'DELETE' });
      toast('Stamp deleted');
      setConfirmDel(false);
      onChanged();
      onClose();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const p = data?.stamp;
  return (
    <>
      <Drawer
        open={!!id}
        onClose={onClose}
        title={p ? p.title : 'Stamp details'}
        footer={
          p && canManage ? (
            <>
              <Button variant="ghost" className="text-adm-danger mr-auto" icon={<Trash2 className="w-4 h-4" />} onClick={() => setConfirmDel(true)}>
                Delete
              </Button>
              <Button icon={<Save className="w-4 h-4" />} loading={busy === 'save'} onClick={() => patch(form, 'save')}>
                Save details
              </Button>
            </>
          ) : undefined
        }
      >
        {!p ? (
          <div className="space-y-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-10" />
            <Skeleton className="h-24" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[radial-gradient(circle_at_center,#ffffff,#f1f4fb)] border border-adm-line p-6">
              <StampPreview design={p} size={240} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Meta label="Created by">
                <Link href={`/admin/users/${p.owner.id}`} className="inline-flex items-center gap-2 font-semibold hover:text-adm-brand">
                  <Avatar name={p.owner.name} src={p.owner.avatarUrl} size={22} /> {p.owner.name}
                </Link>
              </Meta>
              <Meta label="Size">{p.widthMm} × {p.heightMm} mm · {titleCase(p.shape.toLowerCase())}</Meta>
              <Meta label="Created">{fmtDate(p.createdAt, true)}</Meta>
              <Meta label="Last edited">{fmtDate(p.updatedAt, true)}</Meta>
              <Meta label="Elements">{p.elementCount} layers</Meta>
              <Meta label="Ink">
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full border border-adm-line" style={{ background: p.inkColor }} /> {p.inkColor}
                </span>
              </Meta>
            </div>

            {canManage && (
              <div className="rounded-2xl border border-adm-line divide-y divide-adm-line">
                <ToggleRow icon={Globe} label="Published" hint="Public designs can be opened by anyone with the link" checked={p.isPublic} busy={busy === 'pub'} onChange={(v) => patch({ isPublic: v }, 'pub')} />
                <ToggleRow icon={Star} label="Featured" hint="Highlight this design in the dashboard" checked={p.isFeatured} busy={busy === 'feat'} onChange={(v) => patch({ isFeatured: v }, 'feat')} />
              </div>
            )}

            {canManage && (
              <div className="space-y-4">
                <Field label="Title">
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </Field>
                <Field label="Description">
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
                </Field>
                <Field label="Category">
                  <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </Field>
              </div>
            )}

            {canTemplates && (
              <div className="rounded-2xl bg-adm-brand-50 p-4 flex items-start gap-3">
                <LayoutTemplate className="w-5 h-5 text-adm-brand mt-0.5" />
                <div className="flex-1">
                  {p.templateId ? (
                    <>
                      <div className="text-sm font-bold text-adm-ink">In the template catalog</div>
                      <Link href={`/admin/templates?open=${encodeURIComponent(p.templateId)}`} className="text-xs font-semibold text-adm-brand hover:underline">
                        Open template
                      </Link>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-bold text-adm-ink">Use this design as a template</div>
                      <p className="text-xs text-adm-muted mt-0.5">Copies the design into the public template catalog. The user’s stamp stays as it is.</p>
                      <Button size="sm" className="mt-3" icon={<Sparkles className="w-3.5 h-3.5" />} onClick={() => setPromote(true)}>
                        Add to catalog
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {data.history?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold mb-2 text-adm-ink">History</h4>
                <ul className="space-y-2">
                  {data.history.map((h: any) => (
                    <li key={h.id} className="text-xs text-adm-muted flex justify-between gap-3">
                      <span>{h.description}</span>
                      <span className="text-adm-faint whitespace-nowrap">{timeAgo(h.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmModal
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={del}
        loading={busy === 'delete'}
        danger
        title="Delete this stamp?"
        message={<>“{p?.title}” will be removed from {p?.owner.name}’s designs permanently.</>}
        confirmLabel="Delete stamp"
      />
      <AddTemplateModal
        open={promote}
        projectId={p?.id}
        onClose={() => setPromote(false)}
        onCreated={(t) => {
          setPromote(false);
          setData((d: any) => ({ ...d, stamp: { ...d.stamp, templateId: t.id } }));
        }}
      />
    </>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-[#fafbfe] border border-adm-line px-3 py-2.5">
      <div className="text-[11px] text-adm-faint font-semibold uppercase tracking-wider">{label}</div>
      <div className="mt-0.5 text-adm-ink">{children}</div>
    </div>
  );
}

function ToggleRow({ icon: Icon, label, hint, checked, onChange, busy }: { icon: React.ElementType; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; busy?: boolean }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <Icon className="w-4 h-4 text-adm-muted" />
      <div className="flex-1">
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-adm-faint">{hint}</div>
      </div>
      <Toggle checked={checked} onChange={onChange} disabled={busy} label={label} />
    </div>
  );
}

export default function StampsPage() {
  return (
    <Suspense fallback={null}>
      <StampsContent />
    </Suspense>
  );
}

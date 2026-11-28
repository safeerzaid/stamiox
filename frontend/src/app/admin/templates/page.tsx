'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus, LayoutTemplate, Eye, EyeOff, Star, Sparkles, Trash2, RotateCcw, MousePointerClick, Bookmark, Save, FolderTree, Crown } from 'lucide-react';
import { useAdminData, useToast } from '@/components/admin/AdminProviders';
import {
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
  Textarea,
  Toggle,
  cx,
  fmtNum,
  timeAgo,
  titleCase,
} from '@/components/admin/ui';
import { StampPreview } from '@/components/admin/widgets';
import { AddTemplateModal, useTemplateCategories } from '@/components/admin/templates';
import { adminFetch, assetUrl, qs } from '@/lib/admin-api';

function TemplatesContent() {
  const params = useSearchParams();
  const toast = useToast();
  const cats = useTemplateCategories();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [shape, setShape] = useState('all');
  const [sort, setSort] = useState('order');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(params.get('open'));
  const [adding, setAdding] = useState(false);
  const list = useAdminData<any>(`/templates${qs({ q, status, category, shape, sort, page, pageSize: 24, tag: params.get('tag') || '' })}`);
  const sum = list.data?.summary;
  const catLabel = (id: string) => cats.find((c) => c.id === id)?.label || titleCase(id);

  useEffect(() => {
    const o = params.get('open');
    if (o) setOpenId(o);
  }, [params]);

  const quick = async (t: any, body: any, msg: string) => {
    try {
      await adminFetch(`/templates/${encodeURIComponent(t.id)}`, { method: 'PATCH', json: body });
      toast(msg);
      list.reload();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stamp Templates"
        subtitle="Curate the public template catalog — publish, feature, edit and order templates."
        actions={
          <>
            <Link href="/admin/templates/categories">
              <Button variant="secondary" icon={<FolderTree className="w-4 h-4" />}>
                Categories &amp; tags
              </Button>
            </Link>
            <Button icon={<Plus className="w-4 h-4" />} onClick={() => setAdding(true)}>
              Add new template
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="In catalog" value={fmtNum(sum?.total)} icon={<LayoutTemplate className="w-5 h-5" />} tone="navy" loading={!sum} />
        <StatCard label="Published" value={fmtNum(sum?.published)} icon={<Eye className="w-5 h-5" />} tone="mint" loading={!sum} />
        <StatCard label="Unpublished" value={fmtNum(sum?.unpublished)} icon={<EyeOff className="w-5 h-5" />} tone="peach" loading={!sum} />
        <StatCard label="Featured" value={fmtNum(sum?.featured)} icon={<Star className="w-5 h-5" />} tone="pink" loading={!sum} />
        <StatCard label="Template uses" value={fmtNum(sum?.totalUses)} icon={<MousePointerClick className="w-5 h-5" />} tone="blue" loading={!sum} hint="opened or customized" />
        <StatCard label="Saves" value={fmtNum(sum?.totalSaves)} icon={<Bookmark className="w-5 h-5" />} tone="lilac" loading={!sum} />
      </div>

      <Card padded={false}>
        <div className="flex flex-col xl:flex-row xl:flex-wrap gap-3 p-4 border-b border-adm-line">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search templates by name or tag" className="xl:w-72" />
          <Segmented
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'published', label: 'Published' },
              { value: 'unpublished', label: 'Unpublished' },
              { value: 'featured', label: 'Featured' },
              { value: 'custom', label: 'Added here' },
              { value: 'deleted', label: `Deleted${sum?.deleted ? ` (${sum.deleted})` : ''}` },
            ]}
          />
          <div className="flex gap-2 xl:ml-auto">
            <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="w-44" aria-label="Category">
              <option value="all">All categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
            <Select value={shape} onChange={(e) => { setShape(e.target.value); setPage(1); }} className="w-36" aria-label="Shape">
              <option value="all">All shapes</option>
              {['ROUND', 'RECTANGULAR', 'OVAL', 'SQUARE'].map((x) => (
                <option key={x} value={x}>
                  {titleCase(x.toLowerCase())}
                </option>
              ))}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-40" aria-label="Sort">
              <option value="order">Catalog order</option>
              <option value="uses">Most used</option>
              <option value="saves">Most saved</option>
              <option value="newest">Newest</option>
              <option value="title">Title A–Z</option>
            </Select>
          </div>
        </div>
        {params.get('tag') && (
          <div className="px-4 pt-3">
            <Link href="/admin/templates"><Badge tone="blue">Tag: {params.get('tag')} ✕</Badge></Link>
          </div>
        )}

        <div className="p-4">
          {list.error && !list.data ? (
            <ErrorState message={list.error} onRetry={list.reload} />
          ) : list.loading && !list.data ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-60" />
              ))}
            </div>
          ) : list.data.items.length === 0 ? (
            <EmptyState icon={<LayoutTemplate className="w-6 h-6" />} title="No templates found" text="Try another search or filter." />
          ) : (
            <div className={cx('grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 transition-opacity', list.loading && 'opacity-60')}>
              {list.data.items.map((t: any) => (
                <div key={t.id} className={cx('group adm-lift relative rounded-2xl border bg-white p-3 flex flex-col', t.published && !t.deleted ? 'border-adm-line' : 'border-dashed border-[#d6dae7]')}>
                  <button onClick={() => setOpenId(t.id)} className="text-left flex-1">
                    <div className={cx('relative rounded-xl bg-[#fafbfe] py-3', (!t.published || t.deleted) && 'opacity-55')}>
                      {t.previewImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={assetUrl(t.previewImage)} alt="" className="h-[96px] w-full object-contain" />
                      ) : (
                        <StampPreview design={{ ...t, elements: t.defaultData.elements, inkColor: '#1a47b0' }} size={96} />
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-2.5 flex-wrap">
                      {t.deleted ? <Badge tone="red">Deleted</Badge> : t.published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}
                      {t.featured && <Badge tone="amber">Featured</Badge>}
                      {t.source === 'custom' && <Badge tone="violet">Added</Badge>}
                      {t.isPremium && <Crown className="w-3.5 h-3.5 text-adm-peach-ink" aria-label="Premium" />}
                    </div>
                    <div className="text-[13px] font-semibold line-clamp-2 mt-1.5 min-h-[36px]">{t.title}</div>
                    <div className="text-[11px] text-adm-faint">{catLabel(t.category)} · {t.widthMm}×{t.heightMm}mm</div>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-adm-muted">
                      <span className="inline-flex items-center gap-1" title="Times opened or customized"><MousePointerClick className="w-3 h-3" />{fmtNum(t.uses)}</span>
                      <span className="inline-flex items-center gap-1" title="Users who saved it"><Bookmark className="w-3 h-3" />{fmtNum(t.saves)}</span>
                    </div>
                  </button>
                  {!t.deleted && (
                    <div className="flex gap-1 mt-3 pt-3 border-t border-adm-line">
                      <button
                        onClick={() => quick(t, { published: !t.published }, t.published ? 'Template unpublished' : 'Template published')}
                        className="flex-1 h-8 rounded-lg text-[11px] font-semibold text-adm-muted hover:bg-adm-bg hover:text-adm-ink inline-flex items-center justify-center gap-1"
                      >
                        {t.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {t.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        onClick={() => quick(t, { featured: !t.featured }, t.featured ? 'Removed from featured' : 'Template featured')}
                        className={cx('w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-adm-bg', t.featured ? 'text-adm-peach-ink' : 'text-adm-faint hover:text-adm-ink')}
                        aria-label={t.featured ? 'Unfeature' : 'Feature'}
                        title={t.featured ? 'Unfeature' : 'Feature'}
                      >
                        <Star className={cx('w-4 h-4', t.featured && 'fill-current')} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {list.data && <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} pageSize={list.data.pageSize} onPage={setPage} />}
        </div>
      </Card>

      <TemplateDrawer id={openId} cats={cats} onClose={() => setOpenId(null)} onChanged={list.reload} />
      <AddTemplateModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(t) => {
          setAdding(false);
          list.reload();
          setOpenId(t.id);
        }}
      />
    </div>
  );
}

function TemplateDrawer({ id, cats, onClose, onChanged }: { id: string | null; cats: { id: string; label: string }[]; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [t, setT] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | 'delete' | 'purge'>(null);

  useEffect(() => {
    if (!id) return;
    setT(null);
    adminFetch<any>(`/templates/${encodeURIComponent(id)}`)
      .then((r) => {
        setT(r.template);
        setForm({
          title: r.template.title,
          description: r.template.description,
          category: r.template.category,
          tags: r.template.tags.join(', '),
          isPremium: r.template.isPremium,
          sortOrder: r.template.sortOrder ?? '',
          previewImage: r.template.previewImage,
        });
      })
      .catch((e) => {
        toast(e.message, 'error');
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const save = async (body: any, key: string, msg = 'Template saved') => {
    setBusy(key);
    try {
      const r = await adminFetch<any>(`/templates/${encodeURIComponent(t.id)}`, { method: 'PATCH', json: body });
      setT(r.template);
      toast(msg);
      onChanged();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy('delete');
    try {
      await adminFetch(`/templates/${encodeURIComponent(t.id)}${confirm === 'purge' ? '?permanent=true' : ''}`, { method: 'DELETE' });
      toast(confirm === 'purge' ? 'Template permanently deleted' : 'Template deleted — you can restore it from the Deleted filter');
      setConfirm(null);
      onChanged();
      onClose();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Drawer
        open={!!id}
        onClose={onClose}
        title={t ? t.title : 'Template'}
        footer={
          t ? (
            t.deleted ? (
              <>
                {t.source === 'custom' && (
                  <Button variant="ghost" className="text-adm-danger mr-auto" onClick={() => setConfirm('purge')}>
                    Delete permanently
                  </Button>
                )}
                <Button icon={<RotateCcw className="w-4 h-4" />} loading={busy === 'restore'} onClick={() => save({ deleted: false }, 'restore', 'Template restored')}>
                  Restore template
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" className="text-adm-danger mr-auto" icon={<Trash2 className="w-4 h-4" />} onClick={() => setConfirm('delete')}>
                  Delete
                </Button>
                <Button
                  icon={<Save className="w-4 h-4" />}
                  loading={busy === 'save'}
                  onClick={() =>
                    save(
                      {
                        title: form.title,
                        description: form.description,
                        category: form.category,
                        tags: String(form.tags).split(',').map((x: string) => x.trim()).filter(Boolean),
                        isPremium: form.isPremium,
                        sortOrder: form.sortOrder === '' ? null : Number(form.sortOrder),
                        ...(t.source === 'custom' ? { previewImage: form.previewImage } : {}),
                      },
                      'save'
                    )
                  }
                >
                  Save changes
                </Button>
              </>
            )
          ) : undefined
        }
      >
        {!t ? (
          <div className="space-y-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-40" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[radial-gradient(circle_at_center,#ffffff,#f1f4fb)] border border-adm-line p-6">
              <StampPreview design={{ ...t, elements: t.defaultData.elements, inkColor: '#1a47b0' }} size={220} />
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-adm-blue p-3">
                <div className="text-lg font-bold text-adm-blue-ink tabular-nums">{fmtNum(t.opens)}</div>
                <div className="text-[11px] text-adm-blue-ink opacity-80">Studio opens</div>
              </div>
              <div className="rounded-xl bg-adm-pink p-3">
                <div className="text-lg font-bold text-adm-pink-ink tabular-nums">{fmtNum(t.customizes)}</div>
                <div className="text-[11px] text-adm-pink-ink opacity-80">Quick customizes</div>
              </div>
              <div className="rounded-xl bg-adm-lilac p-3">
                <div className="text-lg font-bold text-adm-lilac-ink tabular-nums">{fmtNum(t.saves)}</div>
                <div className="text-[11px] text-adm-lilac-ink opacity-80">Saves</div>
              </div>
            </div>
            <p className="text-xs text-adm-faint -mt-3">
              {t.lastUsedAt ? `Last used ${timeAgo(t.lastUsedAt)}` : 'Not used yet'} · {t.source === 'builtin' ? 'Built-in template' : 'Added from the dashboard'} · ID <code className="font-mono">{t.id}</code>
            </p>

            {!t.deleted && (
              <div className="rounded-2xl border border-adm-line divide-y divide-adm-line">
                <div className="flex items-center gap-3 p-4">
                  <Eye className="w-4 h-4 text-adm-muted" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Published</div>
                    <div className="text-xs text-adm-faint">Shown on the public templates page</div>
                  </div>
                  <Toggle checked={t.published} disabled={busy === 'pub'} onChange={(v) => save({ published: v }, 'pub', v ? 'Template published' : 'Template unpublished')} label="Published" />
                </div>
                <div className="flex items-center gap-3 p-4">
                  <Sparkles className="w-4 h-4 text-adm-muted" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold">Featured</div>
                    <div className="text-xs text-adm-faint">Listed in “Featured designs” at the top of the catalog</div>
                  </div>
                  <Toggle checked={t.featured} disabled={busy === 'feat'} onChange={(v) => save({ featured: v }, 'feat', v ? 'Template featured' : 'Removed from featured')} label="Featured" />
                </div>
              </div>
            )}

            {!t.deleted && (
              <div className="space-y-4">
                <Field label="Title">
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </Field>
                <Field label="Description">
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Category">
                    <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                      {cats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Sort position" hint="Lower numbers list first; empty = default order">
                    <Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} placeholder="Default" />
                  </Field>
                </div>
                <Field label="Tags" hint="Comma separated — used by the catalog search">
                  <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
                </Field>
                <div className="flex items-center justify-between rounded-2xl border border-adm-line p-4">
                  <div>
                    <div className="text-sm font-semibold">Premium template</div>
                    <div className="text-xs text-adm-faint">Marks the template as premium in its data</div>
                  </div>
                  <Toggle checked={!!form.isPremium} onChange={(v) => setForm({ ...form, isPremium: v })} label="Premium" />
                </div>
                {t.source === 'builtin' && <p className="text-xs text-adm-faint">The stamp design itself is part of the built-in catalog and is edited in code; here you control how it’s listed.</p>}
              </div>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        danger
        loading={busy === 'delete'}
        title={confirm === 'purge' ? 'Delete permanently?' : 'Delete this template?'}
        message={
          confirm === 'purge'
            ? 'This template will be removed for good. Users who saved it will see it as “Removed template”.'
            : 'The template is removed from the public catalog. You can restore it later from the Deleted filter.'
        }
        confirmLabel={confirm === 'purge' ? 'Delete permanently' : 'Delete template'}
      />
    </>
  );
}

export default function TemplatesAdminPage() {
  return (
    <Suspense fallback={null}>
      <TemplatesContent />
    </Suspense>
  );
}

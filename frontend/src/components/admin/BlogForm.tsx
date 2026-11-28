'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, Save, Send, CalendarClock, Trash2, ExternalLink, Globe, Search as SearchIcon } from 'lucide-react';
import { adminFetch, assetUrl } from '@/lib/admin-api';
import { useAdmin, useToast } from './AdminProviders';
import { Badge, Button, Card, ConfirmModal, Field, Input, Modal, Select, Skeleton, StatusBadge, Textarea, cx, fmtDate } from './ui';
import { ImageUpload } from './widgets';

const RichTextEditor = dynamic(() => import('./RichTextEditor'), { ssr: false, loading: () => <Skeleton className="h-[480px]" /> });

export interface BlogDraft {
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  featuredImage: string;
  ogImage: string;
  categoryId: string;
  tags: string;
  authorName: string;
  status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED';
  publishAt: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  replacesBuiltin?: string;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

const toLocalInput = (d?: string | null) => {
  if (!d) return '';
  const x = new Date(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};

export const emptyDraft = (author = 'StampDraw Team'): BlogDraft => ({
  title: '',
  slug: '',
  excerpt: '',
  contentHtml: '',
  featuredImage: '',
  ogImage: '',
  categoryId: '',
  tags: '',
  authorName: author,
  status: 'DRAFT',
  publishAt: '',
  metaTitle: '',
  metaDescription: '',
  metaKeywords: '',
});

export function postToDraft(p: any): BlogDraft {
  return {
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt || '',
    contentHtml: p.contentHtml || '',
    featuredImage: p.featuredImage || '',
    ogImage: p.ogImage || '',
    categoryId: p.categoryId || '',
    tags: (p.tags || []).join(', '),
    authorName: p.authorName || '',
    status: p.status,
    publishAt: toLocalInput(p.publishAt),
    metaTitle: p.metaTitle || '',
    metaDescription: p.metaDescription || '',
    metaKeywords: p.metaKeywords || '',
    replacesBuiltin: p.replacesBuiltin,
  };
}

export function BlogForm({ initial, post }: { initial: BlogDraft; post?: any }) {
  const router = useRouter();
  const toast = useToast();
  const { admin } = useAdmin();
  const [d, setD] = useState<BlogDraft>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.slug);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<{ field?: string; message?: string }>({});
  const [preview, setPreview] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    adminFetch<any>('/blog-categories')
      .then((r) => setCats(r.categories))
      .catch(() => setCats([]));
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof BlogDraft>(k: K, v: BlogDraft[K]) => {
    setDirty(true);
    setD((x) => {
      const next = { ...x, [k]: v };
      if (k === 'title' && !slugTouched) next.slug = slugify(String(v));
      return next;
    });
  };

  const submit = async (status: BlogDraft['status'], publishAt?: string) => {
    setBusy(status);
    setErr({});
    try {
      const body = {
        ...d,
        status,
        publishAt: status === 'SCHEDULED' && publishAt ? new Date(publishAt).toISOString() : undefined,
        tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean),
      };
      const res = post
        ? await adminFetch<any>(`/blogs/${post.id}`, { method: 'PUT', json: body })
        : await adminFetch<any>('/blogs', { method: 'POST', json: body });
      setDirty(false);
      toast(status === 'PUBLISHED' ? 'Post published — it’s live on the blog' : status === 'SCHEDULED' ? `Scheduled for ${fmtDate(publishAt, true)}` : 'Draft saved');
      setScheduleOpen(false);
      if (!post) router.replace(`/admin/blogs/${res.post.id}`);
      else router.refresh();
      setD(postToDraft(res.post));
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const del = async () => {
    setBusy('delete');
    try {
      await adminFetch(`/blogs/${post.id}`, { method: 'DELETE' });
      setDirty(false);
      toast('Post deleted');
      router.replace('/admin/blogs');
    } catch (e: any) {
      toast(e.message, 'error');
      setBusy(null);
    }
  };

  const fe = (f: string) => (err.field === f ? err.message : undefined);
  const metaTitle = d.metaTitle || d.title || 'Post title';
  const metaDesc = d.metaDescription || d.excerpt || 'A short description of the article for search engines.';
  const catName = useMemo(() => cats.find((c) => c.id === d.categoryId)?.name || 'Articles', [cats, d.categoryId]);
  const live = post?.live;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/blogs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-adm-muted hover:text-adm-ink">
            <ArrowLeft className="w-4 h-4" /> All posts
          </Link>
          <div className="flex items-center gap-2 mt-2">
            <h1 className="text-2xl font-bold tracking-tight truncate text-adm-ink">{post ? 'Edit post' : 'New blog post'}</h1>
            {post && <StatusBadge status={live ? 'PUBLISHED' : post.status} />}
            {d.replacesBuiltin && <Badge tone="violet">Replaces built-in article</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {post && live && (
            <a href={`/blogs/${post.slug}`} target="_blank" rel="noreferrer">
              <Button variant="ghost" icon={<ExternalLink className="w-4 h-4" />}>View live</Button>
            </a>
          )}
          <Button variant="secondary" icon={<Eye className="w-4 h-4" />} onClick={() => setPreview(true)}>
            Preview
          </Button>
          <Button variant="secondary" icon={<Save className="w-4 h-4" />} loading={busy === 'DRAFT'} onClick={() => submit('DRAFT')}>
            {live ? 'Unpublish to draft' : 'Save draft'}
          </Button>
          <Button variant="soft" icon={<CalendarClock className="w-4 h-4" />} onClick={() => setScheduleOpen(true)}>
            Schedule
          </Button>
          <Button icon={<Send className="w-4 h-4" />} loading={busy === 'PUBLISHED'} onClick={() => submit('PUBLISHED')}>
            {live ? 'Update' : 'Publish'}
          </Button>
        </div>
      </div>

      {post?.status === 'SCHEDULED' && !live && (
        <div className="rounded-2xl bg-adm-peach px-4 py-3 text-sm text-adm-peach-ink flex items-center gap-2">
          <CalendarClock className="w-4 h-4" /> Scheduled to go live {fmtDate(post.publishAt, true)}.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-4">
          <Card>
            <div className="space-y-4">
              <Field label="Title" error={fe('title')}>
                <Input value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="An engaging, descriptive title" className="h-12 text-lg font-semibold" />
              </Field>
              <Field label="URL slug" error={fe('slug')} hint={<>stamiox.com/blogs/<b className="text-adm-ink">{d.slug || 'your-post-url'}</b></>}>
                <Input
                  value={d.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set('slug', slugify(e.target.value) || e.target.value.toLowerCase());
                  }}
                  placeholder="generated-from-the-title"
                  disabled={!!d.replacesBuiltin}
                />
              </Field>
              <Field label="Short description / excerpt" hint={`${d.excerpt.length}/400 · shown on the blog list`}>
                <Textarea value={d.excerpt} onChange={(e) => set('excerpt', e.target.value.slice(0, 400))} rows={2} placeholder="One or two sentences that make people want to read on." />
              </Field>
            </div>
          </Card>
          <div>
            <RichTextEditor value={d.contentHtml} onChange={(html) => set('contentHtml', html)} />
            {fe('contentHtml') && <p className="text-xs text-adm-danger mt-2">{fe('contentHtml')}</p>}
          </div>
        </div>

        <div className="space-y-4 xl:sticky xl:top-24">
          <Card title="Featured image">
            <ImageUpload value={d.featuredImage} onChange={(v) => set('featuredImage', v)} label="Upload featured image" />
          </Card>
          <Card title="Details">
            <div className="space-y-4">
              <Field label="Category" error={fe('categoryId')}>
                <Select value={d.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                  <option value="">No category</option>
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tags" hint="Comma separated">
                <Input value={d.tags} onChange={(e) => set('tags', e.target.value)} placeholder="laser, typography" />
              </Field>
              <Field label="Author">
                <Input value={d.authorName} onChange={(e) => set('authorName', e.target.value)} placeholder={admin?.name} />
              </Field>
            </div>
          </Card>
          <Card title={<span className="inline-flex items-center gap-2"><SearchIcon className="w-4 h-4" />SEO</span>}>
            <div className="space-y-4">
              <div className="rounded-xl border border-adm-line p-3 bg-[#fafbfe]">
                <div className="text-[11px] text-adm-faint truncate flex items-center gap-1"><Globe className="w-3 h-3" />stamiox.com › blogs › {d.slug || '…'}</div>
                <div className="text-[15px] text-[#1a0dab] font-medium line-clamp-1 mt-0.5">{metaTitle}</div>
                <div className="text-xs text-adm-muted line-clamp-2 mt-0.5">{metaDesc}</div>
              </div>
              <Field label="Meta title" hint={`${(d.metaTitle || d.title).length}/60 recommended`}>
                <Input value={d.metaTitle} onChange={(e) => set('metaTitle', e.target.value)} placeholder={d.title || 'Defaults to the post title'} />
              </Field>
              <Field label="Meta description" hint={`${(d.metaDescription || d.excerpt).length}/160 recommended`}>
                <Textarea value={d.metaDescription} onChange={(e) => set('metaDescription', e.target.value)} rows={3} placeholder="Defaults to the excerpt" />
              </Field>
              <Field label="Keywords (optional)">
                <Input value={d.metaKeywords} onChange={(e) => set('metaKeywords', e.target.value)} placeholder="rubber stamp, seal design" />
              </Field>
              <Field label="Social sharing image (optional)" hint="Defaults to the featured image">
                <ImageUpload value={d.ogImage} onChange={(v) => set('ogImage', v)} aspect="aspect-[1.91/1]" label="Upload OG image" />
              </Field>
            </div>
          </Card>
          {post && (
            <Button variant="ghost" className="w-full text-adm-danger" icon={<Trash2 className="w-4 h-4" />} onClick={() => setConfirmDel(true)}>
              Delete this post
            </Button>
          )}
        </div>
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title="Preview" width="max-w-4xl">
        <article className="max-w-3xl mx-auto py-4">
          <div className="text-center">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-200">{catName}</span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-4 leading-tight">{d.title || 'Untitled post'}</h1>
            {d.excerpt && <p className="text-slate-500 mt-3">{d.excerpt}</p>}
            <p className="text-xs text-slate-400 mt-3">By {d.authorName || admin?.name}</p>
          </div>
          {d.featuredImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(d.featuredImage)} alt="" className="w-full rounded-2xl mt-8 aspect-[16/8] object-cover" />
          )}
          {/* the editor only emits markup from its own schema; the server sanitises again on save */}
          <div className="blog-html mt-8" dangerouslySetInnerHTML={{ __html: d.contentHtml || '<p><em>No content yet.</em></p>' }} />
        </article>
      </Modal>

      <ScheduleModal open={scheduleOpen} onClose={() => setScheduleOpen(false)} initial={d.publishAt} busy={busy === 'SCHEDULED'} error={fe('publishAt')} onSchedule={(when) => submit('SCHEDULED', when)} />
      <ConfirmModal
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={del}
        danger
        loading={busy === 'delete'}
        title="Delete this post?"
        message={<>“{d.title}” will be removed{live ? ' from the public blog' : ''}. This cannot be undone.</>}
        confirmLabel="Delete post"
      />
    </div>
  );
}

function ScheduleModal({ open, onClose, initial, onSchedule, busy, error }: { open: boolean; onClose: () => void; initial: string; onSchedule: (when: string) => void; busy: boolean; error?: string }) {
  const [when, setWhen] = useState(initial || toLocalInput(new Date(Date.now() + 24 * 3600 * 1000).toISOString()));
  useEffect(() => {
    if (open) setWhen(initial || toLocalInput(new Date(Date.now() + 24 * 3600 * 1000).toISOString()));
  }, [open, initial]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Schedule publication"
      width="max-w-sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSchedule(when)} loading={busy} disabled={!when}>
            Schedule
          </Button>
        </>
      }
    >
      <Field label="Publish on" error={error} hint="Uses your computer’s time zone. The post goes live automatically.">
        <Input type="datetime-local" value={when} min={toLocalInput(new Date().toISOString())} onChange={(e) => setWhen(e.target.value)} className={cx(error && 'border-adm-danger')} />
      </Field>
    </Modal>
  );
}

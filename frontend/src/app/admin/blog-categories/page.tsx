'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, Tags, FileText } from 'lucide-react';
import { useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Button, ConfirmModal, EmptyState, ErrorState, Field, IconButton, Input, Modal, PageHeader, Skeleton } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';
import { BLOG_POSTS } from '@/data/blogs';

const TONES = [
  'bg-adm-blue text-adm-blue-ink',
  'bg-adm-pink text-adm-pink-ink',
  'bg-adm-lilac text-adm-lilac-ink',
  'bg-adm-mint text-adm-mint-ink',
  'bg-adm-peach text-adm-peach-ink',
];

export default function BlogCategoriesPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useAdminData<any>('/blog-categories');
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<any | null>(null);

  const open = (c: any | 'new') => {
    setErr('');
    setEditing(c);
    setForm(c === 'new' ? { name: '', description: '' } : { name: c.name, description: c.description || '' });
  };
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      if (editing === 'new') await adminFetch('/blog-categories', { method: 'POST', json: form });
      else await adminFetch(`/blog-categories/${editing.id}`, { method: 'PATCH', json: form });
      toast('Category saved');
      setEditing(null);
      reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await adminFetch(`/blog-categories/${del.id}`, { method: 'DELETE' });
      toast('Category deleted');
      setDel(null);
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  /** dashboard posts + the site's built-in articles in this category */
  const articleCount = (c: any) => c.posts + BLOG_POSTS.filter((p) => p.category === c.name).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog Categories"
        subtitle="Group articles so readers can filter the blog."
        actions={
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => open('new')}>
            Add category
          </Button>
        }
      />

      {error && !data ? (
        <div className="adm-card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      ) : loading && !data ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : data.categories.length === 0 ? (
        <div className="adm-card">
          <EmptyState icon={<Tags className="w-6 h-6" />} title="No categories yet" action={<Button onClick={() => open('new')}>Add category</Button>} />
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.categories.map((c: any, i: number) => {
            const n = articleCount(c);
            return (
              <div key={c.id} className="group adm-card adm-lift p-5 flex flex-col">
                <div className="flex items-start gap-3">
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${TONES[i % TONES.length]}`}>
                    <Tags className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold text-adm-ink truncate">{c.name}</h3>
                    <p className="text-xs text-adm-faint font-mono truncate">/{c.slug}</p>
                  </div>
                  <div className="flex -mr-2 -mt-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <IconButton label={`Edit ${c.name}`} onClick={() => open(c)} className="w-8 h-8">
                      <Pencil className="w-4 h-4" />
                    </IconButton>
                    <IconButton label={`Delete ${c.name}`} onClick={() => setDel(c)} className="w-8 h-8 hover:text-adm-danger">
                      <Trash2 className="w-4 h-4" />
                    </IconButton>
                  </div>
                </div>
                <p className={`mt-3 text-[13px] leading-relaxed flex-1 ${c.description ? 'text-adm-muted' : 'text-adm-faint italic'}`}>
                  {c.description || 'No description'}
                </p>
                <Link
                  href={`/admin/blogs?category=${encodeURIComponent(c.name)}`}
                  className="mt-4 inline-flex items-center gap-1.5 self-start text-xs font-semibold text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff] rounded-lg px-2.5 py-1.5 transition"
                >
                  <FileText className="w-3.5 h-3.5" /> {n} article{n === 1 ? '' : 's'}
                </Link>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => open('new')}
            className="rounded-[16px] border-2 border-dashed border-adm-line hover:border-adm-accent hover:bg-[#f7f9ff] min-h-[150px] flex flex-col items-center justify-center gap-2 text-adm-muted hover:text-adm-brand transition"
          >
            <Plus className="w-6 h-6" />
            <span className="text-sm font-semibold">Add category</span>
          </button>
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add category' : 'Edit category'}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} loading={busy}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name" error={err || undefined}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tutorials" autoFocus />
          </Field>
          <Field label="Description (optional)" hint="A short line about what goes in this category.">
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
      </Modal>
      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        loading={busy}
        danger
        title="Delete category?"
        message={del?.posts ? <>“{del.name}” is used by {del.posts} post(s). Move them to another category first.</> : <>“{del?.name}” will be removed.</>}
        confirmLabel="Delete"
      />
    </div>
  );
}

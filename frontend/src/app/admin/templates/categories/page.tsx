'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FolderTree, Plus, Pencil, Trash2, ArrowUp, ArrowDown, ExternalLink, ChevronDown } from 'lucide-react';
import { useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Button, Card, ConfirmModal, EmptyState, ErrorState, Field, IconButton, Input, Modal, PageHeader, SearchInput, Skeleton, cx } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';

const TAG_PREVIEW = 40;

export default function TemplateCategoriesPage() {
  const toast = useToast();
  const router = useRouter();
  const cats = useAdminData<any>('/template-categories');
  const tags = useAdminData<any>('/template-tags');
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ label: '', description: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<any | null>(null);
  const [tagQ, setTagQ] = useState('');
  const [showAllTags, setShowAllTags] = useState(false);
  const [tagMenu, setTagMenu] = useState<string | null>(null);
  const [tagRename, setTagRename] = useState<{ from: string; to: string } | null>(null);
  const [tagDel, setTagDel] = useState<string | null>(null);

  const openEdit = (c: any | 'new') => {
    setErr('');
    setEditing(c);
    setForm(c === 'new' ? { label: '', description: '' } : { label: c.label, description: c.description || '' });
  };
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      if (editing === 'new') await adminFetch('/template-categories', { method: 'POST', json: form });
      else await adminFetch(`/template-categories/${editing.id}`, { method: 'PATCH', json: form });
      toast(editing === 'new' ? 'Category added' : 'Category saved');
      setEditing(null);
      cats.reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const move = async (i: number, dir: -1 | 1) => {
    const list = [...cats.data.categories];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    cats.setData({ ...cats.data, categories: list });
    try {
      await Promise.all(list.map((c: any, k: number) => (c.sortOrder !== k ? adminFetch(`/template-categories/${c.id}`, { method: 'PATCH', json: { sortOrder: k } }) : null)));
    } catch (e: any) {
      toast(e.message, 'error');
    }
    cats.reload();
  };
  const remove = async () => {
    setBusy(true);
    try {
      await adminFetch(`/template-categories/${del.id}`, { method: 'DELETE' });
      toast('Category deleted');
      setDel(null);
      cats.reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const renameTag = async (from: string, to: string) => {
    setBusy(true);
    try {
      const r = await adminFetch<any>('/template-tags/rename', { method: 'POST', json: { from, to } });
      toast(to ? `Renamed on ${r.changed} template(s)` : `Removed from ${r.changed} template(s)`);
      setTagRename(null);
      setTagDel(null);
      tags.reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const allTags: { tag: string; count: number }[] = tags.data?.tags || [];
  const matching = allTags.filter((t) => !tagQ || t.tag.includes(tagQ.toLowerCase()));
  const visibleTags = tagQ || showAllTags ? matching : matching.slice(0, TAG_PREVIEW);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Tags"
        subtitle="How templates are grouped on the website."
        actions={
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => openEdit('new')}>
            Add category
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-4 items-start">
        {/* ── categories ── */}
        <Card title="Categories" action={<span className="text-xs text-adm-faint">{cats.data?.categories.length || 0} · shown in this order on the site</span>}>
          {cats.error && !cats.data ? (
            <ErrorState message={cats.error} onRetry={cats.reload} />
          ) : !cats.data ? (
            <Skeleton className="h-72" />
          ) : cats.data.categories.length === 0 ? (
            <EmptyState icon={<FolderTree className="w-6 h-6" />} title="No categories yet" />
          ) : (
            <ul className="-mx-2">
              {cats.data.categories.map((c: any, i: number) => (
                <li key={c.id} className="group flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-adm-bg transition-colors">
                  <span className="w-6 text-center text-xs font-bold text-adm-faint tabular-nums">{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/templates?category=${c.id}`)}
                    className="flex-1 min-w-0 text-left"
                    title="See the templates in this category"
                  >
                    <span className="block text-[14px] font-semibold text-adm-ink truncate">{c.label}</span>
                    {c.description && <span className="block text-xs text-adm-faint truncate">{c.description}</span>}
                  </button>
                  {/* actions appear on hover (always visible on touch screens) */}
                  <div className="flex items-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="w-8 h-8">
                      <ArrowUp className="w-4 h-4" />
                    </IconButton>
                    <IconButton label="Move down" disabled={i === cats.data.categories.length - 1} onClick={() => move(i, 1)} className="w-8 h-8">
                      <ArrowDown className="w-4 h-4" />
                    </IconButton>
                    <IconButton label="Edit" onClick={() => openEdit(c)} className="w-8 h-8">
                      <Pencil className="w-4 h-4" />
                    </IconButton>
                    <IconButton label="Delete" onClick={() => setDel(c)} className="w-8 h-8 hover:text-adm-danger">
                      <Trash2 className="w-4 h-4" />
                    </IconButton>
                  </div>
                  <span className="min-w-[44px] text-center text-xs font-bold text-adm-brand bg-adm-brand-50 rounded-full px-2.5 py-1 tabular-nums" title={`${c.templates} templates`}>
                    {c.templates}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ── tags ── */}
        <Card title="Tags" action={<span className="text-xs text-adm-faint">{allTags.length} tags · click one to edit</span>}>
          <SearchInput value={tagQ} onChange={setTagQ} placeholder="Find a tag" className="mb-4" />
          {!tags.data ? (
            <Skeleton className="h-60" />
          ) : matching.length === 0 ? (
            <p className="text-sm text-adm-faint py-6 text-center">No tags match.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {visibleTags.map((t) => (
                  <TagChip
                    key={t.tag}
                    tag={t.tag}
                    count={t.count}
                    open={tagMenu === t.tag}
                    onToggle={() => setTagMenu(tagMenu === t.tag ? null : t.tag)}
                    onClose={() => setTagMenu(null)}
                    onView={() => router.push(`/admin/templates?tag=${encodeURIComponent(t.tag)}`)}
                    onRename={() => {
                      setTagMenu(null);
                      setTagRename({ from: t.tag, to: t.tag });
                    }}
                    onRemove={() => {
                      setTagMenu(null);
                      setTagDel(t.tag);
                    }}
                  />
                ))}
              </div>
              {!tagQ && matching.length > TAG_PREVIEW && (
                <button type="button" onClick={() => setShowAllTags((s) => !s)} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-adm-brand hover:underline">
                  {showAllTags ? 'Show fewer' : `Show all ${matching.length} tags`}
                  <ChevronDown className={cx('w-3.5 h-3.5 transition-transform', showAllTags && 'rotate-180')} />
                </button>
              )}
            </>
          )}
        </Card>
      </div>

      {/* add / edit category */}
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
            <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Education & School" autoFocus />
          </Field>
          <Field label="Description (optional)">
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
      </Modal>

      {/* rename tag */}
      <Modal
        open={!!tagRename}
        onClose={() => setTagRename(null)}
        title="Rename tag"
        width="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTagRename(null)}>
              Cancel
            </Button>
            <Button onClick={() => tagRename && tagRename.to.trim() && renameTag(tagRename.from, tagRename.to.trim())} loading={busy} disabled={!tagRename?.to.trim()}>
              Rename
            </Button>
          </>
        }
      >
        <Field label="New name" hint="Changes the tag on every template that has it.">
          <Input
            value={tagRename?.to ?? ''}
            onChange={(e) => tagRename && setTagRename({ ...tagRename, to: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && tagRename?.to.trim() && renameTag(tagRename.from, tagRename.to.trim())}
            autoFocus
          />
        </Field>
      </Modal>

      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        loading={busy}
        danger
        title="Delete category?"
        message={del?.templates ? <>“{del.label}” still has {del.templates} template(s). Move them to another category first.</> : <>“{del?.label}” will be removed.</>}
        confirmLabel="Delete"
      />
      <ConfirmModal
        open={!!tagDel}
        onClose={() => setTagDel(null)}
        onConfirm={() => tagDel && renameTag(tagDel, '')}
        loading={busy}
        danger
        title="Remove tag?"
        message={<>The tag “{tagDel}” will be removed from every template that has it.</>}
        confirmLabel="Remove tag"
      />
    </div>
  );
}

/** a plain tag chip; clicking it opens a small menu */
function TagChip({
  tag,
  count,
  open,
  onToggle,
  onClose,
  onView,
  onRename,
  onRemove,
}: {
  tag: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onView: () => void;
  onRename: () => void;
  onRemove: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cx(
          'inline-flex items-center gap-1.5 h-8 pl-3 pr-2 rounded-full text-[13px] font-medium border transition-colors',
          open ? 'bg-adm-brand text-white border-adm-brand' : 'bg-white text-adm-ink border-adm-line hover:border-adm-accent hover:text-adm-brand'
        )}
      >
        {tag}
        <span className={cx('text-[11px] tabular-nums rounded-full px-1.5', open ? 'bg-white/20 text-white' : 'bg-adm-bg text-adm-muted')}>{count}</span>
      </button>
      {open && (
        <div className="adm-pop absolute left-0 top-full mt-1.5 z-20 w-44 bg-white rounded-xl border border-adm-line shadow-[var(--adm-shadow-lg)] p-1.5">
          <MenuItem icon={ExternalLink} onClick={onView}>
            View templates
          </MenuItem>
          <MenuItem icon={Pencil} onClick={onRename}>
            Rename
          </MenuItem>
          <MenuItem icon={Trash2} onClick={onRemove} danger>
            Remove
          </MenuItem>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: React.ElementType; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium', danger ? 'text-adm-danger hover:bg-adm-danger-50' : 'text-adm-ink hover:bg-adm-bg')}
    >
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileUp, Stamp, Check, ChevronDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { adminFetch, qs } from '@/lib/admin-api';
import { useToast } from './AdminProviders';
import { Button, Field, Input, Modal, SearchInput, Segmented, Select, Textarea, Toggle, cx } from './ui';
import { ImageUpload, StampPreview } from './widgets';

export interface TemplateCategory {
  id: string;
  label: string;
  description?: string;
  sortOrder: number;
  templates: number;
}

export function useTemplateCategories() {
  const [cats, setCats] = useState<TemplateCategory[]>([]);
  useEffect(() => {
    adminFetch<{ categories: TemplateCategory[] }>('/template-categories')
      .then((r) => setCats(r.categories))
      .catch(() => setCats([]));
  }, []);
  return cats;
}

/**
 * Add a template to the public catalog from a user's saved stamp design or from a Studio
 * template file (.stampdraw.json, or an older .stamiox.json). The design data is copied exactly as the Studio saved it.
 */
export function AddTemplateModal({ open, onClose, onCreated, projectId }: { open: boolean; onClose: () => void; onCreated: (t: any) => void; projectId?: string }) {
  const toast = useToast();
  const cats = useTemplateCategories();
  const [source, setSource] = useState<'stamp' | 'file'>('stamp');
  const [q, setQ] = useState('');
  const [stamps, setStamps] = useState<any[]>([]);
  const [picked, setPicked] = useState<any | null>(null);
  const [file, setFile] = useState<any | null>(null);
  const [fileName, setFileName] = useState('');
  const [form, setForm] = useState({ title: '', description: '', category: '', tags: '', isPremium: false, published: true, featured: false, previewImage: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: string; message?: string }>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr({});
    setFile(null);
    setFileName('');
    setForm({ title: '', description: '', category: '', tags: '', isPremium: false, published: true, featured: false, previewImage: '' });
    setPicked(null);
    setSource('stamp');
    setMore(false);
    setStep(projectId ? 2 : 1); // from a stamp's page the design is already chosen
    if (projectId) {
      adminFetch<{ stamp: any }>(`/stamps/${projectId}`)
        .then((r) => {
          setPicked(r.stamp);
          setForm((f) => ({ ...f, title: r.stamp.title, description: r.stamp.description }));
        })
        .catch(() => {});
    }
  }, [open, projectId]);

  useEffect(() => {
    if (!open || source !== 'stamp' || projectId) return;
    adminFetch<any>(`/stamps${qs({ q, pageSize: 12 })}`)
      .then((r) => setStamps(r.items))
      .catch(() => setStamps([]));
  }, [open, source, q, projectId]);

  useEffect(() => {
    if (!form.category && cats.length) setForm((f) => ({ ...f, category: cats[0].id }));
  }, [cats, form.category]);

  const readFile = async (f?: File | null) => {
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const t = Array.isArray(parsed) ? parsed[0] : Array.isArray(parsed?.templates) ? parsed.templates[0] : parsed;
      const elements = t?.defaultData?.elements ?? t?.elements ?? t?.design?.elements;
      if (!Array.isArray(elements) || !elements.length) throw new Error('No stamp design found in this file.');
      setFile(t);
      setFileName(f.name);
      setForm((x) => ({ ...x, title: x.title || String(t.title || '').slice(0, 120), description: x.description || String(t.description || '') }));
    } catch (e: any) {
      toast(e.message?.includes('JSON') ? 'This file is not a valid Studio template (.json).' : e.message, 'error');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const save = async () => {
    setBusy(true);
    setErr({});
    try {
      const body: any = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) };
      if (source === 'stamp') {
        if (!picked) throw Object.assign(new Error('Choose a stamp design'), { field: 'source' });
        body.projectId = picked.id;
      } else {
        if (!file) throw Object.assign(new Error('Upload a Studio template file'), { field: 'source' });
        body.templateFile = file;
      }
      const res = await adminFetch<{ template: any }>('/templates', { method: 'POST', json: body });
      toast(`“${res.template.title}” added to the template catalog`);
      onCreated(res.template);
    } catch (e: any) {
      setErr({ field: e.field, message: e.message });
      if (!e.field || e.field === 'source') toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const preview = source === 'stamp' ? picked : file && { widthMm: Number(file.widthMm) || 40, heightMm: Number(file.heightMm) || 40, elements: file.defaultData?.elements ?? file.elements, shape: file.shape };
  const fe = (f: string) => (err.field === f ? err.message : undefined);
  const chosen = !!preview;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-3">
          Add template
          {!projectId && <span className="text-xs font-semibold text-adm-faint">Step {step} of 2</span>}
        </span>
      }
      width="max-w-2xl"
      footer={
        step === 1 ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => setStep(2)} disabled={!chosen} icon={<ArrowRight className="w-4 h-4" />}>
              Next
            </Button>
          </>
        ) : (
          <>
            {!projectId && (
              <Button variant="ghost" className="mr-auto" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(1)}>
                Back
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} loading={busy}>
              {form.published ? 'Add template' : 'Add as hidden'}
            </Button>
          </>
        )
      }
    >
      {step === 1 ? (
        /* ── step 1: pick the design ── */
        <div className="space-y-4">
          <Segmented
            value={source}
            onChange={setSource}
            options={[
              { value: 'stamp', label: <span className="inline-flex items-center gap-1.5"><Stamp className="w-3.5 h-3.5" />A saved stamp</span> },
              { value: 'file', label: <span className="inline-flex items-center gap-1.5"><FileUp className="w-3.5 h-3.5" />A template file</span> },
            ]}
          />

          {source === 'stamp' ? (
            <>
              <SearchInput value={q} onChange={setQ} placeholder="Search stamps by title or owner" />
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto adm-scroll -mx-1 px-1 pb-1">
                {stamps.map((s) => {
                  const on = picked?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setPicked(s);
                        setForm((f) => ({ ...f, title: s.title }));
                      }}
                      className={cx(
                        'relative rounded-2xl border p-2.5 text-left transition',
                        on ? 'border-adm-brand ring-4 ring-[#4c7dff]/15 bg-adm-brand-50' : 'border-adm-line hover:border-adm-accent'
                      )}
                    >
                      {on && (
                        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-adm-brand text-white flex items-center justify-center">
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                      )}
                      <StampPreview design={s} size={64} />
                      <div className="text-[12px] font-semibold truncate mt-2">{s.title}</div>
                      <div className="text-[10.5px] text-adm-faint truncate">{s.owner.name}</div>
                    </button>
                  );
                })}
                {stamps.length === 0 && <p className="col-span-full text-sm text-adm-faint py-8 text-center">No stamps found.</p>}
              </div>
            </>
          ) : (
            <div>
              <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => readFile(e.target.files?.[0])} />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className={cx(
                  'w-full rounded-2xl border-2 border-dashed p-8 flex flex-col items-center gap-2 text-center transition',
                  file ? 'border-adm-brand bg-adm-brand-50' : 'border-adm-line hover:border-adm-accent hover:bg-[#f7f9ff]'
                )}
              >
                {file ? (
                  <>
                    <StampPreview design={{ ...preview, inkColor: '#1a47b0' }} size={110} />
                    <span className="text-sm font-semibold text-adm-ink">{fileName}</span>
                    <span className="text-xs text-adm-brand font-semibold">Choose a different file</span>
                  </>
                ) : (
                  <>
                    <span className="w-12 h-12 rounded-2xl bg-adm-brand-50 text-adm-brand flex items-center justify-center">
                      <FileUp className="w-6 h-6" />
                    </span>
                    <span className="text-sm font-semibold text-adm-ink">Choose a .stampdraw.json file</span>
                    <span className="text-xs text-adm-faint">In the Studio, use “Download template” to get one.</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── step 2: name it ── */
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-2xl bg-[#fafbfe] border border-adm-line p-3">
            <span className="w-20 h-20 rounded-xl bg-white border border-adm-line p-1.5 flex-shrink-0">
              {preview ? <StampPreview design={{ ...preview, inkColor: '#1a47b0' }} size={64} /> : null}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-adm-faint uppercase tracking-wider">Chosen design</div>
              <div className="text-sm font-semibold text-adm-ink truncate">{source === 'stamp' ? picked?.title : fileName}</div>
              {preview && <div className="text-xs text-adm-muted">{preview.widthMm} × {preview.heightMm} mm</div>}
            </div>
          </div>

          <Field label="Title" error={fe('title')}>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Round Company Seal 40mm" autoFocus />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Category" error={fe('category')}>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tags" hint="Separate with commas">
              <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="round, seal" />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-adm-line px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-adm-ink">Show on the website</div>
              <div className="text-xs text-adm-faint">Turn off to add it hidden and publish later</div>
            </div>
            <Toggle checked={form.published} onChange={(v) => setForm({ ...form, published: v })} label="Show on the website" />
          </div>

          <div>
            <button type="button" onClick={() => setMore((m) => !m)} className="inline-flex items-center gap-1 text-sm font-semibold text-adm-brand">
              More options <ChevronDown className={cx('w-4 h-4 transition-transform', more && 'rotate-180')} />
            </button>
            {more && (
              <div className="mt-4 space-y-4">
                <Field label="Description">
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
                </Field>
                <Field label="Preview image" hint="Optional — only shown in the dashboard.">
                  <ImageUpload value={form.previewImage} onChange={(v) => setForm({ ...form, previewImage: v })} aspect="aspect-[4/1]" label="Upload preview" />
                </Field>
                <div className="rounded-2xl border border-adm-line divide-y divide-adm-line">
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span>Feature at the top of the catalog</span>
                    <Toggle checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} label="Featured" />
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span>Premium template</span>
                    <Toggle checked={form.isPremium} onChange={(v) => setForm({ ...form, isPremium: v })} label="Premium" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

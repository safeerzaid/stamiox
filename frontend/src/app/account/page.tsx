'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Copy, Download, FileText, Heart, KeyRound, LayoutGrid, Loader2, LogOut, Pencil, ShieldCheck, Smartphone, Monitor, Trash2, User, Stamp, Upload, Plus, BookmarkPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useEditor } from '../../context/EditorContext';
import { authClient } from '../../lib/auth-client';
import { generateStampSvg } from '../../lib/svg-generator';
import { meFetch, formatBytes, type MyDesign, type MyExport, type MyFavourite, type MyLogin, type MyProfile, type MySession, type MySummary, type Paged } from '../../lib/account-api';
import { localOnlyFavourites, addLocalFavouritesToAccount, useFavouriteTemplates } from '../../lib/favourite-templates';
import { loadMyTemplates, importTemplateFile } from '../../lib/template-io';

type Tab = 'overview' | 'designs' | 'templates' | 'exports' | 'favourites' | 'profile' | 'security';
const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'designs', label: 'Designs', icon: Stamp },
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'exports', label: 'Downloads', icon: Download },
  { id: 'favourites', label: 'Favourites', icon: Heart },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });

/** small helper: load a paged list from the account API */
function usePaged<T>(path: string | null, page: number, reloadKey: number) {
  const [data, setData] = useState<Paged<T> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    setError(null);
    meFetch<Paged<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=12`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path, page, reloadKey]);
  return { data, error };
}

const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${className}`}>{children}</div>
);

const Pager = ({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) =>
  pages > 1 ? (
    <div className="mt-5 flex items-center justify-center gap-2 text-[15px]">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
        Previous
      </button>
      <span className="px-2 tabular-nums">
        Page {page} of {pages}
      </span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
        Next
      </button>
    </div>
  ) : null;

const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-10 text-center text-[15px] text-slate-500 dark:text-slate-400">{children}</p>;
const Failed = ({ text }: { text: string }) => (
  <p role="alert" className="py-6 text-center text-[15px] text-rose-600">
    {text}
  </p>
);
const Busy = () => (
  <div className="py-10 flex justify-center text-slate-400" role="status" aria-label="Loading">
    <Loader2 className="w-6 h-6 animate-spin" />
  </div>
);

function Preview({ shape, widthMm, heightMm, inkColor, elements }: { shape: string; widthMm: number; heightMm: number; inkColor: string; elements: any[] }) {
  const svg = useMemo(() => {
    try {
      return generateStampSvg({ widthMm, heightMm, inkColor: inkColor || '#111827', elements: elements || [], shape }).replace(/width="[^"]*mm"/, 'width="100%"').replace(/height="[^"]*mm"/, 'height="100%"');
    } catch {
      return '';
    }
  }, [shape, widthMm, heightMm, inkColor, elements]);
  return <div className="w-full aspect-square p-4 flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/* ───────────── add a template: upload a file, or design a new one ───────────── */
function TemplateTools({ onAdded }: { onAdded: () => void }) {
  const router = useRouter();
  const { resetToBlank } = useEditor();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const found = [];
      for (const f of Array.from(files).slice(0, 20)) found.push(...(await importTemplateFile(f, { shape: 'ROUND', widthMm: 40, heightMm: 40 })));
      if (!found.length) throw new Error('No stamp design was found in that file.');
      const r = await meFetch<{ added: number; skipped: string[] }>('/me/templates/import', {
        method: 'POST',
        json: { templates: found.map((t) => ({ title: t.title, shape: t.shape, widthMm: t.widthMm, heightMm: t.heightMm, inkColor: t.defaultData?.inkColor, elements: t.defaultData?.elements })) },
      });
      setMsg({ ok: r.added > 0, text: r.added ? `Added ${r.added} template${r.added > 1 ? 's' : ''}.` : 'These templates are already in your account.' });
      onAdded();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message || 'This file could not be added.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="h-12 px-5 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Upload className="w-4 h-4" aria-hidden />}
          Upload template
        </button>
        <button
          type="button"
          onClick={() => {
            resetToBlank();
            router.push('/editor');
          }}
          className="h-12 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-[16px] font-medium flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Plus className="w-4 h-4" aria-hidden />
          Design a new one
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".json,application/json,image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          aria-label="Choose template files"
          onChange={(e) => {
            upload(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      <p className="mt-2 text-[14px] text-slate-500 dark:text-slate-400">
        Upload a StampDraw template file (.json) or a picture of a stamp. You can also turn any saved design into a template with “Make template”.
      </p>
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-[15px] ${msg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

/* ───────────── designs / templates ───────────── */
function DesignGrid({ templates, onChanged }: { templates: boolean; onChanged: () => void }) {
  const router = useRouter();
  const { loadProject } = useEditor();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const { data, error } = usePaged<MyDesign>(templates ? '/me/templates' : '/me/designs', page, reload);
  const refresh = () => {
    setReload((n) => n + 1);
    onChanged();
  };

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    setMsg(null);
    try {
      await fn();
      setMsg(done);
      refresh();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const tools = templates ? <TemplateTools onAdded={refresh} /> : null;
  if (error) return <Failed text={error} />;
  if (!data) return <Busy />;
  if (!data.items.length)
    return (
      <>
        {tools}
        <Empty>{templates ? 'No templates yet. Upload one, design a new one, or use “Make template” on a saved design.' : 'No saved designs yet.'}</Empty>
      </>
    );
  return (
    <>
      {tools}
      {msg && (
        <p role="status" className="mb-4 text-[15px] text-slate-600 dark:text-slate-300">
          {msg}
        </p>
      )}
      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.items.map((d) => (
          <Card key={d.id} className="overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => {
                loadProject({ ...d, elementsJson: d.elementsJson });
                router.push('/editor');
              }}
              className="bg-slate-50 dark:bg-slate-950/40 hover:bg-[#f0f6ff] dark:hover:bg-slate-800 cursor-pointer"
              aria-label={`Open ${d.title} in the Studio`}
            >
              <Preview shape={d.shape} widthMm={d.widthMm} heightMm={d.heightMm} inkColor={d.inkColor} elements={d.elementsJson} />
            </button>
            <div className="p-4 flex-1 flex flex-col gap-1">
              <p className="font-semibold text-[16px] text-slate-900 dark:text-white truncate" title={d.title}>
                {d.title}
              </p>
              <p className="text-[14px] text-slate-500 dark:text-slate-400">
                {d.shape === 'ROUND' ? `Ø ${d.widthMm} mm` : `${d.widthMm} × ${d.heightMm} mm`} · {formatBytes(d.sizeBytes)}
              </p>
              <p className="text-[14px] text-slate-500 dark:text-slate-400">Changed {day(d.updatedAt)}</p>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => {
                    const title = window.prompt('New name', d.title)?.trim();
                    if (title && title !== d.title) act(d.id, () => meFetch(`/me/designs/${d.id}`, { method: 'PATCH', json: { title } }), `Renamed to “${title}”.`);
                  }}
                  className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 text-[14px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Pencil className="w-4 h-4" aria-hidden /> Rename
                </button>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => act(d.id, () => meFetch(`/me/designs/${d.id}/duplicate`, { method: 'POST' }), `Copied “${d.title}”.`)}
                  className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 text-[14px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-4 h-4" aria-hidden /> Copy
                </button>
                {!templates && (
                  <button
                    type="button"
                    disabled={busyId === d.id}
                    onClick={() => act(d.id, () => meFetch(`/me/designs/${d.id}/template`, { method: 'POST' }), `“${d.title}” was added to your templates.`)}
                    className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 text-[14px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <BookmarkPlus className="w-4 h-4" aria-hidden /> Make template
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => {
                    if (window.confirm(`Delete “${d.title}”? This cannot be undone.`)) act(d.id, () => meFetch(`/me/designs/${d.id}`, { method: 'DELETE' }), `Deleted “${d.title}”.`);
                  }}
                  className="h-11 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 flex items-center justify-center gap-1 text-[14px] cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" aria-hidden /> Delete
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Pager page={data.page} pages={data.pages} onPage={setPage} />
    </>
  );
}

/* ───────────── downloads ───────────── */
function Exports() {
  const [page, setPage] = useState(1);
  const { data, error } = usePaged<MyExport>('/me/exports', page, 0);
  const router = useRouter();
  const { loadProject } = useEditor();
  if (error) return <Failed text={error} />;
  if (!data) return <Busy />;
  if (!data.items.length) return <Empty>No downloads yet.</Empty>;
  const openDesign = async (id: string) => {
    const r = await meFetch<{ project: any }>(`/projects/${id}`).catch(() => null);
    if (r?.project) {
      loadProject(r.project);
      router.push('/editor');
    }
  };
  return (
    <>
      <Card className="divide-y divide-slate-100 dark:divide-slate-800">
        {data.items.map((e) => (
          <div key={e.id} className="p-4 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="w-14 text-center rounded-lg bg-slate-100 dark:bg-slate-800 py-1 text-[13px] font-bold uppercase">{e.format}</span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-[16px] text-slate-900 dark:text-white truncate">{e.title || 'Untitled design'}</p>
              <p className="text-[14px] text-slate-500 dark:text-slate-400">
                {when(e.createdAt)}
                {e.kind ? ` · ${e.kind === 'a4' ? 'A4 sheet' : 'One stamp'}` : ''}
              </p>
            </div>
            {e.designId ? (
              <button type="button" onClick={() => openDesign(e.designId!)} className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-[14px] font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                Open design
              </button>
            ) : (
              <span className="text-[14px] text-slate-400">Design not saved</span>
            )}
          </div>
        ))}
      </Card>
      <Pager page={data.page} pages={data.pages} onPage={setPage} />
    </>
  );
}

/* ───────────── favourites ───────────── */
function Favourites() {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const { data, error } = usePaged<MyFavourite>('/me/favourites', page, reload);
  const { toggleFavourite } = useFavouriteTemplates();
  const { loadTemplate } = useEditor();
  const router = useRouter();
  if (error) return <Failed text={error} />;
  if (!data) return <Busy />;
  if (!data.items.length) return <Empty>No favourites yet. Tap the ♡ on any ready design to keep it here.</Empty>;
  return (
    <>
      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.items.map((f) => (
          <Card key={f.templateId} className="overflow-hidden flex flex-col">
            <button
              type="button"
              disabled={!f.available}
              onClick={() => {
                if (!f.defaultData) return;
                loadTemplate({ id: f.templateId, title: f.title, shape: f.shape, widthMm: f.widthMm, heightMm: f.heightMm, defaultData: { ...f.defaultData, fields: {} } } as any);
                router.push('/editor');
              }}
              className="bg-slate-50 dark:bg-slate-950/40 hover:bg-[#f0f6ff] dark:hover:bg-slate-800 cursor-pointer disabled:cursor-default"
              aria-label={`Open ${f.title} in the Studio`}
            >
              {f.defaultData ? <Preview shape={f.shape} widthMm={f.widthMm} heightMm={f.heightMm} inkColor={f.defaultData.inkColor} elements={f.defaultData.elements} /> : <div className="aspect-square" />}
            </button>
            <div className="p-4 flex items-center gap-2">
              <p className="flex-1 min-w-0 font-semibold text-[16px] truncate text-slate-900 dark:text-white">{f.title}</p>
              <button
                type="button"
                onClick={() => {
                  toggleFavourite(f.templateId);
                  setTimeout(() => setReload((n) => n + 1), 400);
                }}
                className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-[14px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Remove
              </button>
            </div>
          </Card>
        ))}
      </div>
      <Pager page={data.page} pages={data.pages} onPage={setPage} />
    </>
  );
}

/* ───────────── profile ───────────── */
function Profile() {
  const { refreshUser } = useAuth();
  const [p, setP] = useState<MyProfile | null>(null);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    meFetch<{ profile: MyProfile }>('/me/profile').then((r) => {
      setP(r.profile);
      setName(r.profile.name);
      setCompany(r.profile.company);
    });
  }, []);
  if (!p) return <Busy />;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await meFetch('/me/profile', { method: 'PATCH', json: { name, company } });
      await refreshUser();
      setMsg({ ok: true, text: 'Saved.' });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };
  const Row = ({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) => (
    <div className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="w-40 text-[15px] text-slate-500 dark:text-slate-400">{label}</span>
      <span className="flex-1 min-w-0 text-[16px] text-slate-900 dark:text-white break-all">{value || '—'}</span>
      {extra}
    </div>
  );
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <Card className="p-5">
        <h2 className="text-[18px] font-semibold text-slate-900 dark:text-white mb-4">Your details</h2>
        <form onSubmit={save} className="space-y-4">
          <label className="block">
            <span className="block text-[15px] font-medium mb-1.5">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[16px]" />
          </label>
          <label className="block">
            <span className="block text-[15px] font-medium mb-1.5">Company (optional)</span>
            <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[16px]" />
          </label>
          {msg && (
            <p role={msg.ok ? 'status' : 'alert'} className={`text-[15px] ${msg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
              {msg.text}
            </p>
          )}
          <button type="submit" disabled={busy} className="h-12 px-6 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] font-semibold disabled:opacity-60 cursor-pointer">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </form>
      </Card>
      <Card className="p-5">
        <h2 className="text-[18px] font-semibold text-slate-900 dark:text-white mb-2">Login details</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <Row label="Username" value={p.username} />
          <Row label="Mobile number" value={p.mobile} />
          <Row
            label="Email"
            value={p.email}
            extra={
              !p.email ? (
                <Link href="/add-email?next=/account" className="text-[15px] font-semibold text-[#1a47b0] underline">
                  Add email
                </Link>
              ) : !p.emailVerified ? (
                <Link href="/verify-email?next=/account" className="text-[15px] font-semibold text-[#1a47b0] underline">
                  Confirm
                </Link>
              ) : (
                <span className="text-[14px] text-emerald-600">Confirmed</span>
              )
            }
          />
          <Row label="Member since" value={day(p.memberSince)} />
        </div>
      </Card>
    </div>
  );
}

/* ───────────── security ───────────── */
function Security({ forced }: { forced: boolean }) {
  const { refreshUser, logout } = useAuth();
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [others, setOthers] = useState(true);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<MySession[] | null>(null);
  const [sReload, setSReload] = useState(0);
  const [lPage, setLPage] = useState(1);
  const { data: logins, error: lErr } = usePaged<MyLogin>('/me/logins', lPage, sReload);

  useEffect(() => {
    meFetch<{ items: MySession[] }>('/me/sessions').then((r) => setSessions(r.items)).catch(() => setSessions([]));
  }, [sReload]);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return setPwMsg({ ok: false, text: 'Use at least 8 characters.' });
    setBusy(true);
    setPwMsg(null);
    const res = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: forced || others });
    setBusy(false);
    if (res.error) {
      const t = String(res.error.message || '');
      setPwMsg({ ok: false, text: /compromised|leak/i.test(t) ? 'This password has appeared in a data leak. Please choose another.' : res.error.status === 429 ? 'Too many tries. Please wait and try again.' : 'Your current password is not correct.' });
      return;
    }
    setCurrent('');
    setNext('');
    setPwMsg({ ok: true, text: forced || others ? 'Password changed. Other devices were signed out.' : 'Password changed.' });
    await refreshUser();
    setSReload((n) => n + 1);
    if (forced) router.replace('/account?tab=security');
  };

  const signOut = async (s: MySession) => {
    if (s.current) {
      await logout();
      router.replace('/login?tab=login');
      return;
    }
    await meFetch(`/me/sessions/${s.id}`, { method: 'DELETE' }).catch(() => {});
    setSReload((n) => n + 1);
  };

  const resultText: Record<string, string> = {
    success: 'Signed in',
    wrong_password: 'Wrong password',
    unknown_account: 'Unknown account',
    rate_limited: 'Too many tries',
    disabled: 'Account disabled',
    error: 'Failed',
  };
  const methodText: Record<string, string> = { email: 'Email', username: 'Username', mobile: 'Mobile number', sign_out: 'Signed out', password_reset: 'Password reset' };

  return (
    <div className="space-y-6">
      {forced && (
        <div role="alert" className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-4 text-[16px] text-amber-900 dark:text-amber-200">
          For your safety, please choose a new password before you continue.
        </div>
      )}
      <Card className="p-5">
        <h2 className="text-[18px] font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <KeyRound className="w-5 h-5" aria-hidden /> Change password
        </h2>
        <form onSubmit={changePassword} className="grid sm:grid-cols-2 gap-4 max-w-2xl">
          <label className="block">
            <span className="block text-[15px] font-medium mb-1.5">Current password</span>
            <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[16px]" />
          </label>
          <label className="block">
            <span className="block text-[15px] font-medium mb-1.5">New password (8+ characters)</span>
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[16px]" />
          </label>
          {!forced && (
            <label className="sm:col-span-2 flex items-center gap-2 text-[15px]">
              <input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} className="w-5 h-5" />
              Sign out my other devices
            </label>
          )}
          {pwMsg && (
            <p role={pwMsg.ok ? 'status' : 'alert'} className={`sm:col-span-2 text-[15px] ${pwMsg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
              {pwMsg.text}
            </p>
          )}
          <div className="sm:col-span-2">
            <button type="submit" disabled={busy || !current || !next} className="h-12 px-6 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] font-semibold disabled:opacity-60 cursor-pointer">
              {busy ? 'Saving…' : 'Change password'}
            </button>
          </div>
        </form>
      </Card>

      {!forced && (
        <>
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <h2 className="flex-1 text-[18px] font-semibold text-slate-900 dark:text-white">Where you are signed in</h2>
              <button
                type="button"
                onClick={async () => {
                  await meFetch('/me/sessions/revoke-others', { method: 'POST' }).catch(() => {});
                  setSReload((n) => n + 1);
                }}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-[15px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Sign out all other devices
              </button>
            </div>
            {!sessions ? (
              <Busy />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((s) => (
                  <div key={s.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {s.device === 'Mobile' ? <Smartphone className="w-5 h-5 text-slate-400" aria-hidden /> : <Monitor className="w-5 h-5 text-slate-400" aria-hidden />}
                    <div className="flex-1 min-w-0">
                      <p className="text-[16px] text-slate-900 dark:text-white">
                        {[s.browser, s.os].filter(Boolean).join(' on ') || 'Unknown device'}
                        {s.current && <span className="ml-2 text-[13px] font-semibold text-emerald-600">This device</span>}
                      </p>
                      <p className="text-[14px] text-slate-500 dark:text-slate-400">
                        Signed in {when(s.signedInAt)}
                        {s.ip ? ` · ${s.ip}` : ''}
                      </p>
                    </div>
                    <button type="button" onClick={() => signOut(s)} className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-[15px] flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                      <LogOut className="w-4 h-4" aria-hidden /> Sign out
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-[18px] font-semibold text-slate-900 dark:text-white">Login history</h2>
            <p className="mt-1 mb-3 text-[14px] text-slate-500 dark:text-slate-400">The last 90 days. Location is approximate.</p>
            {lErr ? (
              <Failed text={lErr} />
            ) : !logins ? (
              <Busy />
            ) : !logins.items.length ? (
              <Empty>No logins recorded yet.</Empty>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[15px]">
                    <thead className="text-[13px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="py-2 pr-4 font-semibold">When</th>
                        <th className="py-2 pr-4 font-semibold">Result</th>
                        <th className="py-2 pr-4 font-semibold">How</th>
                        <th className="py-2 pr-4 font-semibold">Device</th>
                        <th className="py-2 pr-4 font-semibold">IP · place</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {logins.items.map((e) => (
                        <tr key={e.id}>
                          <td className="py-2 pr-4 whitespace-nowrap">{when(e.at)}</td>
                          <td className={`py-2 pr-4 whitespace-nowrap ${e.result === 'success' ? 'text-emerald-600' : 'text-rose-600'}`}>{resultText[e.result] || e.result}</td>
                          <td className="py-2 pr-4 whitespace-nowrap">{methodText[e.method] || e.method}</td>
                          <td className="py-2 pr-4">{[e.browser, e.os].filter(Boolean).join(' on ') || '—'}</td>
                          <td className="py-2 pr-4">{[e.ip, e.location].filter(Boolean).join(' · ') || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={logins.page} pages={logins.pages} onPage={setLPage} />
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

/* ───────────── browser-only data: added only when the user agrees ───────────── */
const DISMISS_KEY = 'stampdraw_browser_data_prompt';
function BrowserDataPrompt({ onAdded }: { onAdded: () => void }) {
  const [counts, setCounts] = useState<{ favs: number; templates: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === 'done') return;
    } catch {
      /* ignore */
    }
    Promise.all([localOnlyFavourites(), loadMyTemplates()]).then(([favs, tpls]) => {
      if (favs.length || tpls.length) setCounts({ favs: favs.length, templates: tpls.length });
    });
  }, []);
  if (done) return <p role="status" className="mb-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-4 text-[16px] text-emerald-800 dark:text-emerald-200">{done}</p>;
  if (!counts) return null;
  const parts = [counts.favs ? `${counts.favs} favourite${counts.favs > 1 ? 's' : ''}` : '', counts.templates ? `${counts.templates} saved template${counts.templates > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
  const finish = () => {
    try {
      localStorage.setItem(DISMISS_KEY, 'done');
    } catch {
      /* ignore */
    }
  };
  const add = async () => {
    setBusy(true);
    let added = 0;
    if (counts.favs) await addLocalFavouritesToAccount();
    if (counts.templates) {
      const list = await loadMyTemplates();
      const r = await meFetch<{ added: number }>('/me/templates/import', {
        method: 'POST',
        json: { templates: list.map((t) => ({ title: t.title, shape: t.shape, widthMm: t.widthMm, heightMm: t.heightMm, inkColor: t.defaultData?.inkColor, elements: t.defaultData?.elements })) },
      }).catch(() => ({ added: 0 }));
      added = r.added;
    }
    finish();
    setBusy(false);
    setDone(`Done — your ${parts} ${counts.favs + added === 1 ? 'is' : 'are'} now in your account.`);
    onAdded();
  };
  return (
    <div className="mb-6 rounded-2xl border border-[#c9d8ff] bg-[#eef3ff] dark:bg-blue-950/40 dark:border-blue-900 p-4 sm:p-5 flex flex-wrap items-center gap-3">
      <p className="flex-1 min-w-[220px] text-[16px] text-slate-800 dark:text-slate-100">
        This browser has <b>{parts}</b> that {counts.favs + counts.templates === 1 ? 'is' : 'are'} not in your account yet. Add {counts.favs + counts.templates === 1 ? 'it' : 'them'} so you can use {counts.favs + counts.templates === 1 ? 'it' : 'them'} on any device?
      </p>
      <button type="button" disabled={busy} onClick={add} className="h-12 px-5 rounded-xl bg-[#1a47b0] hover:bg-[#2563eb] text-white text-[16px] font-semibold disabled:opacity-60 cursor-pointer">
        {busy ? 'Adding…' : 'Add to my account'}
      </button>
      <button
        type="button"
        onClick={() => {
          finish();
          setCounts(null);
        }}
        className="h-12 px-4 rounded-xl text-[16px] text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-white/60 dark:hover:bg-slate-800"
      >
        Not now
      </button>
    </div>
  );
}

/* ───────────── page ───────────── */
function AccountPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const forced = !!(user as any)?.mustChangePassword;
  const requested = (params.get('tab') as Tab) || 'overview';
  const tab: Tab = forced ? 'security' : TABS.some((t) => t.id === requested) ? requested : 'overview';
  const [summary, setSummary] = useState<MySummary | null>(null);
  const [sumKey, setSumKey] = useState(0);
  const refreshSummary = useCallback(() => setSumKey((n) => n + 1), []);
  useEffect(() => {
    if (forced) return;
    meFetch<MySummary>('/me/summary').then(setSummary).catch(() => setSummary(null));
  }, [sumKey, forced]);
  const go = (t: Tab) => router.replace(`/account?tab=${t}`, { scroll: false });
  const { logout } = useAuth();
  const current = TABS.find((t) => t.id === tab)!;
  const initial = (user?.name || user?.username || '?').trim().charAt(0).toUpperCase();

  const STATS = summary
    ? [
        { label: 'Designs', value: summary.counts.designs, tab: 'designs' as Tab, icon: Stamp, tone: 'bg-[#eaf0ff] text-[#1a47b0] dark:bg-blue-950/60 dark:text-blue-300' },
        { label: 'Templates', value: summary.counts.templates, tab: 'templates' as Tab, icon: FileText, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300' },
        { label: 'Downloads', value: summary.counts.exports, tab: 'exports' as Tab, icon: Download, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300' },
        { label: 'Favourites', value: summary.counts.favourites, tab: 'favourites' as Tab, icon: Heart, tone: 'bg-rose-50 text-rose-500 dark:bg-rose-950/50 dark:text-rose-300' },
      ]
    : [];

  return (
    <main>
      {/* title band */}
      <div className="relative overflow-hidden bg-[#f1f4fa] dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-800">
        <div aria-hidden className="absolute inset-0 opacity-60 bg-[radial-gradient(#c9d6f5_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:linear-gradient(90deg,black,transparent_30%,transparent_70%,black)]" />
        <div className="relative site-container py-8 sm:py-10 text-center">
          <h1 className="text-[30px] sm:text-[36px] font-bold tracking-tight text-slate-900 dark:text-white">My account</h1>
          <nav aria-label="Breadcrumb" className="mt-1.5 text-[15px] text-slate-500 dark:text-slate-400">
            <Link href="/" className="hover:text-[#1a47b0] hover:underline">
              Home
            </Link>
            <span className="mx-2" aria-hidden>
              /
            </span>
            <span className="text-slate-700 dark:text-slate-200">My account</span>
          </nav>
        </div>
      </div>

      <div className="site-container py-8 sm:py-10">
        {!forced && <BrowserDataPrompt onAdded={refreshSummary} />}

        <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8 items-start">
          {/* sidebar: who you are + the sections */}
          <aside className="lg:sticky lg:top-28 mb-6 lg:mb-0">
            <div className="hidden lg:flex items-center gap-3 mb-4 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="w-12 h-12 shrink-0 rounded-full bg-gradient-to-br from-[#3a76ff] to-[#1a47b0] text-white text-[20px] font-bold flex items-center justify-center shadow-sm">
                {initial}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[16px] text-slate-900 dark:text-white truncate">{user?.name || 'Your account'}</p>
                {user?.username && <p className="text-[14px] text-slate-500 dark:text-slate-400 truncate">@{user.username}</p>}
              </div>
            </div>

            <nav aria-label="Account sections" className="flex lg:flex-col gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 lg:mx-0 lg:px-0">
              {TABS.filter((t) => !forced || t.id === 'security').map((t) => {
                const on = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => go(t.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`shrink-0 h-12 px-4 rounded-xl border flex items-center gap-2.5 text-[16px] font-medium text-left transition-colors cursor-pointer ${
                      on
                        ? 'bg-[#1a47b0] border-[#1a47b0] text-white shadow-[0_8px_20px_-10px_rgba(26,71,176,0.8)]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1a47b0]/50 hover:text-[#1a47b0]'
                    }`}
                  >
                    <t.icon className="w-4 h-4" aria-hidden />
                    {t.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => logout().then(() => router.replace('/login?tab=login'))}
                className="shrink-0 h-12 px-4 rounded-xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600 flex items-center gap-2.5 text-[16px] font-medium text-left transition-colors cursor-pointer lg:mt-2"
              >
                <LogOut className="w-4 h-4" aria-hidden />
                Log out
              </button>
            </nav>
          </aside>

          {/* the chosen section */}
          <section aria-labelledby="account-section-title" className="min-w-0">
            <h2 id="account-section-title" className="mb-5 text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
              {current.label}
            </h2>

            {tab === 'overview' &&
              (!summary ? (
                <Busy />
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                    {STATS.map((c) => (
                      <button key={c.label} type="button" onClick={() => go(c.tab)} className="group text-left cursor-pointer">
                        <Card className="p-5 h-full transition-all group-hover:border-[#1a47b0]/50 group-hover:shadow-[0_12px_28px_-18px_rgba(26,71,176,0.6)] group-hover:-translate-y-0.5">
                          <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${c.tone}`}>
                            <c.icon className="w-5 h-5" aria-hidden />
                          </span>
                          <p className="mt-4 text-[15px] text-slate-500 dark:text-slate-400">{c.label}</p>
                          <p className="text-[30px] leading-tight font-bold tabular-nums text-slate-900 dark:text-white">{c.value}</p>
                        </Card>
                      </button>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Card className="p-5">
                      <p className="text-[15px] text-slate-500 dark:text-slate-400">Storage used by your designs</p>
                      <p className="mt-1 text-[26px] font-bold text-slate-900 dark:text-white">{formatBytes(summary.storageBytes)}</p>
                    </Card>
                    {summary.exportQuota && (
                      <Card className="p-5">
                        <p className="text-[15px] text-slate-500 dark:text-slate-400">Free downloads left</p>
                        <p className="mt-1 text-[26px] font-bold text-slate-900 dark:text-white tabular-nums">
                          {summary.exportQuota.remaining} of {summary.exportQuota.limit}
                        </p>
                        <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden>
                          <div
                            className="h-full rounded-full bg-[#1a47b0]"
                            style={{ width: `${summary.exportQuota.limit ? Math.max(0, Math.min(100, (summary.exportQuota.remaining / summary.exportQuota.limit) * 100)) : 0}%` }}
                          />
                        </div>
                      </Card>
                    )}
                  </div>
                </div>
              ))}
            {tab === 'designs' && <DesignGrid key="designs" templates={false} onChanged={refreshSummary} />}
            {tab === 'templates' && <DesignGrid key="templates" templates onChanged={refreshSummary} />}
            {tab === 'exports' && <Exports />}
            {tab === 'favourites' && <Favourites />}
            {tab === 'profile' && <Profile />}
            {tab === 'security' && <Security forced={forced} />}
          </section>
        </div>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Busy />}>
      <AccountPage />
    </Suspense>
  );
}

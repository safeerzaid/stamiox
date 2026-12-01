'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Stamp,
  Bookmark,
  LayoutTemplate,
  FolderTree,
  FileText,
  Tags,
  BarChart3,
  Activity,
  Bell,
  LifeBuoy,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  ChevronsLeft,
  ChevronsRight,
  ChevronRight,
  Search,
  ExternalLink,
  Loader2,
  CheckCheck,
  BellOff,
  UserPlus,
  AlertTriangle, KeyRound, ShieldCheck, Gauge, Server } from 'lucide-react';
import { useAdmin } from './AdminProviders';
import { StampSeal } from '../common/StampSeal';
import { warmRoutes } from '../common/NavProgress';
import { Avatar, cx, timeAgo } from './ui';
import { Permission, adminFetch, assetUrl } from '@/lib/admin-api';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  perm?: Permission;
  exact?: boolean;
  disabled?: string;
}
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view', exact: true }] },
  {
    group: 'Platform Management',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users, perm: 'users.view' },
      { href: '/admin/stamps', label: 'Stamps', icon: Stamp, perm: 'stamps.view' },
      { href: '/admin/saved', label: 'Saved Stamps', icon: Bookmark, perm: 'stamps.view' },
      { href: '/admin/templates', label: 'Stamp Templates', icon: LayoutTemplate, perm: 'templates.manage', exact: true },
      { href: '/admin/templates/categories', label: 'Categories', icon: FolderTree, perm: 'templates.manage' },
    ],
  },
  {
    group: 'Content Management',
    items: [
      { href: '/admin/blogs', label: 'Blogs', icon: FileText, perm: 'blogs.manage' },
      { href: '/admin/blog-categories', label: 'Blog Categories', icon: Tags, perm: 'blogs.manage' },
    ],
  },
  {
    group: 'Monitoring',
    items: [
      { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, perm: 'dashboard.view' },
      { href: '/admin/logins', label: 'Login activity', icon: KeyRound, perm: 'logins.view' },
      { href: '/admin/audit', label: 'Audit log', icon: ShieldCheck, perm: 'audit.view' },
      { href: '/admin/activity', label: 'Activity Logs', icon: Activity, perm: 'activity.view' },
      { href: '/admin/notifications', label: 'Notifications', icon: Bell, perm: 'notifications.view' },
      { href: '/admin/support', label: 'Support Inbox', icon: LifeBuoy, perm: 'activity.view' },
    ],
  },
  {
    group: 'Configuration',
    items: [
      { href: '/admin/settings', label: 'Admin Settings', icon: Settings, perm: 'settings.manage' },
      { href: '/admin/limits', label: 'Usage limits', icon: Gauge, perm: 'limits.manage' },
      { href: '/admin/system', label: 'System status', icon: Server, perm: 'system.view' },
      { href: '/admin/profile', label: 'Profile', icon: UserCircle },
    ],
  },
];

const CRUMB_LABELS: Record<string, string> = {
  admin: 'Dashboard',
  users: 'Users',
  stamps: 'Stamps',
  saved: 'Saved Stamps',
  templates: 'Stamp Templates',
  categories: 'Categories',
  blogs: 'Blogs',
  'blog-categories': 'Blog Categories',
  new: 'New Post',
  analytics: 'Analytics',
  activity: 'Activity Logs',
  notifications: 'Notifications',
  support: 'Support Inbox',
  settings: 'Admin Settings',
  profile: 'Profile',
};

function Logo({ collapsed }: { collapsed: boolean }) {
  const { platform } = useAdmin();
  return (
    <Link href="/admin" className="flex items-center gap-3 px-2 h-10" aria-label="StampDraw admin home">
      {platform.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(platform.logoUrl)} alt={platform.name} className={cx('object-contain', collapsed ? 'h-8 w-8' : 'h-8 max-w-[150px]')} />
      ) : collapsed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/favicon.svg" alt="StampDraw" className="w-8 h-8" />
      ) : (
        // the official logo, knocked out to white for the navy sidebar
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/stamiox-logo.png" alt="StampDraw" className="h-8 w-auto brightness-0 invert" />
      )}
      {!collapsed && <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white bg-white/15 border border-white/20 rounded-md px-1.5 py-0.5">Admin</span>}
    </Link>
  );
}

function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can, logout, unread } = useAdmin();
  const isActive = (it: NavItem) => (it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + '/')) && !(it.href === '/admin/templates' && pathname.startsWith('/admin/templates/categories'));
  return (
    <div className="adm-sidebar relative h-full flex flex-col text-adm-nav-text overflow-hidden">
      {/* faint stamp seal, as on the website */}
      <StampSeal top="★ STAMPDRAW ★" bottom="ADMIN" className="absolute -bottom-28 -left-24 w-[300px] h-[300px] text-white/[0.06] rotate-12 pointer-events-none" />
      <div className={cx('relative pt-5 pb-4', collapsed ? 'px-3' : 'px-4')}>
        <Logo collapsed={collapsed} />
      </div>
      <nav className="relative flex-1 overflow-y-auto adm-nav-scroll px-3 pb-4" aria-label="Admin navigation">
        {NAV.map((g) => {
          const items = g.items.filter((it) => !it.perm || can(it.perm));
          if (!items.length) return null;
          return (
            <div key={g.group} className="mt-4 first:mt-1">
              {!collapsed ? (
                <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">{g.group}</div>
              ) : (
                <div className="mx-3 mb-2 border-t border-white/10" />
              )}
              <ul className="space-y-0.5">
                {items.map((it) => {
                  const active = isActive(it);
                  const Icon = it.icon;
                  const inner = (
                    <>
                      <Icon className={cx('w-[18px] h-[18px] flex-shrink-0 transition-colors', active ? 'text-adm-brand' : 'text-adm-nav-text group-hover:text-white')} strokeWidth={1.8} />
                      {!collapsed && <span className="truncate">{it.label}</span>}
                      {!collapsed && it.href === '/admin/notifications' && unread > 0 && (
                        <span className="ml-auto text-[10px] font-bold bg-adm-pink-ink text-white rounded-full px-1.5 min-w-[20px] text-center">{unread > 99 ? '99+' : unread}</span>
                      )}
                      {!collapsed && it.disabled && <span className="ml-auto text-[9px] font-bold uppercase tracking-wider text-white/30">N/A</span>}
                    </>
                  );
                  const cls = cx(
                    'group relative flex items-center gap-3 rounded-xl text-[13.5px] font-medium transition-all duration-150',
                    collapsed ? 'justify-center h-10 w-10 mx-auto' : 'h-10 px-3',
                    active ? 'bg-white text-adm-brand font-semibold shadow-[0_8px_20px_-8px_rgba(5,14,45,.55)]' : 'hover:bg-white/[0.1] hover:text-white',
                    it.disabled && 'opacity-50 cursor-not-allowed hover:bg-transparent'
                  );
                  return (
                    <li key={it.label}>
                      {it.disabled ? (
                        <span className={cls} title={it.disabled} aria-disabled="true">
                          {inner}
                        </span>
                      ) : (
                        <Link href={it.href} className={cls} title={collapsed ? it.label : undefined} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
                          {active && !collapsed && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r bg-white" />}
                          {inner}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <div className="relative mt-4">
          <button
            onClick={logout}
            className={cx('group w-full flex items-center gap-3 rounded-xl text-[13.5px] font-medium hover:bg-white/[0.06] hover:text-white transition', collapsed ? 'justify-center h-10' : 'h-10 px-3')}
            title={collapsed ? 'Log out' : undefined}
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.8} />
            {!collapsed && 'Logout'}
          </button>
        </div>
      </nav>
      {!collapsed && (
        <div className="relative m-3 p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm">
          <div className="text-[13px] font-semibold text-white">View the live site</div>
          <p className="text-[11px] text-adm-nav-text mt-1 leading-relaxed">See your changes as visitors do.</p>
          <a href="/" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-white bg-white/10 hover:bg-white/15 rounded-lg px-2.5 py-1.5">
            Open StampDraw <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
      <ProfileMenu collapsed={collapsed} onNavigate={onNavigate} />
    </div>
  );
}

/* ── global search ── */
function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<any>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes(null);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      adminFetch(`/search?q=${encodeURIComponent(q.trim())}`)
        .then(setRes)
        .catch(() => setRes(null))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const go = (href: string) => {
    setOpen(false);
    setQ('');
    router.push(href);
  };
  const groups: { key: string; label: string; href: (id: string) => string }[] = [
    { key: 'users', label: 'Users', href: (id) => `/admin/users/${id}` },
    { key: 'stamps', label: 'Stamps', href: (id) => `/admin/stamps?open=${id}` },
    { key: 'templates', label: 'Templates', href: (id) => `/admin/templates?open=${encodeURIComponent(id)}` },
    { key: 'blogs', label: 'Blogs', href: (id) => `/admin/blogs/${id}` },
  ];
  const any = res && groups.some((g) => res[g.key]?.length);

  return (
    <div ref={box} className="relative w-full">
      <Search className="w-4 h-4 text-adm-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
      <input
        ref={input}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search users, stamps, templates, blogs…"
        aria-label="Search the dashboard"
        className="w-full h-10 pl-10 pr-4 rounded-full bg-[#f1f4fa] border border-transparent focus:bg-white focus:border-adm-accent focus:ring-4 focus:ring-[#4c7dff]/10 text-sm outline-none transition placeholder:text-adm-faint"
      />
      {open && q.trim().length >= 2 && (
        <div className="adm-pop absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-adm-line shadow-[var(--adm-shadow-lg)] p-2 z-50 max-h-[420px] overflow-y-auto adm-scroll">
          {loading && !res ? (
            <div className="flex items-center gap-2 text-sm text-adm-muted p-3">
              <Loader2 className="w-4 h-4 animate-spin" /> Searching…
            </div>
          ) : !any ? (
            <div className="text-sm text-adm-muted p-3">No results for “{q}”.</div>
          ) : (
            groups.map((g) =>
              res[g.key]?.length ? (
                <div key={g.key} className="mb-1">
                  <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-adm-faint">{g.label}</div>
                  {res[g.key].map((r: any) => (
                    <button key={r.id} onClick={() => go(g.href(r.id))} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-adm-bg text-left">
                      {g.key === 'users' && <Avatar name={r.name} src={r.avatarUrl} size={26} />}
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-adm-ink truncate">{r.name || r.title}</span>
                        {r.sub && <span className="block text-xs text-adm-faint truncate">{r.sub}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null
            )
          )}
        </div>
      )}
    </div>
  );
}

/* ── notifications panel ── */
const NOTIF_ICON: Record<string, { icon: React.ElementType; tone: string }> = {
  'user.registered': { icon: UserPlus, tone: 'bg-adm-mint text-adm-mint-ink' },
  'support.ticket': { icon: LifeBuoy, tone: 'bg-adm-pink text-adm-pink-ink' },
  'blog.published': { icon: FileText, tone: 'bg-adm-lilac text-adm-lilac-ink' },
  'subscription.changed': { icon: Bell, tone: 'bg-adm-peach text-adm-peach-ink' },
  system: { icon: AlertTriangle, tone: 'bg-adm-danger-50 text-adm-danger' },
};

function NotificationsBell() {
  const { unread, setUnread, can } = useAdmin();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onClick = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  useEffect(() => {
    if (!open) return;
    adminFetch('/notifications?pageSize=6')
      .then((r: any) => {
        setItems(r.items);
        setUnread(r.unread);
      })
      .catch(() => setItems([]));
  }, [open, setUnread]);

  if (!can('notifications.view')) return null;
  const markAll = async () => {
    await adminFetch('/notifications/read-all', { method: 'POST' }).catch(() => {});
    setItems((i) => i?.map((n) => ({ ...n, read: true })) || null);
    setUnread(0);
  };
  const openItem = async (n: any) => {
    if (!n.read) {
      adminFetch(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setUnread(Math.max(0, unread - 1));
    }
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative w-10 h-10 rounded-xl flex items-center justify-center text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff] transition"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
        aria-expanded={open}
      >
        <Bell className="w-[19px] h-[19px]" strokeWidth={1.8} />
        {unread > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-adm-pink-ink ring-2 ring-white" />}
      </button>
      {open && (
        <div className="adm-pop absolute right-0 mt-2 w-[min(92vw,380px)] bg-white rounded-2xl border border-adm-line shadow-[0_24px_60px_-20px_rgba(13,36,104,.45)] z-50 overflow-hidden">
          {/* header */}
          <div className="relative overflow-hidden flex items-center justify-between gap-3 px-4 py-3.5 text-white bg-[linear-gradient(120deg,#2f6bff_0%,#1a47b0_70%)]">
            <span className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:20px_20px] pointer-events-none" />
            <div className="relative flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <div className="text-sm font-bold">Notifications</div>
                <div className="text-[11px] text-[#d5e0ff]">{unread > 0 ? `${unread} unread` : 'No unread'}</div>
              </div>
            </div>
            {unread > 0 && (
              <button onClick={markAll} className="relative text-[11.5px] font-semibold bg-white/15 hover:bg-white/25 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1 transition">
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          {/* list */}
          <div className="max-h-[360px] overflow-y-auto adm-scroll">
            {items === null ? (
              <div className="p-6 text-sm text-adm-muted flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading…
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-8 text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl bg-adm-brand-50 text-adm-brand flex items-center justify-center">
                  <BellOff className="w-6 h-6" />
                </span>
                <p className="mt-3 text-sm font-bold text-adm-ink">You’re all caught up</p>
                <p className="mt-1 text-xs text-adm-muted">New sign-ups, support messages and alerts will appear here.</p>
              </div>
            ) : (
              <div className="p-1.5">
                {items.map((n) => {
                  const m = NOTIF_ICON[n.type] || NOTIF_ICON.system;
                  const Icon = m.icon;
                  return (
                    <button
                      key={n.id}
                      onClick={() => openItem(n)}
                      className={cx('w-full text-left flex gap-3 px-2.5 py-2.5 rounded-xl transition-colors', n.read ? 'hover:bg-adm-bg' : 'bg-[#f4f7ff] hover:bg-[#eaf0ff]')}
                    >
                      <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', m.tone)}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className={cx('text-[13px] text-adm-ink truncate', n.read ? 'font-medium' : 'font-bold')}>{n.title}</span>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-adm-accent flex-shrink-0" />}
                        </span>
                        <span className="block text-xs text-adm-muted line-clamp-2 mt-0.5">{n.message}</span>
                        <span className="block text-[11px] text-adm-faint mt-1">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* footer */}
          <div className="p-2 border-t border-adm-line">
            <Link
              href="/admin/notifications"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 h-9 rounded-xl text-[13px] font-semibold text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff] transition"
            >
              View all notifications <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── profile menu (bottom of the sidebar; the menu opens upwards) ── */
function ProfileMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { admin, logout } = useAdmin();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);
  if (!admin) return null;
  const roleLabel = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', EDITOR: 'Editor' }[admin.role];
  const close = () => {
    setOpen(false);
    onNavigate?.();
  };
  return (
    <div ref={box} className={cx('relative', collapsed ? 'px-3 pb-4' : 'mx-3 mb-3')}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'w-full flex items-center gap-3 rounded-2xl transition text-left',
          collapsed ? 'justify-center p-1 hover:bg-white/10' : 'p-2.5 bg-white/10 hover:bg-white/15 border border-white/15'
        )}
        aria-expanded={open}
        aria-label="Account menu"
        title={collapsed ? `${admin.name} · ${roleLabel}` : undefined}
      >
        <Avatar name={admin.name} src={admin.avatarUrl} size={36} />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[13px] font-bold text-white truncate">{admin.name}</span>
              <span className="block text-[11px] text-adm-nav-text">{roleLabel}</span>
            </span>
            <ChevronRight className={cx('w-4 h-4 text-adm-nav-text transition-transform', open && '-rotate-90')} />
          </>
        )}
      </button>
      {open && (
        <div className={cx('adm-pop absolute bottom-full mb-2 w-64 bg-white rounded-2xl border border-adm-line shadow-[var(--adm-shadow-lg)] z-50 p-2', collapsed ? 'left-2' : 'left-0')}>
          <div className="flex items-center gap-3 px-3 py-3">
            <Avatar name={admin.name} src={admin.avatarUrl} size={40} />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{admin.name}</div>
              <div className="text-xs text-adm-faint truncate">{admin.email}</div>
            </div>
          </div>
          <div className="h-px bg-adm-line my-1" />
          <Link href="/admin/profile" onClick={close} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-adm-bg">
            <UserCircle className="w-4 h-4 text-adm-muted" /> My profile
          </Link>
          {admin.permissions.includes('settings.manage') && (
            <Link href="/admin/settings" onClick={close} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-adm-bg">
              <Settings className="w-4 h-4 text-adm-muted" /> Settings
            </Link>
          )}
          <button onClick={logout} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-adm-danger hover:bg-adm-danger-50">
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

/** current page title + breadcrumb path, shown in the top bar */
function PageTitle() {
  const pathname = usePathname();
  const parts = pathname.split('/').filter(Boolean);
  const crumbs = parts.map((p, i) => ({
    href: '/' + parts.slice(0, i + 1).join('/'),
    label: CRUMB_LABELS[p] || (p.length > 18 ? 'Details' : decodeURIComponent(p)),
  }));
  const title = crumbs[crumbs.length - 1]?.label || 'Dashboard';
  return (
    <div className="min-w-0">
      <div className="text-[17px] font-bold text-adm-ink leading-tight truncate">{title}</div>
      {crumbs.length > 1 && <Breadcrumbs crumbs={crumbs} />}
    </div>
  );
}

function Breadcrumbs({ crumbs }: { crumbs: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-[11.5px] text-adm-faint mt-0.5">
      {crumbs.map((c, i) => (
        <React.Fragment key={c.href}>
          {i > 0 && <ChevronRight className="w-3 h-3" />}
          {i === crumbs.length - 1 ? (
            <span className="text-adm-muted font-semibold">{c.label}</span>
          ) : (
            <Link href={c.href} className="hover:text-adm-ink">
              {c.label}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('stamiox_admin_nav') === 'collapsed');
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => setMobileOpen(false), [pathname]);
  // dev server: compile the dashboard pages in the background so first clicks are quick
  useEffect(() => {
    warmRoutes(NAV.flatMap((g) => g.items.filter((i) => !i.disabled).map((i) => i.href)).concat(['/admin/blogs/new', '/admin/profile']));
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem('stamiox_admin_nav', c ? 'open' : 'collapsed');
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  return (
    <div className="flex min-h-screen">
      {/* desktop sidebar */}
      <aside className={cx('hidden lg:block fixed inset-y-0 left-0 z-40 transition-[width] duration-200', collapsed ? 'w-[76px]' : 'w-[260px]')}>
        <Sidebar collapsed={collapsed} />
      </aside>

      {/* mobile sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[150]">
          <div className="absolute inset-0 bg-[#0b1433]/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[270px] max-w-[85vw] adm-fade-up">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className={cx('flex-1 min-w-0 transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[260px]')}>
        {/* floating top bar */}
        <header className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 pt-4 pb-2">
          <div className="max-w-[1500px] mx-auto flex items-center gap-3 h-[68px] px-3 sm:px-4 rounded-2xl bg-white border border-adm-line shadow-[0_10px_30px_-18px_rgba(13,36,104,.35)]">
            <button className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff]" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={toggle}
              className="hidden lg:flex w-10 h-10 rounded-xl items-center justify-center text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff] transition flex-shrink-0"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="w-[18px] h-[18px]" /> : <ChevronsLeft className="w-[18px] h-[18px]" />}
            </button>
            <PageTitle />
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden md:block w-[260px] xl:w-[340px]">
                <GlobalSearch />
              </div>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="hidden sm:flex w-10 h-10 rounded-xl items-center justify-center text-adm-brand bg-adm-brand-50 hover:bg-[#dde7ff] transition"
                aria-label="Open the live site"
                title="Open the live site"
              >
                <ExternalLink className="w-[18px] h-[18px]" />
              </a>
              <NotificationsBell />
            </div>
          </div>
        </header>
        <main className="px-4 sm:px-6 lg:px-8 pt-4 pb-6 max-w-[1500px] mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

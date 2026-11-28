'use client';

import React from 'react';
import Link from 'next/link';
import { UserPlus, LogIn, UserCog, Stamp, PencilLine, Trash2, Bookmark, BookmarkMinus, LayoutTemplate, FileText, CreditCard, LifeBuoy, ShieldCheck, Download } from 'lucide-react';
import { Avatar, cx, timeAgo } from './ui';

export const ACTIVITY_TYPES: Record<string, { label: string; icon: React.ElementType; tone: string }> = {
  'user.registered': { label: 'Registration', icon: UserPlus, tone: 'bg-adm-mint text-adm-mint-ink' },
  'user.login': { label: 'Login', icon: LogIn, tone: 'bg-adm-blue text-adm-blue-ink' },
  'user.profile_updated': { label: 'Profile update', icon: UserCog, tone: 'bg-adm-lilac text-adm-lilac-ink' },
  'stamp.created': { label: 'Stamp created', icon: Stamp, tone: 'bg-adm-pink text-adm-pink-ink' },
  'stamp.updated': { label: 'Stamp edited', icon: PencilLine, tone: 'bg-adm-peach text-adm-peach-ink' },
  'stamp.deleted': { label: 'Stamp deleted', icon: Trash2, tone: 'bg-adm-danger-50 text-adm-danger' },
  'stamp.saved': { label: 'Stamp saved', icon: Bookmark, tone: 'bg-adm-lilac text-adm-lilac-ink' },
  'stamp.unsaved': { label: 'Save removed', icon: BookmarkMinus, tone: 'bg-[#eef0f6] text-adm-muted' },
  'template.used': { label: 'Template used', icon: LayoutTemplate, tone: 'bg-adm-blue text-adm-blue-ink' },
  'stamp.exported': { label: 'Export', icon: Download, tone: 'bg-adm-mint text-adm-mint-ink' },
  'blog.published': { label: 'Blog published', icon: FileText, tone: 'bg-adm-mint text-adm-mint-ink' },
  'subscription.changed': { label: 'Subscription', icon: CreditCard, tone: 'bg-adm-peach text-adm-peach-ink' },
  'support.ticket': { label: 'Support', icon: LifeBuoy, tone: 'bg-adm-pink text-adm-pink-ink' },
  'admin.action': { label: 'Admin action', icon: ShieldCheck, tone: 'bg-[#e6e9f4] text-adm-navy' },
};

export function ActivityRow({ a, compact }: { a: any; compact?: boolean }) {
  const meta = ACTIVITY_TYPES[a.type] || ACTIVITY_TYPES['admin.action'];
  const Icon = meta.icon;
  return (
    <div className={cx('flex items-start gap-3', compact ? 'py-2.5' : 'py-3')}>
      <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', meta.tone)}>
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-adm-ink leading-snug">
          {a.user && !a.user.isAdmin && a.type !== 'admin.action' ? (
            <Link href={`/admin/users/${a.user.id}`} className="font-bold hover:text-adm-brand">
              {a.user.name}
            </Link>
          ) : a.user ? (
            <span className="font-bold">{a.user.name}</span>
          ) : (
            <span className="font-bold">Visitor</span>
          )}{' '}
          <span className="text-adm-muted">· {a.description}</span>
        </p>
        <span className="text-[11px] text-adm-faint">
          {meta.label} · {timeAgo(a.createdAt)}
        </span>
      </div>
      {!compact && a.user && <Avatar name={a.user.name} src={a.user.avatarUrl} size={28} />}
    </div>
  );
}

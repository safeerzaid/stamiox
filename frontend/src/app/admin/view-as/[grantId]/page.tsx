'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Eye, X } from 'lucide-react';
import { useToast } from '@/components/admin/AdminProviders';
import { Button, Card, EmptyState, ErrorState, Pagination, Skeleton, Tabs, fmtDate } from '@/components/admin/ui';
import { adminFetch } from '@/lib/admin-api';
import { generateStampSvg } from '@/lib/svg-generator';

type Kind = 'designs' | 'templates' | 'exports' | 'favourites';

function Thumb({ d }: { d: any }) {
  const svg = useMemo(() => {
    try {
      return generateStampSvg({ widthMm: d.widthMm || 40, heightMm: d.heightMm || 40, inkColor: d.inkColor || d.defaultData?.inkColor || '#111827', elements: d.elementsJson || d.defaultData?.elements || [], shape: d.shape })
        .replace(/width="[^"]*mm"/, 'width="100%"')
        .replace(/height="[^"]*mm"/, 'height="100%"');
    } catch {
      return '';
    }
  }, [d]);
  return <div className="aspect-square p-3 bg-adm-bg rounded-xl [&>svg]:max-w-full [&>svg]:max-h-full flex items-center justify-center" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/**
 * "View as user": the account's designs, templates, downloads and favourites exactly as the user
 * sees them — read-only (there is no way to change anything here), for 15 minutes, audited.
 */
export default function ViewAsPage() {
  const { grantId } = useParams<{ grantId: string }>();
  const router = useRouter();
  const toast = useToast();
  const [info, setInfo] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>('designs');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<any>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    adminFetch(`/view-as/${grantId}`)
      .then((r) => {
        setInfo(r);
        setLeft(r.grant.secondsLeft);
      })
      .catch((e) => setError(e.message));
  }, [grantId]);

  useEffect(() => {
    if (!info) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [info]);

  useEffect(() => {
    if (!info || left <= 0) return;
    setList(null);
    adminFetch(`/view-as/${grantId}/${kind}?page=${page}&pageSize=12`)
      .then(setList)
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, kind, page, grantId]);

  const end = async () => {
    await adminFetch(`/view-as/${grantId}`, { method: 'DELETE' }).catch(() => {});
    toast('Read-only view ended');
    router.replace(info ? `/admin/users/${info.user.id}` : '/admin/users');
  };

  const expired = !!info && left <= 0;
  if (error || expired) {
    return (
      <Card>
        <ErrorState message={expired ? 'This view has ended (15 minutes). Start a new one from the user’s page if you still need it.' : error!} />
        <div className="text-center pb-6">
          <Link href={info ? `/admin/users/${info.user.id}` : '/admin/users'} className="text-sm font-semibold text-adm-brand">
            Back to the user
          </Link>
        </div>
      </Card>
    );
  }
  if (!info) return <Skeleton className="h-64" />;

  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <div className="space-y-5">
      {/* always-visible banner */}
      <div role="status" className="sticky top-2 z-30 rounded-2xl bg-amber-400 text-amber-950 px-4 py-3 flex flex-wrap items-center gap-3 shadow-lg">
        <Eye className="w-5 h-5 shrink-0" aria-hidden />
        <p className="flex-1 min-w-[220px] text-sm font-semibold">
          Viewing as {info.user.name}
          {info.user.username ? ` (@${info.user.username})` : ''} — read-only. Ends in{' '}
          <span className="tabular-nums">
            {mm}:{ss}
          </span>
          . Reason: “{info.grant.reason}”
        </p>
        <Button size="sm" variant="secondary" icon={<X className="w-3.5 h-3.5" />} onClick={end}>
          End view
        </Button>
      </div>

      <Card padded={false}>
        <div className="px-4">
          <Tabs<Kind>
            value={kind}
            onChange={(k) => {
              setKind(k);
              setPage(1);
            }}
            tabs={[
              { value: 'designs', label: 'Designs', count: info.counts.designs },
              { value: 'templates', label: 'Templates', count: info.counts.templates },
              { value: 'exports', label: 'Downloads', count: info.counts.exports },
              { value: 'favourites', label: 'Favourites', count: info.counts.favourites },
            ]}
          />
        </div>
        <div className="p-4">
          {!list ? (
            <Skeleton className="h-48" />
          ) : !list.items.length ? (
            <EmptyState title="Nothing here" />
          ) : kind === 'exports' ? (
            <ul className="divide-y divide-adm-line text-sm">
              {list.items.map((e: any) => (
                <li key={e.id} className="py-2.5 flex flex-wrap gap-3">
                  <span className="w-14 font-bold uppercase">{e.format}</span>
                  <span className="flex-1">{e.title || 'Untitled design'}</span>
                  <span className="text-adm-muted">{e.kind === 'a4' ? 'A4 sheet' : e.kind === 'single' ? 'One stamp' : ''}</span>
                  <span className="text-adm-muted">{fmtDate(e.createdAt, true)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {list.items.map((d: any) => (
                <div key={d.id || d.templateId}>
                  <Thumb d={d} />
                  <p className="mt-2 text-sm font-semibold truncate">{d.title}</p>
                  <p className="text-xs text-adm-muted">{fmtDate(d.updatedAt || d.savedAt)}</p>
                </div>
              ))}
            </div>
          )}
          {list && <Pagination page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} onPage={setPage} />}
        </div>
      </Card>
    </div>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, FileText, Send, PenLine, CalendarClock, Eye, EyeOff, ExternalLink, Pencil, Wand2, BookOpen } from 'lucide-react';
import { useAdminData, useToast } from '@/components/admin/AdminProviders';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Segmented, Select, StatCard, StatusBadge, Table, TableSkeleton, Td, Th, fmtDate, fmtNum } from '@/components/admin/ui';
import { adminFetch, assetUrl } from '@/lib/admin-api';
import { BLOG_POSTS } from '@/data/blogs';
import { BlogIllustration } from '@/components/blog/BlogIllustration';

interface Row {
  key: string;
  id?: string;
  slug: string;
  title: string;
  author: string;
  category: string;
  date: string | null;
  status: 'PUBLISHED' | 'DRAFT' | 'SCHEDULED' | 'HIDDEN';
  views: number;
  image?: string;
  builtin: boolean;
}

const PAGE = 15;

function BlogsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useAdminData<any>('/blogs?pageSize=100');
  const cats = useAdminData<any>('/blog-categories');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  // ?category=Name (from the Blog Categories page) opens the list already filtered
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [page, setPage] = useState(1);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    const posts: Row[] = data.items.map((p: any) => ({
      key: p.id,
      id: p.id,
      slug: p.slug,
      title: p.title,
      author: p.authorName,
      category: p.categoryName || '—',
      date: p.publishedAt || p.publishAt || p.updatedAt,
      status: p.live ? 'PUBLISHED' : p.status,
      views: p.views,
      image: p.featuredImage,
      builtin: false,
    }));
    const taken = new Set(data.items.map((p: any) => p.slug));
    const builtins: Row[] = BLOG_POSTS.filter((b) => !taken.has(b.slug)).map((b) => ({
      key: `builtin-${b.slug}`,
      slug: b.slug,
      title: b.title,
      author: b.author.name,
      category: b.category,
      date: b.publishedAt,
      status: data.hiddenBuiltinSlugs.includes(b.slug) ? 'HIDDEN' : 'PUBLISHED',
      views: data.views[b.slug] || 0,
      builtin: true,
    }));
    return [...posts, ...builtins];
  }, [data]);

  const filtered = rows.filter((r) => {
    if (q && !r.title.toLowerCase().includes(q.toLowerCase())) return false;
    if (status === 'builtin' && !r.builtin) return false;
    if (status !== 'all' && status !== 'builtin' && r.status !== status) return false;
    if (category !== 'all' && r.category !== category) return false;
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE);

  const stats = {
    total: rows.filter((r) => r.status !== 'HIDDEN').length,
    published: rows.filter((r) => r.status === 'PUBLISHED').length,
    drafts: rows.filter((r) => r.status === 'DRAFT').length,
    scheduled: rows.filter((r) => r.status === 'SCHEDULED').length,
    views: rows.reduce((s, r) => s + r.views, 0),
  };

  const toggleBuiltin = async (r: Row) => {
    setBusySlug(r.slug);
    try {
      await adminFetch(`/blogs/builtin/${r.slug}/visibility`, { method: 'POST', json: { hidden: r.status !== 'HIDDEN' } });
      toast(r.status === 'HIDDEN' ? 'Article is visible on the blog again' : 'Article hidden from the blog');
      reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusySlug(null);
    }
  };

  const catNames: string[] = Array.from(new Set([...(cats.data?.categories || []).map((c: any) => c.name), ...rows.map((r) => r.category).filter((c) => c !== '—')]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blogs"
        subtitle="Write and publish articles for the StampDraw blog — no code changes needed."
        actions={
          <Link href="/admin/blogs/new">
            <Button icon={<Plus className="w-4 h-4" />}>New post</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Total blogs" value={fmtNum(stats.total)} icon={<FileText className="w-5 h-5" />} tone="navy" loading={!data} />
        <StatCard label="Published" value={fmtNum(stats.published)} icon={<Send className="w-5 h-5" />} tone="mint" loading={!data} />
        <StatCard label="Drafts" value={fmtNum(stats.drafts)} icon={<PenLine className="w-5 h-5" />} tone="peach" loading={!data} />
        <StatCard label="Scheduled" value={fmtNum(stats.scheduled)} icon={<CalendarClock className="w-5 h-5" />} tone="lilac" loading={!data} />
        <StatCard label="Total views" value={fmtNum(stats.views)} icon={<Eye className="w-5 h-5" />} tone="pink" loading={!data} hint="unique visits per 30 min" />
      </div>

      <Card padded={false}>
        <div className="flex flex-col lg:flex-row lg:flex-wrap gap-3 p-4 border-b border-adm-line">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search posts by title" className="lg:w-72" />
          <Segmented
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'PUBLISHED', label: 'Published' },
              { value: 'DRAFT', label: 'Drafts' },
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'HIDDEN', label: 'Hidden' },
              { value: 'builtin', label: 'Built-in' },
            ]}
          />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="lg:w-48 lg:ml-auto" aria-label="Category">
            <option value="all">All categories</option>
            {catNames.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="No posts found"
            text="Write your first article — it appears on the public blog as soon as you publish it."
            action={
              <Link href="/admin/blogs/new">
                <Button icon={<Plus className="w-4 h-4" />}>New post</Button>
              </Link>
            }
          />
        ) : (
          <div className="px-4 pb-4">
            <Table>
              <thead>
                <tr>
                  <Th>Post</Th>
                  <Th>Author</Th>
                  <Th>Category</Th>
                  <Th>Date</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Views</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.key} className="hover:bg-[#fafbfe] cursor-pointer" onClick={() => r.id && router.push(`/admin/blogs/${r.id}`)}>
                    <Td>
                      <div className="flex items-center gap-3 min-w-[260px]">
                        <div className="w-16 h-11 rounded-lg overflow-hidden bg-slate-900 flex-shrink-0 border border-adm-line">
                          {r.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={assetUrl(r.image)} alt="" className="w-full h-full object-cover" />
                          ) : r.builtin ? (
                            <BlogIllustration slug={r.slug} />
                          ) : (
                            <div className="w-full h-full bg-adm-brand-50 flex items-center justify-center text-adm-brand">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold line-clamp-1">{r.title}</div>
                          <div className="text-xs text-adm-faint truncate">/blogs/{r.slug}</div>
                        </div>
                      </div>
                    </Td>
                    <Td className="text-sm whitespace-nowrap">{r.author}</Td>
                    <Td className="text-xs text-adm-muted whitespace-nowrap">{r.category}</Td>
                    <Td className="text-xs text-adm-muted whitespace-nowrap">{r.builtin ? r.date : fmtDate(r.date)}</Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        <StatusBadge status={r.status} />
                        {r.builtin && <Badge tone="violet">Built-in</Badge>}
                      </div>
                    </Td>
                    <Td className="text-right tabular-nums font-semibold">{fmtNum(r.views)}</Td>
                    <Td className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        {r.status === 'PUBLISHED' && (
                          <a href={`/blogs/${r.slug}`} target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-adm-muted hover:bg-adm-bg hover:text-adm-ink" title="View on site" aria-label="View on site">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        {r.builtin ? (
                          <>
                            <button
                              onClick={() => toggleBuiltin(r)}
                              disabled={busySlug === r.slug}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-adm-muted hover:bg-adm-bg hover:text-adm-ink disabled:opacity-40"
                              title={r.status === 'HIDDEN' ? 'Show on blog' : 'Hide from blog'}
                              aria-label={r.status === 'HIDDEN' ? 'Show on blog' : 'Hide from blog'}
                            >
                              {r.status === 'HIDDEN' ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <Link href={`/admin/blogs/new?from=${r.slug}`} className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-semibold text-adm-brand hover:bg-adm-brand-50" title="Copy into the editor so it can be edited">
                              <Wand2 className="w-3.5 h-3.5" /> Make editable
                            </Link>
                          </>
                        ) : (
                          <Link href={`/admin/blogs/${r.id}`} className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-adm-muted hover:bg-adm-bg hover:text-adm-ink" title="Edit" aria-label="Edit">
                            <Pencil className="w-4 h-4" />
                          </Link>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={Math.min(page, pages)} pages={pages} total={filtered.length} pageSize={PAGE} onPage={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}

export default function BlogsPage() {
  return (
    <React.Suspense fallback={null}>
      <BlogsContent />
    </React.Suspense>
  );
}

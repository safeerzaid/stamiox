'use client';

import React, { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { BlogForm, emptyDraft } from '@/components/admin/BlogForm';
import { useAdmin } from '@/components/admin/AdminProviders';
import { BLOG_POSTS } from '@/data/blogs';
import { builtinToHtml } from '@/components/admin/blog-helpers';

function NewPost() {
  const params = useSearchParams();
  const { admin } = useAdmin();
  const from = params.get('from');
  // "Make editable": start from a built-in article, keeping its URL so links keep working
  const initial = useMemo(() => {
    const base = emptyDraft(admin?.name);
    const b = from ? BLOG_POSTS.find((p) => p.slug === from) : undefined;
    if (!b) return base;
    return {
      ...base,
      title: b.title,
      slug: b.slug,
      excerpt: b.excerpt,
      contentHtml: builtinToHtml(b),
      categoryId: b.category.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      tags: b.tags.join(', '),
      authorName: b.author.name,
      replacesBuiltin: b.slug,
    };
  }, [from, admin?.name]);
  return <BlogForm key={from || 'new'} initial={initial} />;
}

export default function NewBlogPage() {
  return (
    <Suspense fallback={null}>
      <NewPost />
    </Suspense>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAdminData } from '@/components/admin/AdminProviders';
import { BlogForm, postToDraft } from '@/components/admin/BlogForm';
import { Card, ErrorState, Skeleton } from '@/components/admin/ui';

export default function EditBlogPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useAdminData<any>(`/blogs/${id}`, [id]);
  if (error && !data) {
    return (
      <Card>
        <ErrorState message={error} onRetry={reload} />
        <p className="text-center pb-6">
          <Link href="/admin/blogs" className="text-sm font-semibold text-adm-brand">
            Back to posts
          </Link>
        </p>
      </Card>
    );
  }
  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-[520px]" />
      </div>
    );
  }
  return <BlogForm key={data.post.id + data.post.updatedAt} initial={postToDraft(data.post)} post={data.post} />;
}

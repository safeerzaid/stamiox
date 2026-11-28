'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, ChevronRight, Clock, Share2, Check, Tag } from 'lucide-react';
import '@/styles/blog-content.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const ORIGIN = API.replace(/\/api\/?$/, '');
export const blogAsset = (u?: string) => (!u ? '' : u.startsWith('/uploads/') ? `${ORIGIN}${u}` : u);

export interface ManagedPost {
  slug: string;
  title: string;
  excerpt: string;
  contentHtml?: string;
  featuredImage: string;
  ogImage: string;
  category: string;
  tags: string[];
  authorName: string;
  publishedAt: string;
  readTime: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
}

const setMeta = (name: string, content: string, attr: 'name' | 'property' = 'name') => {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.content = content;
};

/** A blog post written in the admin dashboard. Its HTML was sanitised by the server when saved. */
export function ManagedBlogPost({ post }: { post: ManagedPost }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = `${post.metaTitle || post.title} | StampDraw Blog`;
    setMeta('description', post.metaDescription || post.excerpt);
    setMeta('keywords', post.metaKeywords);
    setMeta('og:title', post.metaTitle || post.title, 'property');
    setMeta('og:description', post.metaDescription || post.excerpt, 'property');
    setMeta('og:image', blogAsset(post.ogImage || post.featuredImage), 'property');
  }, [post]);

  const date = new Date(post.publishedAt).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <nav className="flex items-center gap-2 text-xs text-slate-500 truncate">
            <Link href="/" className="hover:text-blue-600">Home</Link>
            <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
            <Link href="/blogs" className="hover:text-blue-600">Blog</Link>
            <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="text-slate-900 dark:text-slate-200 font-medium truncate max-w-[200px] sm:max-w-md">{post.title}</span>
          </nav>
          <Link href="/blogs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700">
            <ArrowLeft className="w-3.5 h-3.5" /> All Articles
          </Link>
        </div>
      </div>

      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <span className="inline-block px-3.5 py-1 rounded-full text-xs font-semibold border bg-blue-500/10 text-blue-600 border-blue-200">{post.category}</span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-900 dark:text-white mt-6 mb-5 leading-[1.15]">{post.title}</h1>
          {post.excerpt && <p className="text-lg text-slate-600 dark:text-slate-300 max-w-3xl mx-auto leading-relaxed">{post.excerpt}</p>}
          <div className="flex flex-wrap items-center justify-center gap-4 mt-8 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">{post.authorName.charAt(0)}</span>
              <b className="text-slate-900 dark:text-white">{post.authorName}</b>
            </span>
            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{date}</span>
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{post.readTime}</span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="flex items-center gap-1 font-semibold text-blue-600"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? 'Link copied' : 'Share'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        {post.featuredImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={blogAsset(post.featuredImage)} alt="" className="w-full rounded-3xl mb-10 aspect-[16/8] object-cover shadow-lg" />
        )}
        <article className="blog-html" dangerouslySetInnerHTML={{ __html: post.contentHtml || '' }} />
        {post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-12 pt-8 border-t border-slate-200 dark:border-slate-800">
            <Tag className="w-4 h-4 text-slate-400" />
            {post.tags.map((t) => (
              <span key={t} className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {t}
              </span>
            ))}
          </div>
        )}
        <div className="mt-12 text-center">
          <Link href="/blogs" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm">
            <ArrowLeft className="w-4 h-4" /> Back to all articles
          </Link>
        </div>
      </main>
    </div>
  );
}

/** count a post view once per visit (the server also de-duplicates) */
export function recordBlogView(slug: string) {
  try {
    const k = `stamiox_view_${slug}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
  } catch {
    /* storage blocked — the server still de-duplicates */
  }
  fetch(`${API}/blogs/${encodeURIComponent(slug)}/view`, { method: 'POST', keepalive: true }).catch(() => {});
}

export const BLOG_API = API;

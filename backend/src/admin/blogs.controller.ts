import { Request, Response } from 'express';
import { db } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { cleanHtml, fail, paginate, readTime, safeUrl, slugify, sortBy, str } from './util';
import { BlogEntity, BlogStatus } from '../services/store.types';
import { logActivity, newId, notifyAdmins } from '../services/activity.service';

/**
 * Blog posts written in the dashboard. The public /blogs pages read them through the public
 * endpoints below, next to the built-in articles that ship with the site's code. A built-in
 * article can be hidden, or converted into an editable post (the copy then replaces it).
 */

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isLive = (b: BlogEntity, now = new Date()) =>
  b.status === 'PUBLISHED' || (b.status === 'SCHEDULED' && !!b.publishAt && new Date(b.publishAt) <= now);

const categoryName = (id?: string) => (id ? db.blogCategories.get(id)?.name || '' : '');

function adminRow(b: BlogEntity) {
  return {
    ...b,
    categoryName: categoryName(b.categoryId),
    live: isLive(b),
    views: db.blogViews[b.slug] || 0,
    readTime: readTime(b.contentHtml),
  };
}

function publicPost(b: BlogEntity, withContent: boolean) {
  return {
    id: b.id,
    slug: b.slug,
    title: b.title,
    excerpt: b.excerpt,
    ...(withContent ? { contentHtml: b.contentHtml } : {}),
    featuredImage: b.featuredImage || '',
    ogImage: b.ogImage || '',
    category: categoryName(b.categoryId) || 'Articles',
    tags: b.tags,
    authorName: b.authorName,
    publishedAt: b.publishedAt || b.publishAt || b.createdAt,
    updatedAt: b.updatedAt,
    readTime: readTime(b.contentHtml),
    metaTitle: b.metaTitle || '',
    metaDescription: b.metaDescription || '',
    metaKeywords: b.metaKeywords || '',
    replacesBuiltin: b.replacesBuiltin || null,
  };
}

/** slugs the public site must not serve from its built-in articles */
const suppressedSlugs = () => Array.from(new Set([...db.hiddenBuiltinBlogs, ...Array.from(db.blogs.values()).map((b) => b.slug)]));

// ── admin ──

export const listBlogs = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  const status = str(req.query.status, 20).toUpperCase();
  const category = str(req.query.category, 60);
  let list = Array.from(db.blogs.values());
  if (q) list = list.filter((b) => b.title.toLowerCase().includes(q) || b.slug.includes(q) || b.tags.some((t) => t.includes(q)));
  if (status === 'PUBLISHED') list = list.filter((b) => isLive(b));
  else if (status === 'SCHEDULED') list = list.filter((b) => b.status === 'SCHEDULED' && !isLive(b));
  else if (status === 'DRAFT') list = list.filter((b) => b.status === 'DRAFT');
  if (category) list = list.filter((b) => b.categoryId === category);
  const sort = str(req.query.sort, 20) || 'updatedAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const getters: Record<string, (b: BlogEntity) => any> = {
    updatedAt: (b) => new Date(b.updatedAt),
    publishedAt: (b) => (b.publishedAt || b.publishAt ? new Date((b.publishedAt || b.publishAt) as Date) : undefined),
    title: (b) => b.title.toLowerCase(),
    views: (b) => db.blogViews[b.slug] || 0,
  };
  list = sortBy(list, getters[sort] || getters.updatedAt, order);
  const page = paginate(list, req.query, 50);
  return res.json({
    success: true,
    ...page,
    items: page.items.map(adminRow),
    hiddenBuiltinSlugs: db.hiddenBuiltinBlogs,
    views: db.blogViews,
  });
};

export const getBlog = async (req: AdminRequest, res: Response) => {
  const b = db.blogs.get(req.params.id);
  if (!b) return fail(res, 404, 'Post not found');
  return res.json({ success: true, post: adminRow(b) });
};

function readBlogInput(body: any, existing?: BlogEntity): { data?: Partial<BlogEntity>; error?: [string, string] } {
  const title = str(body.title, 160);
  if (!title) return { error: ['Give the post a title', 'title'] };
  const slug = str(body.slug, 90).toLowerCase() || slugify(title);
  if (!SLUG_RE.test(slug)) return { error: ['The URL slug may only use lowercase letters, numbers and dashes', 'slug'] };
  const clash = Array.from(db.blogs.values()).find((b) => b.slug === slug && b.id !== existing?.id);
  if (clash) return { error: ['Another post already uses this URL slug', 'slug'] };

  const status = (['DRAFT', 'PUBLISHED', 'SCHEDULED'].includes(body.status) ? body.status : 'DRAFT') as BlogStatus;
  const contentHtml = cleanHtml(typeof body.contentHtml === 'string' ? body.contentHtml.slice(0, 500_000) : '');
  const plain = contentHtml.replace(/<[^>]+>/g, '').trim();
  if (status !== 'DRAFT' && plain.length < 20 && !/<img/i.test(contentHtml)) return { error: ['Write the post content before publishing', 'contentHtml'] };

  let publishAt: Date | undefined;
  if (status === 'SCHEDULED') {
    publishAt = new Date(String(body.publishAt || ''));
    if (isNaN(publishAt.getTime())) return { error: ['Pick the date and time to publish', 'publishAt'] };
    if (publishAt.getTime() < Date.now() - 60_000 && !(existing && existing.status === 'SCHEDULED')) {
      return { error: ['The scheduled time is in the past — publish now instead', 'publishAt'] };
    }
  }
  const categoryId = str(body.categoryId, 60);
  if (categoryId && !db.blogCategories.has(categoryId)) return { error: ['Choose an existing category', 'categoryId'] };
  const tags = (Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(','))
    .map((t: unknown) => str(t, 40).toLowerCase())
    .filter(Boolean)
    .slice(0, 20);

  return {
    data: {
      title,
      slug,
      excerpt: str(body.excerpt, 400),
      contentHtml,
      featuredImage: safeUrl(body.featuredImage) || undefined,
      ogImage: safeUrl(body.ogImage) || undefined,
      categoryId: categoryId || undefined,
      tags: Array.from(new Set(tags)),
      authorName: str(body.authorName, 80) || db.settings.platform.defaultBlogAuthor,
      status,
      publishAt,
      metaTitle: str(body.metaTitle, 120) || undefined,
      metaDescription: str(body.metaDescription, 320) || undefined,
      metaKeywords: str(body.metaKeywords, 300) || undefined,
    },
  };
}

function announceIfLive(b: BlogEntity, wasLive: boolean, adminName: string, adminId?: string) {
  if (!wasLive && isLive(b)) {
    if (!b.publishedAt) b.publishedAt = b.status === 'SCHEDULED' && b.publishAt ? new Date(b.publishAt) : new Date();
    logActivity('blog.published', `Blog post “${b.title}” was published`, adminId, { blogId: b.id, slug: b.slug, by: adminName });
    notifyAdmins('blog.published', 'Blog post published', `“${b.title}” is now live on the blog.`, { link: `/admin/blogs/${b.id}`, severity: 'success' });
  }
}

export const createBlog = async (req: AdminRequest, res: Response) => {
  const { data, error } = readBlogInput(req.body || {});
  if (error) return fail(res, 400, error[0], error[1]);
  const replaces = str(req.body?.replacesBuiltin, 90);
  const now = new Date();
  const b: BlogEntity = {
    ...(data as BlogEntity),
    id: newId('blog'),
    authorId: req.admin!.id,
    replacesBuiltin: replaces && SLUG_RE.test(replaces) ? replaces : undefined,
    createdAt: now,
    updatedAt: now,
  };
  announceIfLive(b, false, req.admin!.name, req.admin!.id);
  db.blogs.set(b.id, b);
  db.save();
  logActivity('admin.action', `${req.admin!.name} created blog post “${b.title}”`, req.admin!.id, { action: 'blog.create', blogId: b.id });
  return res.status(201).json({ success: true, post: adminRow(b) });
};

export const updateBlog = async (req: AdminRequest, res: Response) => {
  const existing = db.blogs.get(req.params.id);
  if (!existing) return fail(res, 404, 'Post not found');
  const { data, error } = readBlogInput(req.body || {}, existing);
  if (error) return fail(res, 400, error[0], error[1]);
  const wasLive = isLive(existing);
  const oldSlug = existing.slug;
  const b: BlogEntity = { ...existing, ...(data as BlogEntity), updatedAt: new Date() };
  if (b.status !== 'SCHEDULED') b.publishAt = undefined;
  if (oldSlug !== b.slug && db.blogViews[oldSlug]) {
    db.blogViews[b.slug] = (db.blogViews[b.slug] || 0) + db.blogViews[oldSlug];
    delete db.blogViews[oldSlug];
  }
  announceIfLive(b, wasLive, req.admin!.name, req.admin!.id);
  db.blogs.set(b.id, b);
  db.save();
  logActivity('admin.action', `${req.admin!.name} updated blog post “${b.title}”`, req.admin!.id, { action: 'blog.update', blogId: b.id });
  return res.json({ success: true, post: adminRow(b) });
};

export const deleteBlog = async (req: AdminRequest, res: Response) => {
  const b = db.blogs.get(req.params.id);
  if (!b) return fail(res, 404, 'Post not found');
  db.blogs.delete(b.id);
  // deleting an edited copy of a built-in article keeps the article hidden rather than reviving the old text
  if (b.replacesBuiltin && !db.hiddenBuiltinBlogs.includes(b.replacesBuiltin)) db.hiddenBuiltinBlogs.push(b.replacesBuiltin);
  db.save();
  logActivity('admin.action', `${req.admin!.name} deleted blog post “${b.title}”`, req.admin!.id, { action: 'blog.delete', blogId: b.id });
  return res.json({ success: true });
};

export const setBuiltinVisibility = async (req: AdminRequest, res: Response) => {
  const slug = str(req.params.slug, 90);
  if (!SLUG_RE.test(slug)) return fail(res, 400, 'Unknown article');
  const hidden = req.body?.hidden === true;
  db.hiddenBuiltinBlogs = db.hiddenBuiltinBlogs.filter((s) => s !== slug);
  if (hidden) db.hiddenBuiltinBlogs.push(slug);
  db.save();
  logActivity('admin.action', `${req.admin!.name} ${hidden ? 'hid' : 'restored'} built-in article “${slug}”`, req.admin!.id, { action: 'blog.builtin', slug });
  return res.json({ success: true, hiddenBuiltinSlugs: db.hiddenBuiltinBlogs });
};

// ── blog categories ──

export const listBlogCategories = async (_req: AdminRequest, res: Response) => {
  const posts = Array.from(db.blogs.values());
  const cats = Array.from(db.blogCategories.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({ ...c, posts: posts.filter((p) => p.categoryId === c.id).length }));
  return res.json({ success: true, categories: cats });
};

export const createBlogCategory = async (req: AdminRequest, res: Response) => {
  const name = str(req.body?.name, 60);
  if (!name) return fail(res, 400, 'Enter a category name', 'name');
  const slug = slugify(name);
  if (!slug) return fail(res, 400, 'Enter a category name', 'name');
  if (db.blogCategories.has(slug) || Array.from(db.blogCategories.values()).some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return fail(res, 409, 'This category already exists', 'name');
  }
  const cat = { id: slug, name, slug, description: str(req.body?.description, 200), createdAt: new Date() };
  db.blogCategories.set(cat.id, cat);
  db.save();
  return res.status(201).json({ success: true, category: { ...cat, posts: 0 } });
};

export const updateBlogCategory = async (req: AdminRequest, res: Response) => {
  const cat = db.blogCategories.get(req.params.id);
  if (!cat) return fail(res, 404, 'Category not found');
  if (req.body?.name !== undefined) {
    const name = str(req.body.name, 60);
    if (!name) return fail(res, 400, 'Enter a category name', 'name');
    cat.name = name;
  }
  if (req.body?.description !== undefined) cat.description = str(req.body.description, 200);
  db.save();
  return res.json({ success: true, category: { ...cat, posts: Array.from(db.blogs.values()).filter((p) => p.categoryId === cat.id).length } });
};

export const deleteBlogCategory = async (req: AdminRequest, res: Response) => {
  const cat = db.blogCategories.get(req.params.id);
  if (!cat) return fail(res, 404, 'Category not found');
  const used = Array.from(db.blogs.values()).filter((p) => p.categoryId === cat.id).length;
  if (used) return fail(res, 409, `${used} post(s) use this category — move them to another category first`);
  db.blogCategories.delete(cat.id);
  db.save();
  return res.json({ success: true });
};

// ── public (no sign-in) ──

export const publicListBlogs = async (_req: Request, res: Response) => {
  const now = new Date();
  const posts = Array.from(db.blogs.values())
    .filter((b) => isLive(b, now))
    .sort((a, b) => new Date(b.publishedAt || b.publishAt || b.createdAt).getTime() - new Date(a.publishedAt || a.publishAt || a.createdAt).getTime())
    .map((b) => publicPost(b, false));
  res.setHeader('Cache-Control', 'public, max-age=30');
  return res.json({ success: true, posts, suppressedSlugs: suppressedSlugs() });
};

export const publicGetBlog = async (req: Request, res: Response) => {
  const slug = str(req.params.slug, 90).toLowerCase();
  const b = Array.from(db.blogs.values()).find((x) => x.slug === slug);
  if (b && isLive(b)) return res.json({ success: true, post: publicPost(b, true) });
  return res.status(404).json({ success: false, message: 'Post not found', suppressed: suppressedSlugs().includes(slug) });
};

const recentViews = new Map<string, number>();
export const publicRecordView = async (req: Request, res: Response) => {
  const slug = str(req.params.slug, 90).toLowerCase();
  if (!SLUG_RE.test(slug)) return res.status(204).end();
  // only count articles that exist: a live post, or a known built-in slug the site sent
  const post = Array.from(db.blogs.values()).find((x) => x.slug === slug);
  if (post ? !isLive(post) : db.hiddenBuiltinBlogs.includes(slug)) return res.status(204).end();
  if (!post && Object.keys(db.blogViews).length > 1000) return res.status(204).end();
  const key = `${req.ip}|${slug}`;
  const last = recentViews.get(key) || 0;
  if (Date.now() - last > 30 * 60 * 1000) {
    recentViews.set(key, Date.now());
    if (recentViews.size > 50_000) recentViews.clear();
    db.blogViews[slug] = (db.blogViews[slug] || 0) + 1;
    db.save();
  }
  return res.status(204).end();
};

/** scheduled posts: record the moment they go live (activity + notification) */
export function startBlogScheduler() {
  const tick = () => {
    const now = new Date();
    for (const b of db.blogs.values()) {
      if (b.status === 'SCHEDULED' && b.publishAt && new Date(b.publishAt) <= now) {
        const announced = !!b.publishedAt;
        if (!b.publishedAt) b.publishedAt = new Date(b.publishAt);
        b.status = 'PUBLISHED';
        if (!announced) {
          logActivity('blog.published', `Scheduled blog post “${b.title}” went live`, undefined, { blogId: b.id, slug: b.slug });
          notifyAdmins('blog.published', 'Scheduled post is live', `“${b.title}” is now live on the blog.`, { link: `/admin/blogs/${b.id}`, severity: 'success' });
        }
        b.updatedAt = now;
        db.save();
      }
    }
  };
  tick();
  setInterval(tick, 60 * 1000).unref();
}

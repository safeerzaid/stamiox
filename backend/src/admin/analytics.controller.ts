import { Response } from 'express';
import { db } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { isAdminRole } from './permissions';
import { allCatalogTemplates, savesByTemplate } from '../services/catalog.service';
import { DateRange, bucketKey, buckets, growth, inRange, parseRange } from './util';
import { quotaFor } from '../services/export-quota.service';
import { ActivityEntity } from '../services/store.types';

const DAY = 24 * 3600 * 1000;

/** platform users = everyone except dashboard admins */
export const platformUsers = () => db.allUsers().filter((u) => !isAdminRole(u.role));

/** distinct users active in a window: activity log events + last-active stamps */
function activeUserIds(from: Date, to: Date): Set<string> {
  const ids = new Set<string>();
  const adminIds = new Set(db.allUsers().filter((u) => isAdminRole(u.role)).map((u) => u.id));
  for (const a of db.activities) {
    if (a.userId && a.type !== 'admin.action' && !adminIds.has(a.userId) && inRange(a.createdAt, from, to)) ids.add(a.userId);
  }
  for (const u of platformUsers()) {
    if (inRange(u.lastActiveAt, from, to) || inRange(u.lastLoginAt, from, to)) ids.add(u.id);
  }
  return ids;
}

export function describeActivity(a: ActivityEntity) {
  const u = a.userId ? db.allUsers().find((x) => x.id === a.userId) : undefined;
  return {
    id: a.id,
    type: a.type,
    description: a.description,
    meta: a.meta || {},
    createdAt: a.createdAt,
    user: u ? { id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl || '', isAdmin: isAdminRole(u.role) } : a.userId ? { id: a.userId, name: 'Deleted user', email: '', avatarUrl: '', isAdmin: false } : null,
  };
}

function blogCounts() {
  const now = new Date();
  const posts = Array.from(db.blogs.values());
  const live = (b: (typeof posts)[number]) => b.status === 'PUBLISHED' || (b.status === 'SCHEDULED' && b.publishAt && new Date(b.publishAt) <= now);
  return {
    published: posts.filter(live).length,
    drafts: posts.filter((b) => b.status === 'DRAFT').length,
    scheduled: posts.filter((b) => b.status === 'SCHEDULED' && !live(b)).length,
    total: posts.length,
    /** built-in articles that are hidden or replaced by an editable copy — the dashboard subtracts them */
    hiddenBuiltinSlugs: db.hiddenBuiltinBlogs,
    replacedBuiltinSlugs: posts.map((b) => b.replacesBuiltin).filter(Boolean),
    totalViews: Object.values(db.blogViews).reduce((s, v) => s + v, 0),
  };
}

export const getAnalytics = async (req: AdminRequest, res: Response) => {
  const r: DateRange = parseRange(req.query);
  const now = new Date();
  const users = platformUsers();
  const userIds = new Set(users.map((u) => u.id));
  const projects = db.allProjects().filter((p) => userIds.has(p.userId));
  const favourites = Array.from(db.favourites.values()).filter((f) => userIds.has(f.userId));
  const templates = allCatalogTemplates();
  const saves = savesByTemplate();

  const count = <T>(list: T[], get: (x: T) => Date | undefined, from: Date, to: Date) => list.filter((x) => inRange(get(x), from, to)).length;

  // ── headline metrics ──
  const newInRange = count(users, (u) => u.createdAt, r.from, r.to);
  const newPrev = count(users, (u) => u.createdAt, r.prevFrom, r.prevTo);
  const usersAtStart = users.filter((u) => new Date(u.createdAt) < r.from).length;
  const active = activeUserIds(r.from, r.to);
  const activePrev = activeUserIds(r.prevFrom, r.prevTo);

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - DAY);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const sameDayLastMonth = new Date(lastMonthStart.getTime() + (now.getTime() - monthStart.getTime()));
  const newToday = count(users, (u) => u.createdAt, todayStart, now);
  const newYesterday = count(users, (u) => u.createdAt, yesterdayStart, new Date(todayStart.getTime() - 1));
  const newMonth = count(users, (u) => u.createdAt, monthStart, now);
  const newLastMonthToDate = count(users, (u) => u.createdAt, lastMonthStart, sameDayLastMonth);

  const stampsInRange = count(projects, (p) => p.createdAt, r.from, r.to);
  const stampsPrev = count(projects, (p) => p.createdAt, r.prevFrom, r.prevTo);
  const savesInRange = count(favourites, (f) => f.createdAt, r.from, r.to);
  const savesPrev = count(favourites, (f) => f.createdAt, r.prevFrom, r.prevTo);
  const blogs = blogCounts();

  // StampDraw is free — the one limit is exports
  const exportsAll = db.exports.filter((e) => userIds.has(e.userId));
  const exportsInRange = count(exportsAll, (e) => e.createdAt, r.from, r.to);
  const exportsPrev = count(exportsAll, (e) => e.createdAt, r.prevFrom, r.prevTo);
  const atLimit = users.filter((u) => quotaFor(u).remaining <= 0).length;

  const metrics = {
    totalUsers: { value: users.length, change: newInRange, growth: growth(users.length, usersAtStart) },
    activeUsers: { value: active.size, growth: growth(active.size, activePrev.size) },
    newUsersToday: { value: newToday, growth: growth(newToday, newYesterday), compareLabel: 'vs yesterday' },
    newUsersThisMonth: { value: newMonth, growth: growth(newMonth, newLastMonthToDate), compareLabel: 'vs same point last month' },
    createdStamps: { value: projects.length, change: stampsInRange, growth: growth(stampsInRange, stampsPrev) },
    savedStamps: { value: favourites.length, change: savesInRange, growth: growth(savesInRange, savesPrev) },
    publishedTemplates: { value: templates.filter((t) => t.published && !t.deleted).length, total: templates.filter((t) => !t.deleted).length },
    publicStamps: { value: projects.filter((p) => p.isPublic).length },
    blogs,
    exports: {
      value: exportsAll.length,
      change: exportsInRange,
      growth: growth(exportsInRange, exportsPrev),
      atLimit,
      limit: db.settings.platform.exportLimit,
      period: db.settings.platform.exportPeriod,
    },
  };

  // ── time series ──
  const bs = buckets(r);
  const idx = new Map(bs.map((b, i) => [b.key, i]));
  const series = bs.map((b) => ({ key: b.key, label: b.label, users: 0, stamps: 0, saves: 0, templateUses: 0, exports: 0, activeUsers: 0 }));
  const activeSets = bs.map(() => new Set<string>());
  const put = (d: Date | string | undefined, field: 'users' | 'stamps' | 'saves' | 'templateUses' | 'exports') => {
    if (!d || !inRange(d, r.from, r.to)) return;
    const i = idx.get(bucketKey(new Date(d), r.bucket));
    if (i !== undefined) series[i][field]++;
  };
  users.forEach((u) => put(u.createdAt, 'users'));
  projects.forEach((p) => put(p.createdAt, 'stamps'));
  favourites.forEach((f) => put(f.createdAt, 'saves'));
  exportsAll.forEach((e) => put(e.createdAt, 'exports'));
  for (const a of db.activities) {
    if (!inRange(a.createdAt, r.from, r.to)) continue;
    if (a.type === 'template.used') put(a.createdAt, 'templateUses');
    if (a.userId && userIds.has(a.userId)) {
      const i = idx.get(bucketKey(new Date(a.createdAt), r.bucket));
      if (i !== undefined) activeSets[i].add(a.userId);
    }
  }
  users.forEach((u) => {
    for (const d of [u.lastActiveAt, u.lastLoginAt]) {
      if (d && inRange(d, r.from, r.to)) {
        const i = idx.get(bucketKey(new Date(d), r.bucket));
        if (i !== undefined) activeSets[i].add(u.id);
      }
    }
  });
  activeSets.forEach((s, i) => (series[i].activeUsers = s.size));

  // ── DAU / WAU / MAU ──
  const activeCounts = {
    daily: activeUserIds(new Date(now.getTime() - DAY), now).size,
    weekly: activeUserIds(new Date(now.getTime() - 7 * DAY), now).size,
    monthly: activeUserIds(new Date(now.getTime() - 30 * DAY), now).size,
  };

  // ── rankings ──
  const usesInRange = new Map<string, number>();
  for (const a of db.activities) {
    if (a.type === 'template.used' && a.meta?.templateId && inRange(a.createdAt, r.from, r.to)) {
      usesInRange.set(a.meta.templateId, (usesInRange.get(a.meta.templateId) || 0) + 1);
    }
  }
  const topTemplates = templates
    .filter((t) => !t.deleted)
    .map((t) => {
      const u = db.templateUsage[t.id];
      const totalUses = (u?.opens || 0) + (u?.customizes || 0);
      return {
        id: t.id,
        title: t.title,
        category: t.category,
        shape: t.shape,
        widthMm: t.widthMm,
        heightMm: t.heightMm,
        defaultData: t.defaultData,
        uses: totalUses,
        usesInRange: usesInRange.get(t.id) || 0,
        saves: saves.get(t.id) || 0,
      };
    })
    .filter((t) => t.uses + t.saves > 0)
    .sort((a, b) => b.uses + b.saves * 2 - (a.uses + a.saves * 2))
    .slice(0, 8);

  const actsByUser = new Map<string, number>();
  for (const a of db.activities) if (a.userId && userIds.has(a.userId) && inRange(a.createdAt, r.from, r.to)) actsByUser.set(a.userId, (actsByUser.get(a.userId) || 0) + 1);
  const stampsByUser = new Map<string, number>();
  projects.forEach((p) => stampsByUser.set(p.userId, (stampsByUser.get(p.userId) || 0) + 1));
  const savesByUser = new Map<string, number>();
  favourites.forEach((f) => savesByUser.set(f.userId, (savesByUser.get(f.userId) || 0) + 1));
  const mostActiveUsers = users
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      avatarUrl: u.avatarUrl || '',
      stamps: stampsByUser.get(u.id) || 0,
      saves: savesByUser.get(u.id) || 0,
      activities: actsByUser.get(u.id) || 0,
      lastActiveAt: u.lastActiveAt || u.lastLoginAt || null,
    }))
    .filter((u) => u.stamps + u.saves + u.activities > 0)
    .sort((a, b) => b.activities + b.stamps * 3 + b.saves - (a.activities + a.stamps * 3 + a.saves))
    .slice(0, 8);

  const topBlogs = Object.entries(db.blogViews)
    .map(([slug, views]) => {
      const post = Array.from(db.blogs.values()).find((b) => b.slug === slug);
      return { slug, views, title: post?.title, status: post?.status, builtin: !post };
    })
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);

  const recentActivity = db.activities
    .filter((a) => a.type !== 'admin.action')
    .slice(-12)
    .reverse()
    .map(describeActivity);

  const projectCategories: Record<string, number> = {};
  projects.forEach((p) => (projectCategories[p.category || 'custom'] = (projectCategories[p.category || 'custom'] || 0) + 1));
  const exportsByFormat: Record<string, number> = {};
  exportsAll.forEach((e) => (exportsByFormat[e.format] = (exportsByFormat[e.format] || 0) + 1));

  const firstActivity = db.activities[0]?.createdAt || null;

  return res.json({
    success: true,
    range: { key: r.key, from: r.from, to: r.to, bucket: r.bucket },
    metrics,
    series,
    activeCounts,
    topTemplates,
    mostActiveUsers,
    topBlogs,
    recentActivity,
    projectCategories,
    exportsByFormat,
    trackingSince: firstActivity,
  });
};

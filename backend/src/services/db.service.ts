import { STAMP_TEMPLATES, StampTemplateSeed } from '../data/templates';
import { CLIPARTS, ClipartSeed } from '../data/cliparts';
import fs from 'fs';
import path from 'path';
import * as content from './content-store';
import {
  ActivityEntity,
  AdminSessionEntity,
  ExportEntity,
  BlogCategoryEntity,
  BlogEntity,
  CustomTemplateEntity,
  FavouriteEntity,
  NotificationEntity,
  PlatformSettings,
  TemplateCategoryEntity,
  TemplateOverride,
  TemplateUsage,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATE_CATEGORIES,
  DEFAULT_BLOG_CATEGORIES,
} from './store.types';

// Users, subscriptions and projects are written to this file so accounts survive a restart
// DATA_STORE_DIR lets a second instance (e.g. a test run) use its own copy of the data
export const DATA_STORE_DIR = process.env.DATA_STORE_DIR ? path.resolve(process.env.DATA_STORE_DIR) : path.resolve(__dirname, '../../data-store');
const STORE_FILE = path.join(DATA_STORE_DIR, 'db.json');

export interface UserEntity {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  /** login by mobile number (10 digits) or username */
  mobile?: string;
  username?: string;
  company?: string;
  role: string;
  /** ACTIVE (default) · INACTIVE (deactivated by an admin) · BLOCKED */
  status?: UserStatus;
  avatarUrl?: string;
  lastLoginAt?: Date;
  /** set by a super admin: the user must choose a new password before using the site */
  mustChangePassword?: boolean;
  /** AI design requests per day for this account (empty = the platform default) */
  aiDailyLimit?: number | null;
  lastActiveAt?: Date;
  /** admin override of the export allowance for this account (undefined = platform default) */
  exportLimitOverride?: number;
  /** exports made before this moment no longer count (set when an admin resets the allowance) */
  exportResetAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface SubscriptionEntity {
  id: string;
  userId: string;
  plan: 'FREE_TRIAL' | 'MONTHLY_PRO' | 'YEARLY_PRO' | 'ENTERPRISE';
  status: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  trialStartDate: Date;
  trialEndDate: Date;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StampProjectEntity {
  id: string;
  userId: string;
  title: string;
  description?: string;
  category: string;
  shape: 'ROUND' | 'RECTANGULAR' | 'OVAL' | 'SQUARE' | 'CUSTOM';
  widthMm: number;
  heightMm: number;
  inkColor: string;
  elementsJson: any;
  thumbnailSvg?: string;
  isTemplate: boolean;
  isPublic: boolean;
  /** set by an admin from the dashboard */
  isFeatured?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// In-Memory Database Store (with persistent seed data)
class DatabaseService {
  private users: Map<string, UserEntity> = new Map();
  private subscriptions: Map<string, SubscriptionEntity> = new Map();
  private projects: Map<string, StampProjectEntity> = new Map();
  private templates: Map<string, StampTemplateSeed> = new Map();
  private cliparts: Map<string, ClipartSeed> = new Map();

  // ── admin dashboard collections (persisted in the same store file) ──
  favourites: Map<string, FavouriteEntity> = new Map();
  activities: ActivityEntity[] = [];
  notifications: NotificationEntity[] = [];
  blogs: Map<string, BlogEntity> = new Map();
  blogCategories: Map<string, BlogCategoryEntity> = new Map();
  /** slug -> view count (covers admin posts and the built-in articles) */
  blogViews: Record<string, number> = {};
  /** built-in (code) articles hidden by an admin */
  hiddenBuiltinBlogs: string[] = [];
  templateOverrides: Record<string, TemplateOverride> = {};
  customTemplates: Map<string, CustomTemplateEntity> = new Map();
  templateCategories: Map<string, TemplateCategoryEntity> = new Map();
  templateUsage: Record<string, TemplateUsage> = {};
  exports: ExportEntity[] = [];
  settings: PlatformSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  adminSessions: Map<string, AdminSessionEntity> = new Map();

  /**
   * Designs, favourites, exports and activity: in db.json until scripts/migrate-content.ts has
   * copied them to PostgreSQL; from then on PostgreSQL is the stored copy (see content-store.ts).
   */
  contentInPostgres = false;
  /** resolves once it is known where they are kept (and they are loaded) */
  ready: Promise<void>;
  /** db.json's own copy of those four, kept as it was once PostgreSQL holds them */
  private frozenContent: { projects: unknown[]; favourites: unknown[]; activities: unknown[]; exports: unknown[] } = {
    projects: [],
    favourites: [],
    activities: [],
    exports: [],
  };

  constructor() {
    this.initSeedData();
    this.loadStore();
    this.ready = this.refreshContentSource().catch((e) => {
      console.error('[db] could not check where designs are stored — using db.json:', e instanceof Error ? e.message : e);
    });
  }

  /** after the content migration: load designs, favourites, exports and activity from PostgreSQL */
  async refreshContentSource(): Promise<void> {
    if (!process.env.DATABASE_URL) return;
    if (!(await content.isContentMigrated())) {
      this.contentInPostgres = false;
      return;
    }
    const c = await content.loadContent(20000);
    this.projects = new Map(c.projects.map((p) => [p.id, p]));
    this.favourites = new Map(c.favourites.map((f) => [f.id, f]));
    this.exports = c.exports;
    this.activities = c.activities;
    this.contentInPostgres = true;
  }

  /** writes to PostgreSQL never break the request; they are logged */
  private persist(what: string, job: () => Promise<void>): Promise<void> {
    if (!this.contentInPostgres) return Promise.resolve();
    return job().catch((e) => console.error(`[db] could not save ${what} to PostgreSQL:`, e instanceof Error ? e.message : e));
  }

  // ── favourites / exports / activity (all writes go through here) ──
  async addFavourite(f: FavouriteEntity): Promise<void> {
    this.favourites.set(f.id, f);
    this.scheduleSave();
    await this.persist('a favourite', () => content.insertFavourite(f));
  }
  async removeFavourite(id: string): Promise<void> {
    this.favourites.delete(id);
    this.scheduleSave();
    await this.persist('a favourite', () => content.deleteFavourite(id));
  }
  async addExport(e: ExportEntity): Promise<void> {
    this.exports.push(e);
    this.scheduleSave();
    await this.persist('an export record', () => content.insertExport(e));
  }
  async removeExport(id: string): Promise<void> {
    this.exports = this.exports.filter((e) => e.id !== id);
    this.scheduleSave();
    await this.persist('an export record', () => content.deleteExport(id));
  }
  /** activity is written in the background (logging must never slow a request down) */
  addActivity(a: ActivityEntity, max: number): void {
    this.activities.push(a);
    if (this.activities.length > max) this.activities.splice(0, this.activities.length - max);
    this.scheduleSave();
    void this.persist('activity', () => content.insertActivity(a));
  }

  // ── persistence ──
  private saveTimer: NodeJS.Timeout | null = null;
  private loadStore() {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      const revive = (o: any) => {
        for (const k of Object.keys(o)) if (/(Date|At|Start|End)$/.test(k) && typeof o[k] === 'string') o[k] = new Date(o[k]);
        return o;
      };
      (raw.users || []).forEach((u: any) => {
        if (u.mobile && /^\d{10}$/.test(u.mobile)) u.mobile = '+91' + u.mobile; // older accounts: India
        this.users.set(u.id, revive(u));
      });
      (raw.subscriptions || []).forEach((s: any) => this.subscriptions.set(s.userId, revive(s)));
      (raw.projects || []).forEach((p: any) => this.projects.set(p.id, revive(p)));
      this.frozenContent = { projects: raw.projects || [], favourites: raw.favourites || [], activities: raw.activities || [], exports: raw.exports || [] };
      (raw.favourites || []).forEach((f: any) => this.favourites.set(f.id, revive(f)));
      this.activities = (raw.activities || []).map(revive);
      this.notifications = (raw.notifications || []).map(revive);
      (raw.blogs || []).forEach((b: any) => this.blogs.set(b.id, revive(b)));
      if (Array.isArray(raw.blogCategories)) {
        this.blogCategories.clear();
        raw.blogCategories.forEach((c: any) => this.blogCategories.set(c.id, revive(c)));
      }
      this.blogViews = raw.blogViews || {};
      this.hiddenBuiltinBlogs = raw.hiddenBuiltinBlogs || [];
      this.templateOverrides = raw.templateOverrides || {};
      (raw.customTemplates || []).forEach((t: any) => this.customTemplates.set(t.id, revive(t)));
      if (Array.isArray(raw.templateCategories)) {
        this.templateCategories.clear();
        raw.templateCategories.forEach((c: any) => this.templateCategories.set(c.id, revive(c)));
      }
      this.templateUsage = raw.templateUsage || {};
      this.exports = (raw.exports || []).map(revive);
      if (raw.settings) this.settings = deepMerge(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), raw.settings);
      (raw.adminSessions || []).forEach((x: any) => {
        const sess = revive(x);
        if (sess.expiresAt > new Date()) this.adminSessions.set(sess.id, sess);
      });
    } catch (e) {
      console.warn('Could not read saved data store:', e);
    }
  }
  /** queue a write of the whole store (debounced) */
  save() {
    this.scheduleSave();
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
        const data = {
          users: Array.from(this.users.values()),
          subscriptions: Array.from(this.subscriptions.values()),
          projects: this.contentInPostgres ? this.frozenContent.projects : Array.from(this.projects.values()),
          favourites: this.contentInPostgres ? this.frozenContent.favourites : Array.from(this.favourites.values()),
          activities: this.contentInPostgres ? this.frozenContent.activities : this.activities,
          notifications: this.notifications,
          blogs: Array.from(this.blogs.values()),
          blogCategories: Array.from(this.blogCategories.values()),
          blogViews: this.blogViews,
          hiddenBuiltinBlogs: this.hiddenBuiltinBlogs,
          templateOverrides: this.templateOverrides,
          customTemplates: Array.from(this.customTemplates.values()),
          templateCategories: Array.from(this.templateCategories.values()),
          templateUsage: this.templateUsage,
          exports: this.contentInPostgres ? this.frozenContent.exports : this.exports,
          settings: this.settings,
          adminSessions: Array.from(this.adminSessions.values()),
        };
        fs.writeFileSync(STORE_FILE + '.tmp', JSON.stringify(data, null, 2));
        fs.renameSync(STORE_FILE + '.tmp', STORE_FILE);
      } catch (e) {
        console.error('Could not save data store:', e);
      }
    }, 200);
  }

  private initSeedData() {
    // Populate templates
    STAMP_TEMPLATES.forEach((t) => this.templates.set(t.id, t));
    // Populate cliparts
    CLIPARTS.forEach((c) => this.cliparts.set(c.id, c));
    // Default categories (replaced by the saved lists when the store loads)
    const seedAt = new Date('2026-01-01T00:00:00.000Z');
    DEFAULT_TEMPLATE_CATEGORIES.forEach((c, i) => this.templateCategories.set(c.id, { ...c, sortOrder: i, createdAt: seedAt }));
    DEFAULT_BLOG_CATEGORIES.forEach((name) => {
      const slug = name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      this.blogCategories.set(slug, { id: slug, name, slug, description: '', createdAt: seedAt });
    });

    // (no demo account: accounts are only ever created by sign-up or by an admin — never with a password in the code)
  }

  // --- Users ---
  async findUserByEmail(email: string): Promise<UserEntity | null> {
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === email.toLowerCase()) {
        return user;
      }
    }
    return null;
  }

  async findUserByMobile(mobile: string): Promise<UserEntity | null> {
    for (const user of this.users.values()) if (user.mobile && user.mobile === mobile) return user;
    return null;
  }

  /** local digits without the country code — only if exactly one account matches */
  async findUserByLocalMobile(digits: string): Promise<UserEntity | null> {
    const hits = Array.from(this.users.values()).filter((u) => u.mobile && u.mobile.endsWith(digits));
    return hits.length === 1 ? hits[0] : null;
  }

  async findUserByUsername(username: string): Promise<UserEntity | null> {
    const u = username.toLowerCase();
    for (const user of this.users.values()) if (user.username && user.username.toLowerCase() === u) return user;
    return null;
  }

  async findUserById(id: string): Promise<UserEntity | null> {
    return this.users.get(id) || null;
  }

  allUsers(): UserEntity[] {
    return Array.from(this.users.values());
  }

  allProjects(): StampProjectEntity[] {
    return Array.from(this.projects.values());
  }

  allSubscriptions(): SubscriptionEntity[] {
    return Array.from(this.subscriptions.values());
  }

  /** seed templates from code - overrides are applied by the catalog service */
  seedTemplates(): StampTemplateSeed[] {
    return Array.from(this.templates.values());
  }

  async updateUser(id: string, update: Partial<UserEntity>, touchUpdatedAt = true): Promise<UserEntity | null> {
    const user = this.users.get(id);
    if (!user) return null;
    const updated = { ...user, ...update, ...(touchUpdatedAt ? { updatedAt: new Date() } : {}) };
    this.users.set(id, updated);
    this.scheduleSave();
    return updated;
  }

  /** removes the account and everything that belongs to it */
  async deleteUserCascade(id: string): Promise<boolean> {
    if (!this.users.has(id)) return false;
    this.users.delete(id);
    this.subscriptions.delete(id);
    for (const [pid, p] of Array.from(this.projects)) if (p.userId === id) this.projects.delete(pid);
    for (const [fid, f] of Array.from(this.favourites)) if (f.userId === id) this.favourites.delete(fid);
    this.exports = this.exports.filter((e) => e.userId !== id);
    for (const [sid, sess] of Array.from(this.adminSessions)) if (sess.userId === id) this.adminSessions.delete(sid);
    this.scheduleSave();
    await this.persist("an account's content", () => content.deleteUserContent(id));
    return true;
  }

  async deleteProjectAsAdmin(id: string): Promise<boolean> {
    const ok = this.projects.delete(id);
    if (ok) this.scheduleSave();
    if (ok) await this.persist('a design', () => content.deleteDesign(id));
    return ok;
  }

  async createUser(data: { id?: string; email: string; passwordHash: string; name: string; company?: string; mobile?: string; username?: string }): Promise<UserEntity> {
    // accounts created by the login system pass their own id so both records match
    const id = data.id || 'user_' + Math.random().toString(36).substring(2, 11);
    const now = new Date();
    const newUser: UserEntity = {
      id,
      email: data.email,
      passwordHash: data.passwordHash,
      name: data.name,
      company: data.company,
      mobile: data.mobile,
      username: data.username,
      role: 'USER',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(id, newUser);

    // Automatically create 3-Month Free Trial Subscription (90 days)
    const trialEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const subscription: SubscriptionEntity = {
      id: 'sub_' + Math.random().toString(36).substring(2, 11),
      userId: id,
      plan: 'FREE_TRIAL',
      status: 'TRIALING',
      trialStartDate: now,
      trialEndDate: trialEnd,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd,
      cancelAtPeriodEnd: false,
      createdAt: now,
      updatedAt: now,
    };
    this.subscriptions.set(id, subscription);
    this.scheduleSave();

    return newUser;
  }

  // --- Subscriptions ---
  async getSubscriptionByUserId(userId: string): Promise<SubscriptionEntity | null> {
    return this.subscriptions.get(userId) || null;
  }

  async updateSubscription(userId: string, update: Partial<SubscriptionEntity>): Promise<SubscriptionEntity | null> {
    const sub = this.subscriptions.get(userId);
    if (!sub) return null;
    const updated = { ...sub, ...update, updatedAt: new Date() };
    this.subscriptions.set(userId, updated);
    this.scheduleSave();
    return updated;
  }

  // --- Stamp Templates ---
  /** set by the catalog service so the public API lists exactly what the admin published */
  catalogResolver: (() => StampTemplateSeed[]) | null = null;

  async getAllTemplates(category?: string, shape?: string, search?: string): Promise<StampTemplateSeed[]> {
    let list = this.catalogResolver ? this.catalogResolver() : Array.from(this.templates.values());
    if (category && category !== 'all') {
      list = list.filter((t) => t.category.toLowerCase() === category.toLowerCase());
    }
    if (shape && shape !== 'all') {
      list = list.filter((t) => t.shape.toLowerCase() === shape.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.tags.some(tag => tag.includes(q)));
    }
    return list;
  }

  async getTemplateById(id: string): Promise<StampTemplateSeed | null> {
    if (this.catalogResolver) return this.catalogResolver().find((t) => t.id === id) || null;
    return this.templates.get(id) || null;
  }

  // --- Stamp Projects ---
  async getProjectsByUserId(userId: string): Promise<StampProjectEntity[]> {
    return Array.from(this.projects.values())
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async getProjectById(id: string): Promise<StampProjectEntity | null> {
    return this.projects.get(id) || null;
  }

  async createProject(data: Omit<StampProjectEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<StampProjectEntity> {
    const id = 'proj_' + Math.random().toString(36).substring(2, 11);
    const now = new Date();
    const newProject: StampProjectEntity = {
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
    };
    this.projects.set(id, newProject);
    this.scheduleSave();
    await this.persist('a design', () => content.upsertDesign(newProject));
    return newProject;
  }

  async updateProject(id: string, update: Partial<StampProjectEntity>): Promise<StampProjectEntity | null> {
    const proj = this.projects.get(id);
    if (!proj) return null;
    const updated = { ...proj, ...update, updatedAt: new Date() };
    this.projects.set(id, updated);
    this.scheduleSave();
    await this.persist('a design', () => content.upsertDesign(updated));
    return updated;
  }

  async deleteProject(id: string, userId: string): Promise<boolean> {
    const proj = this.projects.get(id);
    if (!proj || proj.userId !== userId) return false;
    const ok = this.projects.delete(id);
    if (ok) this.scheduleSave();
    if (ok) await this.persist('a design', () => content.deleteDesign(id));
    return ok;
  }

  // --- Cliparts ---
  async getAllCliparts(category?: string): Promise<ClipartSeed[]> {
    let list = Array.from(this.cliparts.values());
    if (category && category !== 'all') {
      list = list.filter((c) => c.category === category);
    }
    return list;
  }
}

function deepMerge<T>(base: T, extra: any): T {
  if (!extra || typeof extra !== 'object') return base;
  const out: any = base;
  for (const k of Object.keys(extra)) {
    if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) && typeof extra[k] === 'object' && !Array.isArray(extra[k])) {
      out[k] = deepMerge(out[k], extra[k]);
    } else {
      out[k] = extra[k];
    }
  }
  return out;
}

export const db = new DatabaseService();

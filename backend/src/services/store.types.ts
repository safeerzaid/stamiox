/**
 * Records added for the admin dashboard. They live in the same data store as users,
 * subscriptions and stamp projects (data-store/db.json) and reference those records by id —
 * nothing here duplicates a user or a stamp.
 */

/** A user saving (starring) a stamp template. Replaces the browser-only favourites list. */
export interface FavouriteEntity {
  id: string;
  userId: string;
  templateId: string;
  createdAt: Date;
}

export type ActivityType =
  | 'user.registered'
  | 'user.login'
  | 'user.profile_updated'
  | 'stamp.created'
  | 'stamp.updated'
  | 'stamp.deleted'
  | 'stamp.saved'
  | 'stamp.unsaved'
  | 'template.used'
  | 'stamp.exported'
  | 'blog.published'
  | 'subscription.changed'
  | 'support.ticket'
  | 'admin.action';

export interface ActivityEntity {
  id: string;
  type: ActivityType;
  /** the user the event is about (or the admin who did it, for admin.action) */
  userId?: string;
  description: string;
  meta?: Record<string, any>;
  createdAt: Date;
}

export type NotificationType = 'user.registered' | 'support.ticket' | 'blog.published' | 'subscription.changed' | 'system';

export interface NotificationEntity {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** dashboard path to open, e.g. /admin/users/user_123 */
  link?: string;
  severity?: 'info' | 'success' | 'warning';
  /** admin user ids who have read it */
  readBy: string[];
  createdAt: Date;
}

export type BlogStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED';

export interface BlogEntity {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** sanitised HTML from the rich text editor */
  contentHtml: string;
  featuredImage?: string;
  ogImage?: string;
  categoryId?: string;
  tags: string[];
  authorName: string;
  authorId?: string;
  status: BlogStatus;
  /** when a SCHEDULED post goes live */
  publishAt?: Date;
  /** first time it went live */
  publishedAt?: Date;
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
  /** slug of a built-in article this post replaced (when converted for editing) */
  replacesBuiltin?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BlogCategoryEntity {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: Date;
}

/** Admin edits laid over a built-in (code) template. */
export interface TemplateOverride {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  isPremium?: boolean;
  /** false = unpublished (hidden from the public catalog) */
  published?: boolean;
  featured?: boolean;
  /** lower = earlier; templates without one keep the default order */
  sortOrder?: number;
  /** soft delete — can be restored */
  deleted?: boolean;
  updatedAt?: string;
}

/** A template added from the dashboard (from a saved user design or a Studio template file). */
export interface CustomTemplateEntity {
  id: string;
  title: string;
  description: string;
  category: string;
  shape: 'ROUND' | 'RECTANGULAR' | 'OVAL' | 'SQUARE';
  widthMm: number;
  heightMm: number;
  tags: string[];
  isPremium: boolean;
  exactLayout?: boolean;
  addedAt: string;
  previewImage?: string;
  sourceProjectId?: string;
  defaultData: { inkColor: string; fields: Record<string, string>; elements: any[] };
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateCategoryEntity {
  id: string;
  label: string;
  description?: string;
  sortOrder: number;
  createdAt: Date;
}

export interface TemplateUsage {
  /** opened in the Studio */
  opens: number;
  /** opened in the quick customizer */
  customizes: number;
  lastUsedAt?: string;
}

export type ExportPeriod = 'total' | 'day' | 'month';

/** One export of a design (SVG / PNG / PDF download, print, copy, A4 sheet). */
export interface ExportEntity {
  id: string;
  userId: string;
  format: string;
  title?: string;
  /** the saved design it came from (exports made after the dashboards were added) */
  designId?: string;
  /** one stamp or an A4 sheet of stamps */
  kind?: 'single' | 'a4';
  createdAt: Date;
}

export interface AdminSessionEntity {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  ip?: string;
  userAgent?: string;
}

export interface PlatformSettings {
  general: {
    platformName: string;
    tagline: string;
    logoUrl: string;
    faviconUrl: string;
    websiteUrl: string;
    description: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
  };
  seo: {
    defaultMetaTitle: string;
    defaultMetaDescription: string;
    socialImage: string;
  };
  notifications: {
    newUsers: boolean;
    supportTickets: boolean;
    blogPublished: boolean;
    subscriptionChanges: boolean;
    systemAlerts: boolean;
  };
  platform: {
    defaultBlogAuthor: string;
    /** exports (downloads, prints, copies) each account may make */
    exportLimit: number;
    /** how the export allowance renews */
    exportPeriod: ExportPeriod;
    /** AI design requests per account per day (accounts can have their own number) */
    aiDailyLimit: number;
  };
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  general: {
    platformName: 'StampDraw',
    tagline: 'Rubber Stamp Studio',
    logoUrl: '',
    faviconUrl: '',
    websiteUrl: '',
    description: 'Web-based rubber stamp designing software and vector studio.',
    contactEmail: '',
    contactPhone: '',
    address: '',
  },
  seo: {
    defaultMetaTitle: 'StampDraw | Design Your Own Rubber Stamp Online',
    defaultMetaDescription:
      'Design custom rubber stamps, company seals, notary public stamps, and medical seals with ease. Easier and faster than CorelDRAW with 3 months free trial, pre-built templates, and vector SVG/PDF export.',
    socialImage: '',
  },
  notifications: {
    newUsers: true,
    supportTickets: true,
    blogPublished: true,
    subscriptionChanges: true,
    systemAlerts: true,
  },
  platform: {
    defaultBlogAuthor: 'StampDraw Team',
    exportLimit: 3,
    exportPeriod: 'total',
    aiDailyLimit: 20,
  },
};

/** the categories the template catalog shipped with */
export const DEFAULT_TEMPLATE_CATEGORIES: { id: string; label: string }[] = [
  { id: 'company', label: 'Company & Brand' },
  { id: 'notary', label: 'Notary & Legal' },
  { id: 'medical', label: 'Medical & Doctor' },
  { id: 'office', label: 'Office & Banking' },
  { id: 'engineering', label: 'Engineer & Architect' },
  { id: 'monogram', label: 'Monogram & Wedding' },
  { id: 'date', label: 'Date & Received' },
  { id: 'address', label: 'Address & Shipping' },
];

/** the categories the built-in blog articles use */
export const DEFAULT_BLOG_CATEGORIES = ['Design', 'Laser & Engraving', 'Branding', 'Materials', 'Automation', 'Inspiration'];

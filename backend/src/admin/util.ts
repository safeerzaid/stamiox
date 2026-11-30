import { Response } from 'express';
import sanitizeHtml from 'sanitize-html';

const DAY = 24 * 60 * 60 * 1000;

export type RangeKey = 'today' | '7d' | '30d' | '90d' | 'year' | 'custom';

export interface DateRange {
  key: RangeKey;
  from: Date;
  to: Date;
  /** the same-length window just before, for growth comparisons */
  prevFrom: Date;
  prevTo: Date;
  /** chart bucket size */
  bucket: 'day' | 'month';
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** ?range=today|7d|30d|90d|year|custom&from=YYYY-MM-DD&to=YYYY-MM-DD */
export function parseRange(q: any): DateRange {
  const now = new Date();
  const key = (['today', '7d', '30d', '90d', 'year', 'custom'].includes(q.range) ? q.range : '30d') as RangeKey;
  let from: Date;
  let to = now;
  if (key === 'today') from = startOfDay(now);
  else if (key === '7d') from = startOfDay(new Date(now.getTime() - 6 * DAY));
  else if (key === '90d') from = startOfDay(new Date(now.getTime() - 89 * DAY));
  else if (key === 'year') from = new Date(now.getFullYear(), 0, 1);
  else if (key === 'custom') {
    const f = new Date(String(q.from || ''));
    const t = new Date(String(q.to || ''));
    from = isNaN(f.getTime()) ? startOfDay(new Date(now.getTime() - 29 * DAY)) : startOfDay(f);
    to = isNaN(t.getTime()) ? now : new Date(startOfDay(t).getTime() + DAY - 1);
    if (to < from) [from, to] = [startOfDay(to), new Date(from.getTime() + DAY - 1)];
  } else from = startOfDay(new Date(now.getTime() - 29 * DAY));
  const len = to.getTime() - from.getTime();
  const prevTo = new Date(from.getTime() - 1);
  const prevFrom = new Date(from.getTime() - len - 1);
  const days = len / DAY;
  return { key, from, to, prevFrom, prevTo, bucket: days > 120 ? 'month' : 'day' };
}

export const inRange = (d: Date | string | undefined, from: Date, to: Date) => {
  if (!d) return false;
  const t = new Date(d).getTime();
  return t >= from.getTime() && t <= to.getTime();
};

/** chart buckets spanning the range, keyed YYYY-MM-DD or YYYY-MM */
export function buckets(r: DateRange): { key: string; label: string; start: Date; end: Date }[] {
  const out: { key: string; label: string; start: Date; end: Date }[] = [];
  if (r.bucket === 'month') {
    let d = new Date(r.from.getFullYear(), r.from.getMonth(), 1);
    while (d <= r.to) {
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      out.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleString('en', { month: 'short' }),
        start: d,
        end: new Date(next.getTime() - 1),
      });
      d = next;
    }
  } else {
    let d = startOfDay(r.from);
    while (d <= r.to) {
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      out.push({
        key: localKey(d),
        label: d.toLocaleString('en', { month: 'short', day: 'numeric' }),
        start: d,
        end: new Date(next.getTime() - 1),
      });
      d = next;
    }
  }
  return out;
}

export const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const bucketKey = (d: Date, bucket: 'day' | 'month') =>
  bucket === 'month' ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : localKey(d);

/** growth % vs the previous window (null when there is nothing to compare with) */
export const growth = (cur: number, prev: number): number | null => (prev === 0 ? (cur === 0 ? 0 : null) : Math.round(((cur - prev) / prev) * 1000) / 10);

export function paginate<T>(list: T[], q: any, defaultSize = 20) {
  const pageSize = Math.min(100, Math.max(1, parseInt(String(q.pageSize || defaultSize), 10) || defaultSize));
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, Math.max(1, parseInt(String(q.page || 1), 10) || 1));
  return { items: list.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, pages };
}

export function sortBy<T>(list: T[], get: (x: T) => any, order: 'asc' | 'desc') {
  const dir = order === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va === vb) return 0;
    if (va === undefined || va === null) return 1;
    if (vb === undefined || vb === null) return -1;
    if (va instanceof Date || vb instanceof Date) return (new Date(va).getTime() - new Date(vb).getTime()) * dir;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb)) * dir;
  });
}

export const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const optStr = (v: unknown, max = 500) => (v === undefined ? undefined : str(v, max));
export const bool = (v: unknown) => v === true || v === 'true';
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

export const fail = (res: Response, status: number, message: string, field?: string) =>
  res.status(status).json({ success: false, message, ...(field ? { field } : {}) });

/** URLs allowed for images: our own uploads or http(s) */
export const safeUrl = (v: unknown): string => {
  const s = str(v, 1000);
  if (!s) return '';
  if (/^\/uploads\/[a-zA-Z0-9_.-]+$/.test(s)) return s;
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return '';
};

/** what the rich text editor may produce — everything else is stripped */
export function cleanHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre', 'blockquote',
      'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div', 'mark',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'data-align'],
      th: ['colspan', 'rowspan', 'colwidth', 'style'],
      td: ['colspan', 'rowspan', 'colwidth', 'style'],
      p: ['style'],
      h1: ['style'],
      h2: ['style'],
      h3: ['style'],
      h4: ['style'],
      div: ['class', 'data-callout'],
      span: ['class'],
    },
    allowedStyles: {
      '*': { 'text-align': [/^(left|right|center|justify)$/] },
    },
    allowedClasses: {
      div: ['callout', 'callout-tip', 'callout-info', 'callout-warning', 'takeaways'],
      span: ['callout-title'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: 'noopener noreferrer', ...(attribs.target ? { target: '_blank' } : {}) },
      }),
    },
  });
}

export const readTime = (html: string) => {
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 220))} min read`;
};

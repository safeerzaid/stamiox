import crypto from 'crypto';
import { db } from './db.service';
import { ActivityEntity, ActivityType, NotificationEntity, NotificationType } from './store.types';

/** keep the log bounded — the oldest events drop off */
const MAX_ACTIVITIES = 20000;
const MAX_NOTIFICATIONS = 2000;

export const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;

/** Record a platform event. Never throws — logging must not break the request that caused it. */
export function logActivity(type: ActivityType, description: string, userId?: string, meta?: Record<string, any>): ActivityEntity | null {
  try {
    const entry: ActivityEntity = { id: newId('act'), type, userId, description, meta, createdAt: new Date() };
    db.activities.push(entry);
    if (db.activities.length > MAX_ACTIVITIES) db.activities.splice(0, db.activities.length - MAX_ACTIVITIES);
    db.save();
    return entry;
  } catch (e) {
    console.error('Could not log activity:', e);
    return null;
  }
}

const PREF_FOR_TYPE: Record<NotificationType, keyof typeof db.settings.notifications> = {
  'user.registered': 'newUsers',
  'support.ticket': 'supportTickets',
  'blog.published': 'blogPublished',
  'subscription.changed': 'subscriptionChanges',
  system: 'systemAlerts',
};

/** Create an admin notification (respects the notification preferences in Settings). */
export function notifyAdmins(
  type: NotificationType,
  title: string,
  message: string,
  opts: { link?: string; severity?: NotificationEntity['severity'] } = {}
): NotificationEntity | null {
  try {
    if (db.settings.notifications[PREF_FOR_TYPE[type]] === false) return null;
    const n: NotificationEntity = {
      id: newId('ntf'),
      type,
      title,
      message,
      link: opts.link,
      severity: opts.severity || 'info',
      readBy: [],
      createdAt: new Date(),
    };
    db.notifications.push(n);
    if (db.notifications.length > MAX_NOTIFICATIONS) db.notifications.splice(0, db.notifications.length - MAX_NOTIFICATIONS);
    db.save();
    return n;
  } catch (e) {
    console.error('Could not create notification:', e);
    return null;
  }
}

/**
 * Update the user's "last active" time. Throttled so a busy session doesn't rewrite the store
 * on every request.
 */
const ACTIVE_THROTTLE_MS = 5 * 60 * 1000;
export function touchUserActivity(userId: string) {
  db.findUserById(userId).then((u) => {
    if (!u) return;
    const last = u.lastActiveAt ? new Date(u.lastActiveAt).getTime() : 0;
    if (Date.now() - last > ACTIVE_THROTTLE_MS) db.updateUser(userId, { lastActiveAt: new Date() }, false);
  });
}

/** skip a repeat of the same event about the same thing within a short window (e.g. autosaves) */
export function recentlyLogged(type: ActivityType, key: string, value: string, withinMs: number): boolean {
  const cutoff = Date.now() - withinMs;
  for (let i = db.activities.length - 1; i >= 0; i--) {
    const a = db.activities[i];
    if (new Date(a.createdAt).getTime() < cutoff) return false;
    if (a.type === type && a.meta?.[key] === value) return true;
  }
  return false;
}

/**
 * Admin roles and what each may do. Checked on the server for every admin API call —
 * the dashboard only uses this list to hide buttons the admin can't use anyway.
 */
export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const PERMISSIONS = [
  'dashboard.view',
  'users.view', // the user list and basic details
  'users.status', // enable / disable an account
  'users.sessions', // sign an account out everywhere
  'users.details', // a user's designs, templates, exports, AI use, storage and logins (audited)
  'users.security', // send a reset link, force a password change
  'users.manage',
  'users.delete',
  'logins.view',
  'audit.view',
  'viewas', // read-only "view as user"
  'limits.manage',
  'system.view',
  'stamps.view',
  'stamps.manage',
  'templates.manage',
  'blogs.manage',
  'activity.view',
  'notifications.view',
  'settings.manage',
  'admins.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  // admin: the user list with basic details, enable / disable and signing an account out — nothing more
  ADMIN: ['users.view', 'users.status', 'users.sessions'],
  // editor: content only (no access to anyone's designs or account details)
  EDITOR: ['dashboard.view', 'blogs.manage', 'templates.manage', 'notifications.view'],
};

export const ROLE_LABELS: Record<AdminRole, { label: string; description: string }> = {
  SUPER_ADMIN: { label: 'Super Admin', description: 'Full access, including managing other admins.' },
  ADMIN: { label: 'Admin', description: 'Manages users, stamps, templates, blogs and settings.' },
  EDITOR: { label: 'Editor', description: 'Writes blogs and curates the template catalog.' },
};

export const isAdminRole = (role: string | undefined): role is AdminRole => !!role && (ADMIN_ROLES as readonly string[]).includes(role);

export const can = (role: string | undefined, perm: Permission) => isAdminRole(role) && ROLE_PERMISSIONS[role].includes(perm);

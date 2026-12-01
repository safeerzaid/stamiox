import { Router } from 'express';
import { requireAdmin, requirePermission } from '../middleware/admin.middleware';
import * as sa from '../admin/superadmin.controller';
import * as limits from '../admin/limits.controller';
import { adminMe, updateAdminProfile, changeAdminPassword } from '../admin/auth.controller';
import { getAnalytics } from '../admin/analytics.controller';
import { listUsers, getUser, updateUser, deleteUser, updateUserExports, setUserStatus, revokeUserSessions } from '../admin/users.controller';
import { stampStats, listStamps, getStamp, updateStamp, deleteStamp, savedStats, listSaved } from '../admin/stamps.controller';
import {
  listTemplates,
  getTemplate,
  updateTemplate,
  deleteTemplate,
  createTemplate,
  listTemplateCategories,
  createTemplateCategory,
  updateTemplateCategory,
  deleteTemplateCategory,
  listTemplateTags,
  renameTemplateTag,
} from '../admin/templates.controller';
import {
  listBlogs,
  getBlog,
  createBlog,
  updateBlog,
  deleteBlog,
  setBuiltinVisibility,
  listBlogCategories,
  createBlogCategory,
  updateBlogCategory,
  deleteBlogCategory,
} from '../admin/blogs.controller';
import {
  listActivities,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getSettings,
  updateSettings,
  listAdmins,
  createAdmin,
  updateAdmin,
  uploadImage,
  globalSearch,
  listSupportTickets,
} from '../admin/platform.controller';

/**
 * Every admin route requires the normal login session of an admin account and the matching
 * permission (sign-in / sign-out: the normal /api/auth endpoints).
 */
const router = Router();

router.use(requireAdmin);

router.get('/auth/me', adminMe);
router.put('/profile', updateAdminProfile);
router.post('/profile/password', changeAdminPassword);

router.get('/analytics', requirePermission('dashboard.view'), getAnalytics);
router.get('/search', requirePermission('dashboard.view'), globalSearch);

router.get('/users', requirePermission('users.view'), listUsers);
router.get('/users/:id', requirePermission('users.view'), getUser);
router.patch('/users/:id', requirePermission('users.manage'), updateUser);
router.delete('/users/:id', requirePermission('users.delete'), deleteUser);
router.patch('/users/:id/exports', requirePermission('users.manage'), updateUserExports);
router.patch('/users/:id/status', requirePermission('users.status'), setUserStatus);
router.post('/users/:id/revoke-sessions', requirePermission('users.sessions'), revokeUserSessions);
// super admin: one account's data (each look is audited) and security actions
router.get('/users/:id/designs', requirePermission('users.details'), sa.userDesigns);
router.get('/users/:id/templates', requirePermission('users.details'), sa.userTemplates);
router.get('/users/:id/exports', requirePermission('users.details'), sa.userExports);
router.get('/users/:id/favourites', requirePermission('users.details'), sa.userFavourites);
router.get('/users/:id/ai-usage', requirePermission('users.details'), sa.userAiUsage);
router.get('/users/:id/storage', requirePermission('users.details'), sa.userStorage);
router.get('/users/:id/logins', requirePermission('users.details'), sa.userLogins);
router.get('/users/:id/sessions', requirePermission('users.details'), sa.userSessions);
router.post('/users/:id/send-reset-link', requirePermission('users.security'), sa.sendResetLink);
router.post('/users/:id/force-password-change', requirePermission('users.security'), sa.forcePasswordChange);
router.get('/logins', requirePermission('logins.view'), sa.listLoginActivity);
router.get('/audit', requirePermission('audit.view'), sa.listAuditLog);
// "view as user" — read-only: only GET routes exist for the user's data
router.post('/view-as', requirePermission('viewas'), sa.startViewAs);
router.get('/view-as/:grantId', requirePermission('viewas'), sa.getViewAs);
router.get('/view-as/:grantId/designs', requirePermission('viewas'), sa.viewAsList('designs'));
router.get('/view-as/:grantId/templates', requirePermission('viewas'), sa.viewAsList('templates'));
router.get('/view-as/:grantId/exports', requirePermission('viewas'), sa.viewAsList('exports'));
router.get('/view-as/:grantId/favourites', requirePermission('viewas'), sa.viewAsList('favourites'));
router.delete('/view-as/:grantId', requirePermission('viewas'), sa.endViewAs);
// usage limits and system status
router.get('/limits', requirePermission('limits.manage'), limits.getLimits);
router.put('/limits', requirePermission('limits.manage'), limits.updateLimits);
router.patch('/users/:id/ai-limit', requirePermission('limits.manage'), limits.setUserAiLimit);
router.get('/system/status', requirePermission('system.view'), limits.systemStatus);

router.get('/stamps/stats', requirePermission('stamps.view'), stampStats);
router.get('/stamps', requirePermission('stamps.view'), listStamps);
router.get('/stamps/:id', requirePermission('stamps.view'), getStamp);
router.patch('/stamps/:id', requirePermission('stamps.manage'), updateStamp);
router.delete('/stamps/:id', requirePermission('stamps.manage'), deleteStamp);

router.get('/saved/stats', requirePermission('stamps.view'), savedStats);
router.get('/saved', requirePermission('stamps.view'), listSaved);

router.get('/template-categories', requirePermission('templates.manage'), listTemplateCategories);
router.post('/template-categories', requirePermission('templates.manage'), createTemplateCategory);
router.patch('/template-categories/:id', requirePermission('templates.manage'), updateTemplateCategory);
router.delete('/template-categories/:id', requirePermission('templates.manage'), deleteTemplateCategory);
router.get('/template-tags', requirePermission('templates.manage'), listTemplateTags);
router.post('/template-tags/rename', requirePermission('templates.manage'), renameTemplateTag);
router.get('/templates', requirePermission('templates.manage'), listTemplates);
router.post('/templates', requirePermission('templates.manage'), createTemplate);
router.get('/templates/:id', requirePermission('templates.manage'), getTemplate);
router.patch('/templates/:id', requirePermission('templates.manage'), updateTemplate);
router.delete('/templates/:id', requirePermission('templates.manage'), deleteTemplate);

router.get('/blog-categories', requirePermission('blogs.manage'), listBlogCategories);
router.post('/blog-categories', requirePermission('blogs.manage'), createBlogCategory);
router.patch('/blog-categories/:id', requirePermission('blogs.manage'), updateBlogCategory);
router.delete('/blog-categories/:id', requirePermission('blogs.manage'), deleteBlogCategory);
router.post('/blogs/builtin/:slug/visibility', requirePermission('blogs.manage'), setBuiltinVisibility);
router.get('/blogs', requirePermission('blogs.manage'), listBlogs);
router.post('/blogs', requirePermission('blogs.manage'), createBlog);
router.get('/blogs/:id', requirePermission('blogs.manage'), getBlog);
router.put('/blogs/:id', requirePermission('blogs.manage'), updateBlog);
router.delete('/blogs/:id', requirePermission('blogs.manage'), deleteBlog);

router.get('/activities', requirePermission('activity.view'), listActivities);
router.get('/support-tickets', requirePermission('activity.view'), listSupportTickets);

router.get('/notifications', requirePermission('notifications.view'), listNotifications);
router.post('/notifications/read-all', requirePermission('notifications.view'), markAllNotificationsRead);
router.post('/notifications/:id/read', requirePermission('notifications.view'), markNotificationRead);


router.get('/settings', requirePermission('settings.manage'), getSettings);
router.put('/settings', requirePermission('settings.manage'), updateSettings);

router.get('/admins', requirePermission('admins.manage'), listAdmins);
router.post('/admins', requirePermission('admins.manage'), createAdmin);
router.patch('/admins/:id', requirePermission('admins.manage'), updateAdmin);

// any signed-in admin may upload images for the content they manage
router.post('/uploads', uploadImage);

export default router;

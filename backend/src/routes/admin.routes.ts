import { Router } from 'express';
import { requireAdmin, requirePermission } from '../middleware/admin.middleware';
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

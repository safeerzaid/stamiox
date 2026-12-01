import { Router } from 'express';
import * as me from '../controllers/me.controller';
import { getMe } from '../controllers/auth.controller';
import { getExportQuota, consumeExport, refundExport } from '../controllers/export-quota.controller';
import { getTemplates, getTemplateById } from '../controllers/template.controller';
import {
  getUserProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  duplicateProject,
} from '../controllers/project.controller';
import { getCliparts } from '../controllers/clipart.controller';
import { exportStampPdf, sanitizeAndValidateSvg } from '../controllers/export.controller';
import { submitSupportTicket, getSupportTickets } from '../controllers/support.controller';
import { authenticateToken, optionalAuth, requireSignedIn } from '../middleware/auth.middleware';
import aiRoutes from './ai.routes';
import adminRoutes from './admin.routes';
import { requireAdmin, requirePermission } from '../middleware/admin.middleware';
import { getFavourites, saveFavourite, removeFavourite, syncFavourites, recordTemplateUse, getCatalog } from '../controllers/engagement.controller';
import { publicListBlogs, publicGetBlog, publicRecordView } from '../admin/blogs.controller';
import { publicSettings } from '../admin/platform.controller';

const router = Router();

// --- Account ---
// Sign-up, login, logout, email verification and password reset: Better Auth at /api/auth/*
// (mounted in app.ts). The old JWT register / login / demo-login endpoints were removed.
router.get('/account/me', requireSignedIn, getMe);

// --- My account (own data only; owner = the session user; lists paged) ---
router.get('/me/summary', authenticateToken, me.getMySummary);
router.get('/me/designs', authenticateToken, me.listMyDesigns);
router.get('/me/templates', authenticateToken, me.listMyTemplates);
router.patch('/me/designs/:id', authenticateToken, me.renameMyDesign);
router.post('/me/designs/:id/duplicate', authenticateToken, me.duplicateMyDesign);
router.post('/me/designs/:id/template', authenticateToken, me.templateFromMyDesign);
router.delete('/me/designs/:id', authenticateToken, me.deleteMyDesign);
router.post('/me/templates/import', authenticateToken, me.importMyTemplates);
router.get('/me/exports', authenticateToken, me.listMyExports);
router.get('/me/favourites', authenticateToken, me.listMyFavourites);
router.get('/me/profile', authenticateToken, me.getMyProfile);
router.patch('/me/profile', authenticateToken, me.updateMyProfile);
router.get('/me/sessions', authenticateToken, me.listMySessions);
router.delete('/me/sessions/:id', authenticateToken, me.revokeMySession);
router.post('/me/sessions/revoke-others', authenticateToken, me.revokeMyOtherSessions);
router.get('/me/logins', authenticateToken, me.listMyLogins);

// --- Export allowance (StampDraw is free; only exports are limited) ---
// The old paid-plan routes (plans / upgrade / cancel) were removed with pricing.
router.get('/exports/quota', authenticateToken, getExportQuota);
router.post('/exports/consume', authenticateToken, consumeExport);
router.delete('/exports/:id', authenticateToken, refundExport);

// --- Templates Routes ---
router.get('/templates', getTemplates);
router.get('/templates/catalog', getCatalog);
router.get('/templates/:id', getTemplateById);
router.post('/templates/:id/use', optionalAuth, recordTemplateUse);

// --- Saved (favourite) templates on the user's account ---
router.get('/favourites', authenticateToken, getFavourites);
router.post('/favourites/sync', authenticateToken, syncFavourites);
router.post('/favourites/:templateId', authenticateToken, saveFavourite);
router.delete('/favourites/:templateId', authenticateToken, removeFavourite);

// --- Blog (posts managed in the admin dashboard) ---
router.get('/blogs', publicListBlogs);
router.get('/blogs/:slug', publicGetBlog);
router.post('/blogs/:slug/view', publicRecordView);

// --- Public site settings (non-sensitive) ---
router.get('/settings/public', publicSettings);

// --- Project Routes (Cloud Stamp Designs) ---
router.get('/projects', authenticateToken, getUserProjects);
router.get('/projects/:id', optionalAuth, getProjectById);
router.post('/projects', authenticateToken, createProject);
router.put('/projects/:id', authenticateToken, updateProject);
router.delete('/projects/:id', authenticateToken, deleteProject);
// --- Clipart Library ---
router.get('/cliparts', getCliparts);

// --- Export & Laser Utilities ---
router.post('/export/pdf', authenticateToken, exportStampPdf);
router.post('/export/validate', authenticateToken, sanitizeAndValidateSvg);

// --- Support, Requirements & Suggestions ---
router.post('/support', submitSupportTicket);
// tickets contain visitors' emails — admins only (the site itself never reads this list)
router.get('/support', requireAdmin, requirePermission('activity.view'), getSupportTickets);

// --- AI Stamp Generator & Copilot ---
router.use('/ai', aiRoutes);

// --- Admin dashboard API (admin sessions only) ---
router.use('/admin', adminRoutes);

export default router;

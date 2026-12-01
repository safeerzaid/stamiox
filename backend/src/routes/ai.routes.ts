import { Router } from 'express';
import { generateStampController, refineStampController } from '../controllers/ai.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

// AI design help: signed-in accounts with a confirmed email only (it costs money per request)
router.use(authenticateToken);

// POST /api/v1/ai/generate-stamp
router.post('/generate-stamp', generateStampController);

// POST /api/v1/ai/refine-stamp
router.post('/refine-stamp', refineStampController);

export default router;

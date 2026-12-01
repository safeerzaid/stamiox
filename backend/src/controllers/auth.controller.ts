import { Response } from 'express';
import { db } from '../services/db.service';
import { AuthRequest, getSessionUser } from '../middleware/auth.middleware';
import { isUndeliverable } from '../auth/email';

/**
 * Sign-up, login, logout, verification and password reset are handled by Better Auth
 * (/api/auth/*, see src/auth/auth.ts). The old JWT endpoints (register, login, demo-login)
 * were removed; this file only serves the signed-in user's profile.
 */

// kept for the admin dashboard and older imports
export { normalizeMobile } from '../auth/schemas';

const publicUser = (user: any) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  username: user.username,
  mobile: user.mobile,
  company: user.company,
  role: user.role,
  mustChangePassword: !!user.mustChangePassword,
});

/**
 * GET /api/account/me — the signed-in user's profile + subscription.
 * Works for unverified users too (the add-email / verify pages need it), and says whether the
 * email is confirmed and whether the account has a real email at all.
 */
export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Please log in.' });
    const session = await getSessionUser(req);
    const user = await db.findUserById(req.user.id);
    if (!user || !session) return res.status(404).json({ success: false, message: 'User not found' });

    const subscription = await db.getSubscriptionByUserId(user.id);
    const now = new Date();
    const trialDaysLeft = subscription
      ? Math.max(0, Math.ceil((new Date(subscription.trialEndDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

    const hasEmail = !!session.email && !isUndeliverable(session.email);
    return res.json({
      success: true,
      user: { ...publicUser(user), email: hasEmail ? session.email : '', emailVerified: session.emailVerified, hasEmail },
      subscription: {
        ...subscription,
        trialDaysLeft,
        isTrialActive: trialDaysLeft > 0 || subscription?.status === 'ACTIVE',
      },
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to fetch user profile' });
  }
};

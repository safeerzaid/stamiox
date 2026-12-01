/**
 * Daily housekeeping: login activity older than 90 days is deleted (privacy policy), and
 * finished / expired "view as user" grants older than 30 days are removed.
 * Runs once shortly after start, then every 24 hours.
 */
import { authPrisma } from '../auth/auth-prisma';
import { purgeOldLoginEvents } from '../auth/login-events';

export const maintenanceStatus: { lastRunAt: Date | null; lastResult: string } = { lastRunAt: null, lastResult: 'not run yet' };

export async function runMaintenance(now = new Date()): Promise<{ loginEvents: number; viewAsGrants: number }> {
  const loginEvents = await purgeOldLoginEvents(now);
  const old = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const viewAsGrants = (await authPrisma.viewAsGrant.deleteMany({ where: { expiresAt: { lt: old } } })).count;
  maintenanceStatus.lastRunAt = now;
  maintenanceStatus.lastResult = `removed ${loginEvents} old login records, ${viewAsGrants} old view-as grants`;
  return { loginEvents, viewAsGrants };
}

export function startMaintenance(): void {
  const run = () =>
    runMaintenance().catch((e) => {
      maintenanceStatus.lastResult = `failed: ${e instanceof Error ? e.message : e}`;
      console.warn('[maintenance]', maintenanceStatus.lastResult);
    });
  setTimeout(run, 30_000).unref?.();
  setInterval(run, 24 * 60 * 60 * 1000).unref?.();
}

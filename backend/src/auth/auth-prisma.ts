import { PrismaClient } from '../generated/auth-prisma';

/** The one database client for the auth and app tables (same PostgreSQL database). */
export const authPrisma = new PrismaClient();

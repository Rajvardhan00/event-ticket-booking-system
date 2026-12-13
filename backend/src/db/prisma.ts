import { PrismaClient } from '@prisma/client';

/**
 * Creates a PrismaClient instance configured from the current environment's DATABASE_URL.
 */
export function createPrismaClient(): PrismaClient {
  return new PrismaClient();
}

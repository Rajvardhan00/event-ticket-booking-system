import { PrismaClient } from '@prisma/client';

/**
 * Verifies database reachability via a lightweight query.
 */
export class HealthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ping(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}

import { PrismaClient } from '@prisma/client';

/**
 * Clears all domain tables in foreign-key-safe order for isolated tests.
 */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

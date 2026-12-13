import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors';

function isTransientSqliteConflict(err: unknown): boolean {
  if (err instanceof AppError) {
    return false;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('sqlite_busy') ||
      msg.includes('database is locked') ||
      msg.includes('write conflict') ||
      msg.includes('deadlock')
    );
  }
  return false;
}

/**
 * Retries a Prisma SQLite transaction on transient lock or write-conflict errors without masking domain errors.
 */
export async function withSqliteRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 8
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err) {
      attempt += 1;
      if (attempt >= maxAttempts || !isTransientSqliteConflict(err)) {
        throw err;
      }
      const delayMs = 10 + Math.floor(Math.random() * 25) * attempt;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

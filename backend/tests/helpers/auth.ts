import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import { signAuthToken } from '../../src/utils/jwt';

export interface SeededUserWithToken {
  id: string;
  name: string;
  email: string;
  role: Role;
  token: string;
}

/**
 * Creates a user directly in the test database and returns a valid JWT for Supertest requests.
 */
export async function createUserWithToken(
  prisma: PrismaClient,
  overrides: Partial<{ name: string; email: string; role: Role; password: string }> = {}
): Promise<SeededUserWithToken> {
  const role = overrides.role ?? 'USER';
  const email = overrides.email ?? `${role.toLowerCase()}-${Math.random().toString(36).slice(2)}@example.com`;
  const name = overrides.name ?? `Test ${role}`;
  const passwordHash = await bcrypt.hash(overrides.password ?? 'password123', 4);

  const user = await prisma.user.create({
    data: {
      name,
      email: email.trim().toLowerCase(),
      passwordHash,
      role
    }
  });

  const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    token
  };
}

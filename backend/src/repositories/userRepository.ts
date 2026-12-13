import { PrismaClient, Role, User } from '@prisma/client';

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/**
 * Persistence access for User records.
 */
export class UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  create(data: CreateUserRecord): Promise<User> {
    return this.prisma.user.create({ data });
  }
}

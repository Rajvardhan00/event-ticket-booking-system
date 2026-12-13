import { User } from '@prisma/client';
import bcrypt from 'bcrypt';
import { UserRepository } from '../repositories/userRepository';
import { PublicUser } from '../types/express';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { signAuthToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/authSchemas';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

/**
 * Business logic for registration, login, and user identity resolution.
 */
export class AuthService {
  private readonly saltRounds = process.env.NODE_ENV === 'test' ? 4 : 10;

  constructor(private readonly userRepository: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, this.saltRounds);
    const created = await this.userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER'
    });

    const user = toPublicUser(created);
    const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });
    return { token, user };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (!existing) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const matches = await bcrypt.compare(input.password, existing.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = toPublicUser(existing);
    const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });
    return { token, user };
  }

  async getPublicUserById(userId: string): Promise<PublicUser | null> {
    const user = await this.userRepository.findById(userId);
    return user ? toPublicUser(user) : null;
  }
}

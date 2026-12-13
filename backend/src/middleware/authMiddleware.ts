import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { verifyAuthToken } from '../utils/jwt';

/**
 * Verifies the Bearer JWT token and loads the authenticated user onto req.user.
 */
export function createAuthenticate(authService: AuthService) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or invalid Authorization header');
      }

      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Missing authentication token');
      }

      let payload;
      try {
        payload = verifyAuthToken(token);
      } catch {
        throw new UnauthorizedError('Invalid or expired authentication token');
      }

      const user = await authService.getPublicUserById(payload.sub);
      if (!user) {
        throw new UnauthorizedError('Authenticated user no longer exists');
      }

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Restricts access to users with the ADMIN role.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError());
    return;
  }
  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('Admin access required'));
    return;
  }
  next();
}

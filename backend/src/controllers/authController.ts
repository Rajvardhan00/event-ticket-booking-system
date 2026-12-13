import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';
import { UnauthorizedError } from '../utils/errors';
import { loginSchema, registerSchema } from '../validators/authSchemas';

/**
 * HTTP controller for user registration, login, and current user lookup.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await this.authService.register(input);
    res.status(201).json(result);
  });

  login = asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const result = await this.authService.login(input);
    res.status(200).json(result);
  });

  me = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    res.status(200).json({ user: req.user });
  };
}

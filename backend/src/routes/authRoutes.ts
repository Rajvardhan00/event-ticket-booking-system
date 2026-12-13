import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/authController';

export function createAuthRouter(
  authController: AuthController,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.post('/register', authController.register);
  router.post('/login', authController.login);
  router.get('/me', authenticate, authController.me);
  return router;
}

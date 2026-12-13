import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { Express } from 'express';
import { AuthController } from './controllers/authController';
import { HealthController } from './controllers/healthController';
import { createAuthenticate } from './middleware/authMiddleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { HealthRepository } from './repositories/healthRepository';
import { UserRepository } from './repositories/userRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createHealthRouter } from './routes/healthRoutes';
import { AuthService } from './services/authService';
import { HealthService } from './services/healthService';
import { Clock, systemClock } from './utils/clock';

export interface AppDependencies {
  prisma: PrismaClient;
  clock?: Clock;
  corsOrigin?: string;
}

/**
 * Constructs and wires the Express application with injected dependencies.
 */
export function createApp({
  prisma,
  clock: _clock = systemClock,
  corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173'
}: AppDependencies): Express {
  const app = express();

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  const healthRepository = new HealthRepository(prisma);
  const healthService = new HealthService(healthRepository);
  const healthController = new HealthController(healthService);

  const userRepository = new UserRepository(prisma);
  const authService = new AuthService(userRepository);
  const authController = new AuthController(authService);
  const authenticate = createAuthenticate(authService);

  app.use('/api/health', createHealthRouter(healthController));
  app.use('/api/auth', createAuthRouter(authController, authenticate));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { Express } from 'express';
import { AuthController } from './controllers/authController';
import { EventController } from './controllers/eventController';
import { HealthController } from './controllers/healthController';
import { createAuthenticate, requireAdmin } from './middleware/authMiddleware';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { EventRepository } from './repositories/eventRepository';
import { HealthRepository } from './repositories/healthRepository';
import { UserRepository } from './repositories/userRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { createHealthRouter } from './routes/healthRoutes';
import { AuthService } from './services/authService';
import { EventService } from './services/eventService';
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
  clock = systemClock,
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

  const eventRepository = new EventRepository(prisma);
  const eventService = new EventService(eventRepository, clock);
  const eventController = new EventController(eventService);

  app.use('/api/health', createHealthRouter(healthController));
  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use('/api/events', createEventRouter(eventController, authenticate, requireAdmin));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

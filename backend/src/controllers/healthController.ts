import { NextFunction, Request, Response } from 'express';
import { HealthService } from '../services/healthService';

/**
 * HTTP controller for health check endpoints.
 */
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  getHealth = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.healthService.check();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

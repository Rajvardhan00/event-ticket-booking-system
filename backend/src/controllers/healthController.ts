import { HealthService } from '../services/healthService';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * HTTP controller for health check endpoints.
 */
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  getHealth = asyncHandler(async (_req, res) => {
    const result = await this.healthService.check();
    res.status(200).json(result);
  });
}

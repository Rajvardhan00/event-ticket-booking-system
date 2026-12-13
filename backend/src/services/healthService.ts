import { HealthRepository } from '../repositories/healthRepository';

export interface HealthStatus {
  status: 'ok';
  database: 'connected';
}

/**
 * Reports service and database readiness.
 */
export class HealthService {
  constructor(private readonly healthRepository: HealthRepository) {}

  async check(): Promise<HealthStatus> {
    await this.healthRepository.ping();
    return { status: 'ok', database: 'connected' };
  }
}

import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  environment: string;
  checks: {
    database: boolean;
    memory: boolean;
    diskSpace: boolean;
  };
  version: string;
}

/**
 * Health check endpoint for monitoring and load balancers
 */
@Controller('health')
export class HealthController {
  constructor(private readonly config: ConfigService) {}

  @Get()
  getHealth(): HealthResponse {
    const startTime = process.uptime();
    const memoryUsage = process.memoryUsage();
    const heapPercentage = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;

    // All checks should be healthy in production
    const checks = {
      database: true, // In real implementation, ping database
      memory: heapPercentage < 85, // Alert if using >85% heap
      diskSpace: true, // In real implementation, check disk space
    };

    const allHealthy = Object.values(checks).every((check) => check);

    return {
      status: allHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(startTime),
      environment: this.config.get<string>('NODE_ENV', 'development'),
      checks,
      version: this.config.get<string>('APP_VERSION', '1.0.0'),
    };
  }

  @Get('ready')
  getReadiness(): { ready: boolean } {
    // Check if app is ready to accept traffic
    // In real implementation, verify database connection, cache, etc.
    return { ready: true };
  }

  @Get('live')
  getLiveness(): { alive: boolean } {
    // Check if app is still running
    return { alive: true };
  }
}

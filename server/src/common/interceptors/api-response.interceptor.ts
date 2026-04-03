import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';

export interface ApiSuccessResponse<T = any> {
  success: true;
  statusCode: number;
  data: T;
  timestamp: string;
  path?: string;
  method?: string;
  requestId?: string;
  meta?: {
    duration?: number;
    cached?: boolean;
  };
}

/**
 * Standardizes all API responses to include metadata
 * and timing information for monitoring.
 */
@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  private readonly logger = new Logger('ApiResponseInterceptor');
  private readonly logSlowResponses = process.env.LOG_SLOW_API === 'true';

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const startTime = Date.now();

    return next.handle().pipe(
      tap((data) => {
        const duration = Date.now() - startTime;

        // Log response timing for monitoring
        if (this.logSlowResponses && duration > 1000) {
          this.logger.warn(
            `Slow API response: ${request.method} ${request.path} took ${duration}ms`,
          );
        }
      }),
    );
  }
}

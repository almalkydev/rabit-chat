import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

export interface ApiErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error: string;
  requestId?: string;
}

/**
 * Global HTTP exception filter for standardized error responses.
 * Logs all errors and returns consistent error format to clients.
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter');

  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();

    const exceptionResponse = exception.getResponse();
    const message =
      exceptionResponse instanceof Object
        ? (exceptionResponse as any).message
        : exceptionResponse;

    const errorResponse: ApiErrorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message: message || 'Internal Server Error',
      error: HttpStatus[status] || 'Unknown Error',
      requestId: (request as any).id || undefined,
    };

    // Log errors (warn for 4xx, error for 5xx)
    const logLevel = status >= 500 ? 'error' : 'warn';
    this.logger[logLevel](
      `[${request.method}] ${request.url} - ${status}: ${JSON.stringify(message)}`,
      exception.stack,
    );

    response.status(status).json(errorResponse);
  }
}

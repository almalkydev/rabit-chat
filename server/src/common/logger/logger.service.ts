import { Injectable, Logger, LogLevel } from '@nestjs/common';

export interface LogContext {
  userId?: string;
  requestId?: string;
  operation?: string;
  duration?: number;
  [key: string]: any;
}

/**
 * Structured logging service for enterprise-grade application monitoring.
 * Provides consistent log format with context tracking across the application.
 */
@Injectable()
export class LoggerService {
  private logger = new Logger('App');
  private logContext: LogContext = {};

  setContext(context: Partial<LogContext>): void {
    this.logContext = { ...this.logContext, ...context };
  }

  clearContext(): void {
    this.logContext = {};
  }

  private formatMessage(message: string, context?: LogContext): string {
    const merged = { ...this.logContext, ...context };
    const contextStr = Object.keys(merged).length
      ? ` | ${JSON.stringify(merged)}`
      : '';
    return `${message}${contextStr}`;
  }

  /**
   * Log an informational message
   */
  info(message: string, context?: LogContext): void {
    this.logger.log(this.formatMessage(message, context));
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: LogContext): void {
    this.logger.warn(this.formatMessage(message, context));
  }

  /**
   * Log an error message with optional error object
   */
  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorContext = {
      ...context,
      error: error instanceof Error ? error.message : String(error),
    };
    this.logger.error(this.formatMessage(message, errorContext));
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: LogContext): void {
    this.logger.debug(this.formatMessage(message, context));
  }

  /**
   * Log an operation with timing
   */
  logOperation(
    operation: string,
    success: boolean,
    durationMs: number,
    context?: LogContext,
  ): void {
    const merged = { ...context, operation, success, durationMs };
    const level = success ? 'info' : 'warn';
    this[level](
      `Operation ${operation}: ${success ? 'succeeded' : 'failed'} in ${durationMs}ms | ${JSON.stringify(merged)}`,
    );
  }

  /**
   * Log API request details
   */
  logRequest(
    method: string,
    path: string,
    userId?: string,
    context?: LogContext,
  ): void {
    this.info(`API Request: ${method} ${path}`, {
      ...context,
      userId,
      operation: `${method} ${path}`,
    });
  }

  /**
   * Log API response details
   */
  logResponse(
    method: string,
    path: string,
    statusCode: number,
    durationMs: number,
    context?: LogContext,
  ): void {
    const isError = statusCode >= 400;
    const level = isError ? 'warn' : 'info';
    this[level](
      `API Response: ${method} ${path} - ${statusCode} (${durationMs}ms)`,
      { ...context, statusCode, durationMs },
    );
  }
}

import { Module } from '@nestjs/common';

/**
 * Environment configuration validation and defaults
 * Ensures all required environment variables are set
 */
export class EnvironmentConfig {
  // Server configuration
  static readonly NODE_ENV = process.env.NODE_ENV || 'development';
  static readonly PORT = parseInt(process.env.PORT || '3001');
  static readonly APP_VERSION = process.env.APP_VERSION || '1.0.0';

  // Database
  static readonly DATABASE_PATH = process.env.DATABASE_PATH || './data/chat.db';
  static readonly DATABASE_SYNC = process.env.NODE_ENV !== 'production';

  // Security
  static readonly JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';
  static readonly JWT_EXPIRATION = process.env.JWT_EXPIRATION || '7d';
  static readonly BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '10');

  // CORS
  static readonly CORS_ORIGIN =
    process.env.CORS_ORIGIN || 'http://79.76.124.229,https://79.76.124.229,http://localhost:3000';

  // Upload
  static readonly UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
  static readonly MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || String(10 * 1024 * 1024)); // 10MB

  // External services
  static readonly CLOUDINARY_NAME = process.env.CLOUDINARY_NAME || '';
  static readonly CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '';
  static readonly CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || '';

  // GetStream
  static readonly STREAM_API_KEY = process.env.STREAM_API_KEY || '';
  static readonly STREAM_API_SECRET = process.env.STREAM_API_SECRET || '';

  // Google Auth
  static readonly GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';

  // Feature flags
  static readonly FEATURE_RATE_LIMITING = process.env.FEATURE_RATE_LIMITING !== 'false';
  static readonly FEATURE_FILE_UPLOAD = process.env.FEATURE_FILE_UPLOAD !== 'false';
  static readonly FEATURE_VOICE_CALLS = process.env.FEATURE_VOICE_CALLS === 'true';

  // Rate limiting
  static readonly RATE_LIMIT_SHORT_TTL = parseInt(process.env.RATE_LIMIT_SHORT_TTL || '1000');
  static readonly RATE_LIMIT_SHORT_LIMIT = parseInt(process.env.RATE_LIMIT_SHORT_LIMIT || '10');
  static readonly RATE_LIMIT_LONG_TTL = parseInt(process.env.RATE_LIMIT_LONG_TTL || '60000');
  static readonly RATE_LIMIT_LONG_LIMIT = parseInt(process.env.RATE_LIMIT_LONG_LIMIT || '100');

  // Logging
  static readonly LOG_LEVEL = process.env.LOG_LEVEL || 'info';
  static readonly LOG_FORMAT = process.env.LOG_FORMAT || 'json';

  /**
   * Validate that all required environment variables are set
   */
  static validate(): string[] {
    const errors: string[] = [];

    if (!this.JWT_SECRET || this.JWT_SECRET === 'dev-secret-key-change-in-production') {
      if (this.NODE_ENV === 'production') {
        errors.push('JWT_SECRET must be set in production');
      }
    }

    if (this.NODE_ENV === 'production' && !this.STREAM_API_KEY) {
      errors.push('STREAM_API_KEY must be set in production');
    }

    if (this.NODE_ENV === 'production' && this.FEATURE_VOICE_CALLS && !this.STREAM_API_SECRET) {
      errors.push('STREAM_API_SECRET must be set in production when voice calls are enabled');
    }

    if (this.NODE_ENV === 'production' && !this.CORS_ORIGIN) {
      errors.push('CORS_ORIGIN must be set in production');
    }

    return errors;
  }

  /**
   * Get all config as object (exclude secrets)
   */
  static getPublicConfig(): Record<string, any> {
    return {
      NODE_ENV: this.NODE_ENV,
      PORT: this.PORT,
      APP_VERSION: this.APP_VERSION,
      CORS_ORIGIN: this.CORS_ORIGIN,
      LOG_LEVEL: this.LOG_LEVEL,
      FEATURE_RATE_LIMITING: this.FEATURE_RATE_LIMITING,
      FEATURE_FILE_UPLOAD: this.FEATURE_FILE_UPLOAD,
      FEATURE_VOICE_CALLS: this.FEATURE_VOICE_CALLS,
    };
  }
}

import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsUrl,
  IsOptional,
} from 'class-validator';

/**
 * Common validation patterns for enterprise security
 */
export class EmailValidator {
  @IsEmail({}, { message: 'Invalid email format' })
  email: string;
}

export class PasswordValidator {
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password cannot exceed 128 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain uppercase, lowercase, number, and special character',
  })
  password: string;
}

export class UsernameValidator {
  @IsString()
  @MinLength(2, { message: 'Username must be at least 2 characters' })
  @MaxLength(32, { message: 'Username cannot exceed 32 characters' })
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message: 'Username can only contain letters, numbers, dots, hyphens, and underscores',
  })
  username: string;
}

export class NameValidator {
  @IsString()
  @MinLength(1, { message: 'Name cannot be empty' })
  @MaxLength(256, { message: 'Name cannot exceed 256 characters' })
  @Matches(/^[a-zA-Z\s'-]+$/, {
    message: 'Name can only contain letters, spaces, hyphens, and apostrophes',
  })
  name: string;
}

export class UrlValidator {
  @IsUrl({}, { message: 'Invalid URL format' })
  url: string;
}

/**
 * Reusable validation rules for common fields
 */
export const ValidationRules = {
  email: { name: 'email', rules: { isEmail: true } },
  username: {
    name: 'username',
    rules: {
      minLength: 2,
      maxLength: 32,
      pattern: /^[a-zA-Z0-9_.-]+$/,
    },
  },
  password: {
    name: 'password',
    rules: {
      minLength: 8,
      maxLength: 128,
      pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
    },
  },
  name: {
    name: 'name',
    rules: {
      minLength: 1,
      maxLength: 256,
      pattern: /^[a-zA-Z\s'-]+$/,
    },
  },
  channelName: {
    name: 'channelName',
    rules: {
      minLength: 1,
      maxLength: 100,
      pattern: /^[a-zA-Z0-9\s_-]+$/,
    },
  },
  description: {
    name: 'description',
    rules: {
      maxLength: 2000,
    },
  },
  messageContent: {
    name: 'messageContent',
    rules: {
      minLength: 1,
      maxLength: 8000,
    },
  },
};

/**
 * Sanitize user input to prevent XSS and injection attacks
 */
export class InputSanitizer {
  /**
   * Remove potentially dangerous characters and escape HTML
   */
  static sanitizeText(input: string): string {
    if (!input) return '';
    return input
      .trim()
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, ''); // Remove event handlers
  }

  /**
   * Validate and sanitize username
   */
  static sanitizeUsername(input: string): string {
    return input.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  }

  /**
   * Sanitize email
   */
  static sanitizeEmail(input: string): string {
    return input.trim().toLowerCase();
  }

  /**
   * Validate URL to prevent XSS
   */
  static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      const parsed = new URL(url);
      // Only allow http and https protocols
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Sanitize markdown to prevent code injection
   */
  static sanitizeMarkdown(input: string): string {
    return input
      .replace(/```[\s\S]*?```/g, (match) => match.replace(/javascript/gi, '')) // Remove javascript from code blocks
      .replace(/!\[.*?\]\((.*?)\)/g, (match, url) => {
        // Validate image URLs
        return this.isValidUrl(url) ? match : '';
      });
  }
}

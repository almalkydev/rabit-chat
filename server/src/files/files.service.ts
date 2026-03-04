import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

/** MIME types allowed for upload. */
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/zip',
]);

/** Map of MIME types to their canonical file extensions. */
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'text/plain': '.txt',
  'application/zip': '.zip',
};

/** Magic byte signatures for image types. */
const IMAGE_MAGIC: Array<{ mime: string; bytes: number[] }> = [
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46] }, // RIFF header
];

@Injectable()
export class FilesService {
  private readonly uploadDir: string;
  private readonly maxFileSize: number;
  private readonly useCloudinary: boolean;

  constructor(private readonly config: ConfigService) {
    this.uploadDir = path.resolve(config.get('UPLOAD_DIR', './uploads'));
    this.maxFileSize = config.get<number>('MAX_FILE_SIZE', 10 * 1024 * 1024);

    // Configure Cloudinary if all env vars are present
    const cloudName = config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = config.get<string>('CLOUDINARY_API_SECRET');

    this.useCloudinary = !!(cloudName && apiKey && apiSecret);
    if (this.useCloudinary) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    }
  }

  /** Validate image magic bytes match the declared MIME type. */
  private validateImageMagicBytes(buffer: Buffer, declaredMime: string): void {
    const sig = IMAGE_MAGIC.find((m) => m.mime === declaredMime);
    if (!sig) return; // Not an image type we check
    const header = [...buffer.slice(0, sig.bytes.length)];
    const matches = sig.bytes.every((b, i) => header[i] === b);
    if (!matches) {
      throw new BadRequestException(
        'File content does not match the declared type. Possible MIME spoofing.',
      );
    }
  }

  /** Check if a MIME type is an image. */
  private isImage(mime: string): boolean {
    return mime.startsWith('image/');
  }

  async saveFile(
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  ): Promise<{ url: string; fileName: string; fileSize: string }> {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        `File type "${file.mimetype}" is not allowed`,
      );
    }

    if (file.size > this.maxFileSize) {
      throw new BadRequestException(
        `File exceeds maximum size of ${Math.round(this.maxFileSize / (1024 * 1024))} MB`,
      );
    }

    if (this.isImage(file.mimetype)) {
      this.validateImageMagicBytes(file.buffer, file.mimetype);
    }

    if (this.useCloudinary && this.isImage(file.mimetype)) {
      return this.uploadToCloudinary(file);
    }

    return this.uploadToLocal(file);
  }

  /** Upload an image to a specific Cloudinary folder (for avatars/banners). */
  async uploadImage(
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
    folder: string = 'chatapp',
  ): Promise<{ url: string; publicId: string }> {
    if (!this.isImage(file.mimetype)) {
      throw new BadRequestException('Only image files are allowed');
    }

    // Validate magic bytes to prevent MIME spoofing
    this.validateImageMagicBytes(file.buffer, file.mimetype);

    if (file.size > this.maxFileSize) {
      throw new BadRequestException(
        `File exceeds maximum size of ${Math.round(this.maxFileSize / (1024 * 1024))} MB`,
      );
    }

    if (this.useCloudinary) {
      const result = await this.uploadBufferToCloudinary(file.buffer, {
        folder,
        resource_type: 'image',
      });
      return { url: result.secure_url, publicId: result.public_id };
    }

    // Fallback to local storage
    const localResult = await this.uploadToLocal(file);
    return { url: localResult.url, publicId: '' };
  }

  private async uploadToCloudinary(
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  ): Promise<{ url: string; fileName: string; fileSize: string }> {
    const result = await this.uploadBufferToCloudinary(file.buffer, {
      folder: 'chatapp/uploads',
      resource_type: 'auto',
    });

    return {
      url: result.secure_url,
      fileName: file.originalname,
      fileSize: this.formatSize(file.size),
    };
  }

  private uploadBufferToCloudinary(
    buffer: Buffer,
    options: Record<string, any>,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(options, (error, result) => {
          if (error) return reject(error);
          resolve(result!);
        })
        .end(buffer);
    });
  }

  private async uploadToLocal(
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  ): Promise<{ url: string; fileName: string; fileSize: string }> {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }

    // Derive extension from validated MIME type (not from originalname) to prevent MIME spoofing
    const ext = MIME_TO_EXT[file.mimetype] || path.extname(file.originalname).toLowerCase() || '.bin';
    const safeName = `${crypto.randomUUID()}${ext}`;
    const dest = path.join(this.uploadDir, safeName);

    fs.writeFileSync(dest, file.buffer);

    return {
      url: `/uploads/${safeName}`,
      fileName: file.originalname,
      fileSize: this.formatSize(file.size),
    };
  }

  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

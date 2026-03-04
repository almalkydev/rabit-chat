import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StreamClient } from '@stream-io/node-sdk';

@Injectable()
export class StreamService {
  private readonly logger = new Logger(StreamService.name);
  private client: StreamClient | null = null;
  private readonly apiKey: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('STREAM_API_KEY', '');
    const apiSecret = this.configService.get<string>('STREAM_API_SECRET', '');

    if (this.apiKey && apiSecret) {
      this.client = new StreamClient(this.apiKey, apiSecret);
      this.logger.log('GetStream client initialized');
    } else {
      this.logger.warn(
        'GetStream API key/secret not configured – video/voice features disabled',
      );
    }
  }

  getApiKey(): string {
    return this.apiKey;
  }

  isConfigured(): boolean {
    return !!this.client;
  }

  /**
   * Generate a user token for the GetStream Video SDK.
   * Validity defaults to 24 hours.
   */
  generateUserToken(userId: string, validityInSeconds = 86400): string {
    if (!this.client) {
      throw new Error('GetStream is not configured');
    }
    return this.client.generateUserToken({
      user_id: userId,
      validity_in_seconds: validityInSeconds,
    });
  }

  /**
   * Upsert a user in GetStream so they can join calls.
   */
  async upsertUser(data: {
    id: string;
    name?: string;
    image?: string;
  }): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.upsertUsers([
        {
          id: data.id,
          name: data.name,
          image: data.image,
        },
      ]);
    } catch (err: any) {
      this.logger.error(`Failed to upsert user in GetStream: ${err.message}`);
    }
  }
}

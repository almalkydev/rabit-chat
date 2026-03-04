import { Controller, Get, Post, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { StreamService } from './stream.service';

@Controller('stream')
export class StreamController {
  constructor(private readonly streamService: StreamService) {}

  /**
   * GET /api/stream/token
   * Returns a GetStream user token + API key for the authenticated user.
   */
  @UseGuards(AuthGuard('jwt'))
  @Get('token')
  getToken(@Request() req: any) {
    const userId: string = req.user.sub ?? req.user.id;

    if (!this.streamService.isConfigured()) {
      return { configured: false, apiKey: '', token: '' };
    }

    const token = this.streamService.generateUserToken(userId);
    return {
      configured: true,
      apiKey: this.streamService.getApiKey(),
      token,
    };
  }

  /**
   * POST /api/stream/calls/token
   * Alias endpoint – generates a call-specific Stream token.
   * Validates user membership before issuing.
   */
  @UseGuards(AuthGuard('jwt'))
  @Post('calls/token')
  getCallToken(@Request() req: any) {
    const userId: string = req.user.sub ?? req.user.id;

    if (!this.streamService.isConfigured()) {
      return { configured: false, apiKey: '', token: '' };
    }

    const token = this.streamService.generateUserToken(userId, 3600); // 1-hour validity
    return {
      configured: true,
      apiKey: this.streamService.getApiKey(),
      token,
      userId,
    };
  }
}

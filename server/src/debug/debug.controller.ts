import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { DebugService } from './debug.service';

@Controller('debug')
export class DebugController {
  constructor(private readonly debugService: DebugService) {}

  /** Seed test accounts and sample conversations. Idempotent. */
  @Post('seed')
  @HttpCode(HttpStatus.OK)
  seed() {
    return this.debugService.seed();
  }

  /** Quick-login as any debug account (by email). */
  @Post('quick-login')
  @HttpCode(HttpStatus.OK)
  quickLogin(@Body() body: { email: string }) {
    return this.debugService.quickLogin(body.email);
  }
}

import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { DebugService } from './debug.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('debug')
@UseGuards(JwtAuthGuard)
export class DebugController {
  constructor(private readonly debugService: DebugService) {}

  /** Seed test accounts and sample conversations. Idempotent. */
  @Post('seed')
  @HttpCode(HttpStatus.OK)
  seed(@CurrentUser('isSystemAdmin') isSystemAdmin: boolean) {
    if (!isSystemAdmin) {
      throw new ForbiddenException('Only system admins can use debug endpoints');
    }
    return this.debugService.seed();
  }

  /** Quick-login as any debug account (by email). */
  @Post('quick-login')
  @HttpCode(HttpStatus.OK)
  quickLogin(
    @Body() body: { email: string },
    @CurrentUser('isSystemAdmin') isSystemAdmin: boolean,
  ) {
    if (!isSystemAdmin) {
      throw new ForbiddenException('Only system admins can use debug endpoints');
    }
    return this.debugService.quickLogin(body.email);
  }
}

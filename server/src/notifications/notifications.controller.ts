import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { MarkReadDto } from './dto/mark-read.dto';
import { MuteScopeDto } from './dto/mute-scope.dto';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.notificationsService.listForUser(userId);
  }

  @Get('unread-map')
  unreadMap(@CurrentUser('id') userId: string) {
    return this.notificationsService.getUnreadMap(userId);
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.notificationsService.markNotificationRead(id, userId);
  }

  @Post('scope/read')
  markScopeRead(@Body() dto: MarkReadDto, @CurrentUser('id') userId: string) {
    return this.notificationsService.markScopeRead(userId, dto.scopeType, dto.scopeId);
  }

  @Post('read-all')
  async markAllRead(@CurrentUser('id') userId: string) {
    await this.notificationsService.markAllRead(userId);
    return { success: true };
  }

  @Post('scope/mute')
  setMute(@Body() dto: MuteScopeDto, @CurrentUser('id') userId: string) {
    return this.notificationsService.setMute(userId, dto.scopeType, dto.scopeId, dto.muted);
  }
}

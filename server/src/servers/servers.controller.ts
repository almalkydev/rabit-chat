import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ServersService } from './servers.service';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { JoinServerDto } from './dto/join-server.dto';
import { CreateInviteDto } from './dto/create-invite.dto';

import { JoinByCodeDto } from './dto/join-by-code.dto';

@Controller('servers')
@UseGuards(JwtAuthGuard)
export class ServersController {
  constructor(private readonly serversService: ServersService) {}

  @Get('mine')
  getMine(@CurrentUser('id') userId: string) {
    return this.serversService.getMyServers(userId);
  }

  @Post('join-by-code')
  joinByCode(
    @Body() body: JoinByCodeDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.serversService.joinByInviteCode(body.inviteCode, userId);
  }

  @Get(':id')
  getServer(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.serversService.getServer(id, userId);
  }

  @Post()
  create(@Body() dto: CreateServerDto, @CurrentUser('id') userId: string) {
    return this.serversService.create(dto, userId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateServerDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.serversService.update(id, dto, userId);
  }

  @Post(':id/join')
  join(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: JoinServerDto,
  ) {
    return this.serversService.join(id, userId, dto);
  }

  @Delete(':id/leave')
  leave(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.serversService.leave(id, userId);
  }

  @Post(':id/invite')
  createInvite(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateInviteDto,
  ) {
    return this.serversService.createInvite(id, userId, dto);
  }

  @Get(':id/invites')
  getInvites(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.serversService.getServerInvites(id, userId);
  }

  @Delete(':id/invites/:inviteId')
  deleteInvite(
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.serversService.deleteInvite(inviteId, id, userId);
  }

  /* ── Member Management ── */

  @Get(':id/members')
  getMembers(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.serversService.getMembers(id, userId);
  }

  @Delete(':id/members/:memberId/kick')
  kickMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.serversService.kickMember(id, memberId, userId);
  }

  @Post(':id/members/:memberId/ban')
  banMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.serversService.banMember(id, memberId, userId);
  }
}

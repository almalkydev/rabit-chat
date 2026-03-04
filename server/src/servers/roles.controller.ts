import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateRoleDto, UpdateRoleDto, ReorderRolesDto, ChannelOverrideDto } from './dto/role.dto';

@Controller('servers/:serverId/roles')
@UseGuards(JwtAuthGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Post()
  create(@Param('serverId') serverId: string, @CurrentUser('id') userId: string, @Body() data: CreateRoleDto) {
    return this.rolesService.createRole(serverId, userId, data);
  }

  @Get()
  findAll(@Param('serverId') serverId: string) {
    return this.rolesService.getRoles(serverId);
  }

  @Put('reorder')
  reorder(@Param('serverId') serverId: string, @CurrentUser('id') userId: string, @Body() data: ReorderRolesDto) {
    return this.rolesService.reorderRoles(serverId, userId, data.roleIds);
  }

  @Put(':roleId')
  update(@Param('serverId') serverId: string, @Param('roleId') roleId: string, @CurrentUser('id') userId: string, @Body() data: UpdateRoleDto) {
    return this.rolesService.updateRole(serverId, roleId, userId, data);
  }

  @Delete(':roleId')
  remove(@Param('serverId') serverId: string, @Param('roleId') roleId: string, @CurrentUser('id') userId: string) {
    return this.rolesService.deleteRole(serverId, roleId, userId);
  }

  @Post(':roleId/assign/:memberId')
  assign(@Param('serverId') serverId: string, @Param('roleId') roleId: string, @Param('memberId') memberId: string, @CurrentUser('id') userId: string) {
    return this.rolesService.assignRole(serverId, userId, memberId, roleId);
  }

  @Delete(':roleId/remove/:memberId')
  unassign(@Param('serverId') serverId: string, @Param('roleId') roleId: string, @Param('memberId') memberId: string, @CurrentUser('id') userId: string) {
    return this.rolesService.removeRole(serverId, userId, memberId, roleId);
  }

  @Get(':roleId/members')
  getRoleMembers(@Param('serverId') serverId: string, @Param('roleId') roleId: string) {
    return this.rolesService.getRoleMembers(serverId, roleId);
  }

  /* ── Channel Permission Overrides ── */

  @Get('channel-overrides/:channelId')
  getChannelOverrides(@Param('channelId') channelId: string) {
    return this.rolesService.getChannelOverrides(channelId);
  }

  @Post('channel-overrides/:channelId')
  setChannelOverride(
    @Param('serverId') serverId: string,
    @Param('channelId') channelId: string,
    @CurrentUser('id') userId: string,
    @Body() data: ChannelOverrideDto,
  ) {
    return this.rolesService.setChannelOverride(serverId, channelId, userId, data);
  }

  @Delete('channel-overrides/:channelId/:targetType/:targetId')
  deleteChannelOverride(
    @Param('serverId') serverId: string,
    @Param('channelId') channelId: string,
    @Param('targetType') targetType: 'role' | 'member',
    @Param('targetId') targetId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.rolesService.deleteChannelOverride(serverId, channelId, userId, targetType, targetId);
  }
}

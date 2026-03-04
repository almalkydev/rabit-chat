import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from './entities/role.entity';
import { Server } from './entities/server.entity';
import { ServerMember } from './entities/server-member.entity';
import { ChannelOverride } from '../channels/entities/channel-override.entity';
import {
  PermissionFlags,
  DEFAULT_EVERYONE_PERMISSIONS,
  ALL_PERMISSIONS,
  permToString,
  permFromString,
  hasPermission,
  computePermissions,
} from '../common/permissions';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private rolesRepository: Repository<Role>,
    @InjectRepository(Server)
    private serversRepository: Repository<Server>,
    @InjectRepository(ServerMember)
    private membersRepository: Repository<ServerMember>,
    @InjectRepository(ChannelOverride)
    private overridesRepository: Repository<ChannelOverride>,
  ) {}

  /* ═══════════ Helpers ═══════════ */

  private async getServerOrFail(serverId: string): Promise<Server> {
    const server = await this.serversRepository.findOne({ where: { id: serverId }, relations: ['members', 'roles'] });
    if (!server) throw new NotFoundException('Server not found');
    return server;
  }

  private async getMemberOrFail(serverId: string, userId: string): Promise<ServerMember> {
    const member = await this.membersRepository.findOne({ where: { serverId, userId }, relations: ['roles'] });
    if (!member) throw new ForbiddenException('You are not a member of this server');
    return member;
  }

  /** Get the highest position among the member's assigned roles */
  private getHighestPosition(member: ServerMember): number {
    if (!member.roles || member.roles.length === 0) return 0;
    return Math.max(...member.roles.map(r => r.position));
  }

  /** Compute the effective server-level permissions for a member */
  computeMemberPermissions(server: Server, member: ServerMember): bigint {
    const isOwner = server.ownerId === member.userId;
    const everyoneRole = (server.roles || []).find(r => r.isDefault);
    const everyonePerms = everyoneRole ? permFromString(everyoneRole.permissions) : DEFAULT_EVERYONE_PERMISSIONS;
    const rolePerms = (member.roles || []).filter(r => !r.isDefault).map(r => permFromString(r.permissions));

    return computePermissions({
      isOwner,
      everyonePermissions: everyonePerms,
      rolePermissions: rolePerms,
    });
  }

  /** Compute channel-level permissions for a member */
  async computeChannelPermissions(serverId: string, channelId: string, member: ServerMember): Promise<bigint> {
    const server = await this.getServerOrFail(serverId);
    const isOwner = server.ownerId === member.userId;
    if (isOwner) return ALL_PERMISSIONS;

    const everyoneRole = (server.roles || []).find(r => r.isDefault);
    const everyonePerms = everyoneRole ? permFromString(everyoneRole.permissions) : DEFAULT_EVERYONE_PERMISSIONS;
    const memberRoles = (member.roles || []).filter(r => !r.isDefault);
    const rolePerms = memberRoles.map(r => permFromString(r.permissions));

    // Get channel overrides
    const overrides = await this.overridesRepository.find({ where: { channelId } });

    // @everyone channel override
    const everyoneOverride = everyoneRole ? overrides.find(o => o.targetType === 'role' && o.targetId === everyoneRole.id) : undefined;

    // Role overrides for the member's roles
    const memberRoleIds = new Set(memberRoles.map(r => r.id));
    const roleOverrides = overrides.filter(o => o.targetType === 'role' && memberRoleIds.has(o.targetId));

    // Member-specific override
    const memberOverride = overrides.find(o => o.targetType === 'member' && o.targetId === member.userId);

    return computePermissions({
      isOwner,
      everyonePermissions: everyonePerms,
      rolePermissions: rolePerms,
      channelOverrides: {
        everyoneAllow: everyoneOverride ? permFromString(everyoneOverride.allow) : undefined,
        everyoneDeny: everyoneOverride ? permFromString(everyoneOverride.deny) : undefined,
        roleAllows: roleOverrides.map(o => permFromString(o.allow)),
        roleDenies: roleOverrides.map(o => permFromString(o.deny)),
        memberAllow: memberOverride ? permFromString(memberOverride.allow) : undefined,
        memberDeny: memberOverride ? permFromString(memberOverride.deny) : undefined,
      },
    });
  }

  /** Check if executor can manage the target role based on hierarchy */
  private assertCanManageRole(executorMember: ServerMember, server: Server, targetRole?: Role): void {
    if (server.ownerId === executorMember.userId) return; // owner can manage anything

    const executorPerms = this.computeMemberPermissions(server, executorMember);
    if (!hasPermission(executorPerms, PermissionFlags.MANAGE_ROLES)) {
      throw new ForbiddenException('You need the Manage Roles permission');
    }

    if (targetRole) {
      const executorHighest = this.getHighestPosition(executorMember);
      if (targetRole.position >= executorHighest) {
        throw new ForbiddenException('You cannot manage a role equal to or higher than your highest role');
      }
    }
  }

  /* ═══════════ @everyone role ═══════════ */

  /** Create the @everyone default role for a server */
  async createEveryoneRole(serverId: string): Promise<Role> {
    const existing = await this.rolesRepository.findOne({ where: { serverId, isDefault: true } });
    if (existing) return existing;

    const role = this.rolesRepository.create({
      name: '@everyone',
      color: '#99aab5',
      permissions: permToString(DEFAULT_EVERYONE_PERMISSIONS),
      position: 0,
      isDefault: true,
      hoist: false,
      mentionable: false,
      serverId,
    });
    return this.rolesRepository.save(role);
  }

  /* ═══════════ CRUD ═══════════ */

  async createRole(serverId: string, userId: string, data: any): Promise<Role> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);
    this.assertCanManageRole(executor, server);

    // Position the new role at the top (below owner's roles)
    const maxPos = await this.rolesRepository
      .createQueryBuilder('r')
      .select('MAX(r.position)', 'max')
      .where('r.serverId = :serverId', { serverId })
      .getRawOne();
    const newPosition = (maxPos?.max ?? 0) + 1;

    const role = this.rolesRepository.create({
      name: String(data.name || 'New Role'),
      color: String(data.color || '#99aab5'),
      permissions: data.permissions != null ? String(data.permissions) : '0',
      position: newPosition,
      isDefault: false,
      hoist: !!data.hoist,
      mentionable: !!data.mentionable,
      serverId,
    });
    return this.rolesRepository.save(role);
  }

  async getRoles(serverId: string): Promise<Role[]> {
    return this.rolesRepository.find({ where: { serverId }, order: { position: 'DESC' } });
  }

  async updateRole(serverId: string, roleId: string, userId: string, data: any): Promise<Role> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);

    const role = await this.rolesRepository.findOne({ where: { id: roleId, serverId } });
    if (!role) throw new NotFoundException('Role not found');

    // Anyone with MANAGE_ROLES can edit @everyone's permissions
    // but only roles below their highest for non-default roles
    if (!role.isDefault) {
      this.assertCanManageRole(executor, server, role);
    } else {
      this.assertCanManageRole(executor, server);
    }

    if (data.name !== undefined && !role.isDefault) role.name = String(data.name);
    if (data.color !== undefined) role.color = String(data.color);
    if (data.permissions !== undefined) role.permissions = String(data.permissions);
    if (data.hoist !== undefined && !role.isDefault) role.hoist = !!data.hoist;
    if (data.mentionable !== undefined && !role.isDefault) role.mentionable = !!data.mentionable;

    return this.rolesRepository.save(role);
  }

  async deleteRole(serverId: string, roleId: string, userId: string): Promise<void> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);

    const role = await this.rolesRepository.findOne({ where: { id: roleId, serverId } });
    if (!role) throw new NotFoundException('Role not found');

    if (role.isDefault) throw new BadRequestException('Cannot delete the @everyone role');

    this.assertCanManageRole(executor, server, role);

    // Remove channel overrides for this role
    await this.overridesRepository.delete({ targetType: 'role', targetId: roleId });

    await this.rolesRepository.remove(role);
  }

  /* ═══════════ Reorder ═══════════ */

  async reorderRoles(serverId: string, userId: string, roleIds: string[]): Promise<Role[]> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);
    this.assertCanManageRole(executor, server);

    const roles = await this.rolesRepository.find({ where: { serverId } });
    const rolesMap = new Map(roles.map(r => [r.id, r]));

    // Assign positions: first in array = highest position
    let position = roleIds.length;
    for (const id of roleIds) {
      const role = rolesMap.get(id);
      if (!role) continue;
      if (role.isDefault) {
        role.position = 0; // always bottom
        continue;
      }
      role.position = position--;
    }

    // Ensure @everyone stays at 0
    const everyoneRole = roles.find(r => r.isDefault);
    if (everyoneRole && !roleIds.includes(everyoneRole.id)) {
      everyoneRole.position = 0;
    }

    await this.rolesRepository.save(roles);
    return this.getRoles(serverId);
  }

  /* ═══════════ Assign / Remove ═══════════ */

  async assignRole(serverId: string, userId: string, targetMemberId: string, roleId: string): Promise<ServerMember> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);

    const role = await this.rolesRepository.findOne({ where: { id: roleId, serverId } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isDefault) throw new BadRequestException('Cannot assign the @everyone role — it applies to everyone automatically');

    this.assertCanManageRole(executor, server, role);

    const member = await this.membersRepository.findOne({ where: { id: targetMemberId }, relations: ['roles'] });
    if (!member) throw new NotFoundException('Member not found');

    if (!member.roles.find(r => r.id === role.id)) {
      member.roles.push(role);
      await this.membersRepository.save(member);
    }

    return this.membersRepository.findOne({ where: { id: targetMemberId }, relations: ['roles', 'user'] }) as Promise<ServerMember>;
  }

  async removeRole(serverId: string, userId: string, targetMemberId: string, roleId: string): Promise<ServerMember> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);

    const role = await this.rolesRepository.findOne({ where: { id: roleId, serverId } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isDefault) throw new BadRequestException('Cannot remove the @everyone role');

    this.assertCanManageRole(executor, server, role);

    const member = await this.membersRepository.findOne({ where: { id: targetMemberId }, relations: ['roles'] });
    if (!member) throw new NotFoundException('Member not found');

    member.roles = member.roles.filter(r => r.id !== roleId);
    await this.membersRepository.save(member);

    return this.membersRepository.findOne({ where: { id: targetMemberId }, relations: ['roles', 'user'] }) as Promise<ServerMember>;
  }

  /* ═══════════ Channel Overrides ═══════════ */

  async getChannelOverrides(channelId: string): Promise<ChannelOverride[]> {
    return this.overridesRepository.find({ where: { channelId } });
  }

  async setChannelOverride(
    serverId: string,
    channelId: string,
    userId: string,
    data: { targetType: 'role' | 'member'; targetId: string; allow?: string; deny?: string },
  ): Promise<ChannelOverride> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);
    this.assertCanManageRole(executor, server);

    let override = await this.overridesRepository.findOne({
      where: { channelId, targetType: data.targetType, targetId: data.targetId },
    });

    if (override) {
      if (data.allow !== undefined) override.allow = String(data.allow);
      if (data.deny !== undefined) override.deny = String(data.deny);
    } else {
      override = this.overridesRepository.create({
        channelId,
        targetType: data.targetType,
        targetId: data.targetId,
        allow: data.allow ? String(data.allow) : '0',
        deny: data.deny ? String(data.deny) : '0',
      });
    }

    // If both allow and deny are 0, remove the override
    if (override.allow === '0' && override.deny === '0') {
      if (override.id) await this.overridesRepository.remove(override);
      return override;
    }

    return this.overridesRepository.save(override);
  }

  async deleteChannelOverride(
    serverId: string,
    channelId: string,
    userId: string,
    targetType: 'role' | 'member',
    targetId: string,
  ): Promise<void> {
    const server = await this.getServerOrFail(serverId);
    const executor = await this.getMemberOrFail(serverId, userId);
    this.assertCanManageRole(executor, server);

    await this.overridesRepository.delete({ channelId, targetType, targetId });
  }

  /* ═══════════ Utility: Get members of a role ═══════════ */

  async getRoleMembers(serverId: string, roleId: string): Promise<ServerMember[]> {
    const role = await this.rolesRepository.findOne({ where: { id: roleId, serverId } });
    if (!role) throw new NotFoundException('Role not found');

    if (role.isDefault) {
      // @everyone = all server members
      return this.membersRepository.find({ where: { serverId, isBanned: false }, relations: ['user', 'roles'] });
    }

    return this.membersRepository
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.user', 'u')
      .leftJoinAndSelect('m.roles', 'r')
      .innerJoin('m.roles', 'mr', 'mr.id = :roleId', { roleId })
      .where('m.serverId = :serverId', { serverId })
      .andWhere('m.isBanned = :banned', { banned: false })
      .getMany();
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Server } from './entities/server.entity';
import { ServerMember } from './entities/server-member.entity';
import { ServerInvite } from './entities/server-invite.entity';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { JoinServerDto } from './dto/join-server.dto';
import { CreateInviteDto } from './dto/create-invite.dto';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { RolesService } from './roles.service';
import { hasPermission, PermissionFlags } from '../common/permissions';

@Injectable()
export class ServersService {
  constructor(
    @InjectRepository(Server)
    private readonly serverRepo: Repository<Server>,
    @InjectRepository(ServerMember)
    private readonly serverMemberRepo: Repository<ServerMember>,
    @InjectRepository(ServerInvite)
    private readonly inviteRepo: Repository<ServerInvite>,
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
    @InjectRepository(ChannelMember)
    private readonly channelMemberRepo: Repository<ChannelMember>,
    @Inject(forwardRef(() => RolesService))
    private readonly rolesService: RolesService,
  ) {}

  private generateInviteCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  async getMyServers(userId: string): Promise<any[]> {
    // Optimised: only load server data + member count + current user's membership
    const servers = await this.serverRepo
      .createQueryBuilder('s')
      .innerJoin('s.members', 'm', 'm.userId = :userId', { userId })
      .leftJoinAndSelect('s.roles', 'serverRoles')
      .orderBy('s.updatedAt', 'DESC')
      .getMany();

    if (!servers.length) return [];

    const serverIds = servers.map((s) => s.id);

    // Batch-load member counts
    const countRows = await this.serverMemberRepo
      .createQueryBuilder('sm')
      .select('sm.serverId', 'serverId')
      .addSelect('COUNT(sm.id)', 'count')
      .where('sm.serverId IN (:...serverIds)', { serverIds })
      .groupBy('sm.serverId')
      .getRawMany<{ serverId: string; count: string }>();

    const countMap = new Map(countRows.map((r) => [r.serverId, Number(r.count)]));

    // Batch-load current user's membership for each server
    const myMemberships = await this.serverMemberRepo.find({
      where: serverIds.map((id) => ({ serverId: id, userId })),
      relations: ['roles'],
    });
    const membershipMap = new Map(myMemberships.map((m) => [m.serverId, m]));

    return servers.map((s) => ({
      ...s,
      memberCount: countMap.get(s.id) ?? 0,
      myMembership: membershipMap.get(s.id) ?? null,
    }));
  }

  async getServer(id: string, userId: string): Promise<Server> {
    const server = await this.serverRepo.findOne({
      where: { id },
      relations: ['members', 'members.user', 'members.roles', 'owner', 'roles'],
    });
    if (!server) throw new NotFoundException('Server not found');

    const isMember = server.members.some((m) => m.userId === userId);
    if (!isMember) throw new ForbiddenException('You are not a member of this server');
    return server;
  }

  async create(dto: CreateServerDto, userId: string): Promise<Server> {
    const inviteCode = this.generateInviteCode();
    const server = this.serverRepo.create({
      name: dto.name.trim(),
      iconUrl: dto.iconUrl,
      isPublic: dto.isPublic ?? true,
      inviteCode,
      ownerId: userId,
    });

    const saved = await this.serverRepo.save(server);

    await this.serverMemberRepo.save(
      this.serverMemberRepo.create({
        serverId: saved.id,
        userId,
        role: 'owner',
      }),
    );

    const generalChannel = await this.channelRepo.save(
      this.channelRepo.create({
        name: 'general',
        description: 'Default channel',
        type: 'public',
        createdById: userId,
        serverId: saved.id,
      }),
    );

    await this.channelMemberRepo.save(
      this.channelMemberRepo.create({
        channelId: generalChannel.id,
        userId,
        role: 'owner',
        canRead: true,
        canWrite: true,
      }),
    );

    // Create the @everyone default role
    await this.rolesService.createEveryoneRole(saved.id);

    return this.getServer(saved.id, userId);
  }

  async update(serverId: string, dto: UpdateServerDto, userId: string): Promise<Server> {
    const server = await this.serverRepo.findOne({ where: { id: serverId } });
    if (!server) throw new NotFoundException('Server not found');
    if (server.ownerId !== userId) {
      throw new ForbiddenException('Only the server owner can update server settings');
    }

    if (dto.name !== undefined) server.name = dto.name.trim();
    if (dto.iconUrl !== undefined) server.iconUrl = dto.iconUrl;
    if (dto.isPublic !== undefined) server.isPublic = dto.isPublic;

    await this.serverRepo.save(server);
    return this.getServer(serverId, userId);
  }

  async join(serverId: string, userId: string, dto?: JoinServerDto): Promise<ServerMember> {
    const server = await this.serverRepo.findOne({ where: { id: serverId } });
    if (!server) throw new NotFoundException('Server not found');

    if (!server.isPublic) {
      if (!dto?.inviteCode) {
        throw new ForbiddenException('Invite code required to join this private server');
      }

      // Check the legacy inviteCode on the server first
      let valid = dto.inviteCode === server.inviteCode;

      // Then check the invites table (with expiry + max uses)
      if (!valid) {
        const invite = await this.inviteRepo.findOne({ where: { code: dto.inviteCode, serverId } });
        if (!invite) {
          throw new ForbiddenException('Invalid invite code');
        }
        if (invite.expiresAt && new Date() > new Date(invite.expiresAt)) {
          throw new ForbiddenException('This invite code has expired');
        }
        if (invite.maxUses > 0 && invite.uses >= invite.maxUses) {
          throw new ForbiddenException('This invite code has reached its maximum number of uses');
        }
        // Increment uses
        invite.uses += 1;
        await this.inviteRepo.save(invite);
        valid = true;
      }

      if (!valid) {
        throw new ForbiddenException('Invalid invite code');
      }
    }

    const existing = await this.serverMemberRepo.findOne({ where: { serverId, userId } });
    if (existing) {
      if (existing.isBanned) throw new ForbiddenException('You are banned from this server');
      return existing;
    }

    const member = await this.serverMemberRepo.save(
      this.serverMemberRepo.create({ serverId, userId, role: 'member' }),
    );

    const general = await this.channelRepo.findOne({ where: { serverId, name: 'general' } });
    if (general) {
      const generalMember = await this.channelMemberRepo.findOne({
        where: { channelId: general.id, userId },
      });
      if (!generalMember) {
        await this.channelMemberRepo.save(
          this.channelMemberRepo.create({
            channelId: general.id,
            userId,
            role: 'member',
            canRead: true,
            canWrite: true,
          }),
        );
      }
    }

    return member;
  }

  async leave(serverId: string, userId: string): Promise<void> {
    const server = await this.serverRepo.findOne({ where: { id: serverId } });
    if (!server) throw new NotFoundException('Server not found');
    if (server.ownerId === userId) {
      throw new BadRequestException('Owner cannot leave server. Transfer ownership first.');
    }

    const result = await this.serverMemberRepo.delete({ serverId, userId });
    if (!result.affected) throw new NotFoundException('You are not a member of this server');

    const serverChannels = await this.channelRepo.find({ where: { serverId } });
    const channelIds = serverChannels.map(ch => ch.id);
    if (channelIds.length) {
      await this.channelMemberRepo
        .createQueryBuilder()
        .delete()
        .where('channelId IN (:...channelIds)', { channelIds })
        .andWhere('userId = :userId', { userId })
        .execute();
    }
  }

  async createInvite(
    serverId: string,
    requesterId: string,
    dto?: CreateInviteDto,
  ): Promise<{ code: string; expiresAt: string | null; maxUses: number }> {
    const server = await this.getServer(serverId, requesterId);
    const requester = server.members.find((m) => m.userId === requesterId);
    if (!requester || !['owner', 'admin'].includes(requester.role)) {
      throw new ForbiddenException('Only owner/admin can create invites');
    }

    const code = this.generateInviteCode();
    let expiresAt: Date | null = null;

    if (dto?.expiresInMinutes && dto.expiresInMinutes > 0) {
      expiresAt = new Date(Date.now() + dto.expiresInMinutes * 60 * 1000);
    }

    const invite = this.inviteRepo.create({
      code,
      serverId,
      createdById: requesterId,
      expiresAt,
      maxUses: dto?.maxUses ?? 0,
      uses: 0,
    });

    await this.inviteRepo.save(invite);

    return {
      code: invite.code,
      expiresAt: invite.expiresAt?.toISOString() ?? null,
      maxUses: invite.maxUses,
    };
  }

  async getServerInvites(serverId: string, requesterId: string) {
    const server = await this.getServer(serverId, requesterId);
    const requester = server.members.find((m) => m.userId === requesterId);
    if (!requester || !['owner', 'admin'].includes(requester.role)) {
      throw new ForbiddenException('Only owner/admin can view invites');
    }

    const invites = await this.inviteRepo.find({
      where: { serverId },
      order: { createdAt: 'DESC' },
    });

    return invites.map((inv) => ({
      id: inv.id,
      code: inv.code,
      createdById: inv.createdById,
      createdBy: inv.createdBy,
      expiresAt: inv.expiresAt?.toISOString() ?? null,
      maxUses: inv.maxUses,
      uses: inv.uses,
      isExpired: inv.expiresAt ? new Date() > new Date(inv.expiresAt) : false,
      isExhausted: inv.maxUses > 0 ? inv.uses >= inv.maxUses : false,
      createdAt: inv.createdAt.toISOString(),
    }));
  }

  async deleteInvite(inviteId: string, serverId: string, requesterId: string): Promise<void> {
    const server = await this.getServer(serverId, requesterId);
    const requester = server.members.find((m) => m.userId === requesterId);
    if (!requester || !['owner', 'admin'].includes(requester.role)) {
      throw new ForbiddenException('Only owner/admin can delete invites');
    }

    const result = await this.inviteRepo.delete({ id: inviteId, serverId });
    if (!result.affected) throw new NotFoundException('Invite not found');
  }

  async isMember(serverId: string, userId: string): Promise<boolean> {
    const member = await this.serverMemberRepo.findOne({ where: { serverId, userId } });
    return !!member;
  }

  async joinByInviteCode(inviteCode: string, userId: string): Promise<ServerMember> {
    if (!inviteCode?.trim()) {
      throw new BadRequestException('Invite code is required');
    }

    const code = inviteCode.trim();

    // First check the legacy inviteCode field on servers
    let server = await this.serverRepo.findOne({ where: { inviteCode: code } });

    // Then check the invites table
    if (!server) {
      const invite = await this.inviteRepo.findOne({
        where: { code },
        relations: ['server'],
      });
      if (!invite) {
        throw new NotFoundException('Invalid invite code');
      }
      if (invite.expiresAt && new Date() > new Date(invite.expiresAt)) {
        throw new ForbiddenException('This invite code has expired');
      }
      if (invite.maxUses > 0 && invite.uses >= invite.maxUses) {
        throw new ForbiddenException('This invite code has reached its maximum number of uses');
      }
      server = invite.server ?? await this.serverRepo.findOne({ where: { id: invite.serverId } });
      if (!server) {
        throw new NotFoundException('Server not found');
      }
      // Increment uses
      invite.uses += 1;
      await this.inviteRepo.save(invite);
    }

    // Check if already a member
    const existing = await this.serverMemberRepo.findOne({ where: { serverId: server.id, userId } });
    if (existing) {
      if (existing.isBanned) throw new ForbiddenException('You are banned from this server');
      return existing;
    }

    // Join
    const member = await this.serverMemberRepo.save(
      this.serverMemberRepo.create({ serverId: server.id, userId, role: 'member' }),
    );

    // Auto-join general channel
    const general = await this.channelRepo.findOne({ where: { serverId: server.id, name: 'general' } });
    if (general) {
      const generalMember = await this.channelMemberRepo.findOne({
        where: { channelId: general.id, userId },
      });
      if (!generalMember) {
        await this.channelMemberRepo.save(
          this.channelMemberRepo.create({
            channelId: general.id,
            userId,
            role: 'member',
            canRead: true,
            canWrite: true,
          }),
        );
      }
    }

    return member;
  }

  /* ── Member Management ── */

  async getMembers(serverId: string, requesterId: string): Promise<ServerMember[]> {
    // Ensure requester is a member
    await this.getServer(serverId, requesterId);
    return this.serverMemberRepo.find({
      where: { serverId, isBanned: false },
      relations: ['user', 'roles'],
      order: { joinedAt: 'ASC' },
    });
  }

  async kickMember(serverId: string, targetMemberId: string, requesterId: string): Promise<void> {
    const server = await this.serverRepo.findOne({ where: { id: serverId }, relations: ['members', 'roles'] });
    if (!server) throw new NotFoundException('Server not found');

    const requester = await this.serverMemberRepo.findOne({ where: { serverId, userId: requesterId }, relations: ['roles'] });
    if (!requester) throw new ForbiddenException('You are not a member of this server');

    const requesterPerms = this.rolesService.computeMemberPermissions(server, requester);
    if (!hasPermission(requesterPerms, PermissionFlags.KICK_MEMBERS)) {
      throw new ForbiddenException('You need the Kick Members permission');
    }

    const target = await this.serverMemberRepo.findOne({ where: { id: targetMemberId, serverId } });
    if (!target) throw new NotFoundException('Member not found');
    if (target.userId === server.ownerId) throw new ForbiddenException('Cannot kick the server owner');

    // Remove from all server channels
    const serverChannels = await this.channelRepo.find({ where: { serverId } });
    const channelIds = serverChannels.map(ch => ch.id);
    if (channelIds.length) {
      await this.channelMemberRepo
        .createQueryBuilder()
        .delete()
        .where('channelId IN (:...channelIds)', { channelIds })
        .andWhere('userId = :userId', { userId: target.userId })
        .execute();
    }

    await this.serverMemberRepo.remove(target);
  }

  async banMember(serverId: string, targetMemberId: string, requesterId: string): Promise<void> {
    const server = await this.serverRepo.findOne({ where: { id: serverId }, relations: ['members', 'roles'] });
    if (!server) throw new NotFoundException('Server not found');

    const requester = await this.serverMemberRepo.findOne({ where: { serverId, userId: requesterId }, relations: ['roles'] });
    if (!requester) throw new ForbiddenException('You are not a member of this server');

    const requesterPerms = this.rolesService.computeMemberPermissions(server, requester);
    if (!hasPermission(requesterPerms, PermissionFlags.BAN_MEMBERS)) {
      throw new ForbiddenException('You need the Ban Members permission');
    }

    const target = await this.serverMemberRepo.findOne({ where: { id: targetMemberId, serverId } });
    if (!target) throw new NotFoundException('Member not found');
    if (target.userId === server.ownerId) throw new ForbiddenException('Cannot ban the server owner');

    // Remove from all server channels
    const serverChannels = await this.channelRepo.find({ where: { serverId } });
    const channelIds = serverChannels.map(ch => ch.id);
    if (channelIds.length) {
      await this.channelMemberRepo
        .createQueryBuilder()
        .delete()
        .where('channelId IN (:...channelIds)', { channelIds })
        .andWhere('userId = :userId', { userId: target.userId })
        .execute();
    }

    // Mark as banned instead of deleting, so they can't rejoin
    target.isBanned = true;
    target.role = 'member';
    await this.serverMemberRepo.save(target);
  }
}

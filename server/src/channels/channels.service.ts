import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Channel } from './entities/channel.entity';
import { ChannelMember } from './entities/channel-member.entity';
import { Category } from './entities/category.entity';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';
import { ServerMember } from '../servers/entities/server-member.entity';

@Injectable()
export class ChannelsService {
  constructor(
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
    @InjectRepository(ChannelMember)
    private readonly memberRepo: Repository<ChannelMember>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(ServerMember)
    private readonly serverMemberRepo: Repository<ServerMember>,
  ) {}

  async getChannels(userId: string): Promise<Channel[]> {
    return this.channelRepo
      .createQueryBuilder('ch')
      .leftJoinAndSelect('ch.members', 'mem')
      .leftJoinAndSelect('mem.user', 'u')
      .where('ch.archived = :archived', { archived: false })
      .andWhere(
        '(ch.type = :pub OR EXISTS (SELECT 1 FROM channel_members cm WHERE cm.channelId = ch.id AND cm.userId = :uid) OR (ch.serverId IS NOT NULL AND EXISTS (SELECT 1 FROM server_members sm WHERE sm.serverId = ch.serverId AND sm.userId = :uid3)))',
        { pub: 'public', uid: userId, uid3: userId },
      )
      .andWhere(
        '(ch.serverId IS NULL OR EXISTS (SELECT 1 FROM server_members sm WHERE sm.serverId = ch.serverId AND sm.userId = :uid2))',
        { uid2: userId },
      )
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM channel_members deny WHERE deny.channelId = ch.id AND deny.userId = :uid4 AND deny.canRead = :denyRead)',
        { uid4: userId, denyRead: false },
      )
      .orderBy('ch.name', 'ASC')
      .getMany();
  }

  async getChannel(channelId: string, userId: string): Promise<Channel> {
    const ch = await this.channelRepo.findOne({
      where: { id: channelId },
      relations: ['members', 'members.user', 'createdBy', 'server'],
    });
    if (!ch) throw new NotFoundException('Channel not found');

    if (ch.serverId) {
      const isServerMember = await this.serverMemberRepo.findOne({
        where: { serverId: ch.serverId, userId },
      });
      if (!isServerMember) {
        throw new ForbiddenException('You are not a member of this server');
      }
    }

    const directMembership = ch.members.find((m) => m.userId === userId);
    if (directMembership && !directMembership.canRead) {
      throw new ForbiddenException('You do not have permission to view this channel');
    }

    if (ch.type === 'private') {
      const isMember = directMembership?.canRead === true;
      if (!isMember) throw new ForbiddenException('You are not a member of this channel');
    }

    return ch;
  }

  async getMyChannels(userId: string): Promise<Channel[]> {
    return this.channelRepo
      .createQueryBuilder('ch')
      .innerJoin('ch.members', 'mem', 'mem.userId = :uid AND mem.canRead = :canRead', { uid: userId, canRead: true })
      .leftJoinAndSelect('ch.members', 'allMem')
      .leftJoinAndSelect('allMem.user', 'u')
      .where('ch.archived = :archived', { archived: false })
      .orderBy('ch.name', 'ASC')
      .getMany();
  }

  async create(dto: CreateChannelDto, userId: string): Promise<Channel> {
    const normName = dto.name
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\-_]/g, '');

    if (!normName) throw new BadRequestException('Invalid channel name');

    const exists = await this.channelRepo
      .createQueryBuilder('ch')
      .where('ch.name = :name', { name: normName })
      .andWhere(dto.serverId ? 'ch.serverId = :serverId' : 'ch.serverId IS NULL', {
        serverId: dto.serverId,
      })
      .getOne();
    if (exists) throw new ConflictException(`Channel #${normName} already exists`);

    if (dto.serverId) {
      const isServerMember = await this.serverMemberRepo.findOne({
        where: { serverId: dto.serverId, userId },
      });
      if (!isServerMember) {
        throw new ForbiddenException('You are not a member of this server');
      }
      if (!['owner', 'admin'].includes(isServerMember.role)) {
        throw new ForbiddenException('Only server owners and admins can create channels');
      }
    }

    const ch = this.channelRepo.create({
      name: normName,
      description: dto.description,
      type: dto.type ?? 'public',
      kind: dto.kind ?? 'text',
      createdById: userId,
      serverId: dto.serverId,
      categoryId: dto.categoryId ?? undefined,
    });
    const saved = await this.channelRepo.save(ch);

    await this.memberRepo.save(
      this.memberRepo.create({
        channelId: saved.id,
        userId,
        role: 'owner',
        canRead: true,
        canWrite: true,
      }),
    );

    return this.getChannel(saved.id, userId);
  }

  async update(channelId: string, dto: UpdateChannelDto, userId: string): Promise<Channel> {
    const ch = await this.getChannel(channelId, userId);
    const mem = ch.members.find((m) => m.userId === userId);
    if (!mem || !['owner', 'admin'].includes(mem.role)) {
      throw new ForbiddenException('Only channel owners/admins can update channel settings');
    }

    if (dto.name) {
      dto.name = dto.name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-_]/g, '');
    }

    Object.assign(ch, dto);
    await this.channelRepo.save(ch);
    return this.getChannel(channelId, userId);
  }

  async join(channelId: string, userId: string): Promise<ChannelMember> {
    const ch = await this.channelRepo.findOne({ where: { id: channelId } });
    if (!ch) throw new NotFoundException('Channel not found');
    if (ch.type === 'private') {
      throw new ForbiddenException('Cannot join a private channel without invitation');
    }

    if (ch.serverId) {
      const isServerMember = await this.serverMemberRepo.findOne({
        where: { serverId: ch.serverId, userId },
      });
      if (!isServerMember) {
        throw new ForbiddenException('Join the server first before joining this channel');
      }
    }

    const existing = await this.memberRepo.findOne({ where: { channelId, userId } });
    if (existing) return existing;

    return this.memberRepo.save(
      this.memberRepo.create({
        channelId,
        userId,
        role: 'member',
        canRead: true,
        canWrite: true,
      }),
    );
  }

  async leave(channelId: string, userId: string): Promise<void> {
    const result = await this.memberRepo.delete({ channelId, userId });
    if (result.affected === 0) throw new NotFoundException('You are not a member');
  }

  async addMember(channelId: string, targetUserId: string, requesterId: string): Promise<ChannelMember> {
    const ch = await this.getChannel(channelId, requesterId);
    const requesterMem = ch.members.find((m) => m.userId === requesterId);
    if (!requesterMem) throw new ForbiddenException('You are not a member');
    if (!['owner', 'admin'].includes(requesterMem.role)) {
      throw new ForbiddenException('Only channel owners and admins can add members');
    }

    const existing = await this.memberRepo.findOne({
      where: { channelId, userId: targetUserId },
    });
    if (existing) throw new ConflictException('User is already a member');

    return this.memberRepo.save(
      this.memberRepo.create({
        channelId,
        userId: targetUserId,
        role: 'member',
        canRead: true,
        canWrite: true,
      }),
    );
  }

  async isMember(channelId: string, userId: string): Promise<boolean> {
    const mem = await this.memberRepo.findOne({ where: { channelId, userId, canRead: true } });
    return !!mem;
  }

  async canWrite(channelId: string, userId: string): Promise<boolean> {
    const mem = await this.memberRepo.findOne({ where: { channelId, userId } });
    return !!mem?.canWrite;
  }

  /* ---- Category CRUD ---- */

  async getCategories(serverId: string, userId?: string): Promise<Category[]> {
    if (userId) {
      const member = await this.serverMemberRepo.findOne({ where: { serverId, userId } });
      if (!member) throw new ForbiddenException('You are not a member of this server');
    }
    return this.categoryRepo.find({
      where: { serverId },
      order: { position: 'ASC' },
      relations: ['channels'],
    });
  }

  async createCategory(serverId: string, name: string, userId: string): Promise<Category> {
    const member = await this.serverMemberRepo.findOne({ where: { serverId, userId } });
    if (!member) throw new ForbiddenException('Not a server member');
    if (!['owner', 'admin'].includes(member.role)) {
      throw new ForbiddenException('Only server owners and admins can create categories');
    }

    const maxPos = await this.categoryRepo
      .createQueryBuilder('cat')
      .select('MAX(cat.position)', 'max')
      .where('cat.serverId = :serverId', { serverId })
      .getRawOne();

    const cat = this.categoryRepo.create({
      name,
      serverId,
      position: (maxPos?.max ?? -1) + 1,
    });
    return this.categoryRepo.save(cat);
  }

  async updateCategory(categoryId: string, data: { name?: string; position?: number }, userId: string): Promise<Category> {
    const cat = await this.categoryRepo.findOne({ where: { id: categoryId } });
    if (!cat) throw new NotFoundException('Category not found');

    const member = await this.serverMemberRepo.findOne({ where: { serverId: cat.serverId, userId } });
    if (!member) throw new ForbiddenException('Not a server member');
    if (!['owner', 'admin'].includes(member.role)) {
      throw new ForbiddenException('Only server owners and admins can update categories');
    }

    if (data.name !== undefined) cat.name = data.name;
    if (data.position !== undefined) cat.position = data.position;
    return this.categoryRepo.save(cat);
  }

  async deleteCategory(categoryId: string, userId: string): Promise<void> {
    const cat = await this.categoryRepo.findOne({ where: { id: categoryId } });
    if (!cat) throw new NotFoundException('Category not found');

    const member = await this.serverMemberRepo.findOne({ where: { serverId: cat.serverId, userId } });
    if (!member) throw new ForbiddenException('Not a server member');
    if (!['owner', 'admin'].includes(member.role)) {
      throw new ForbiddenException('Only server owners and admins can delete categories');
    }

    // Move channels in this category to uncategorized
    await this.channelRepo.update({ categoryId }, { categoryId: undefined as any });
    await this.categoryRepo.remove(cat);
  }
}

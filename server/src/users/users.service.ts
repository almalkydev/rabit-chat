import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, In } from 'typeorm';
import { User } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { Server } from '../servers/entities/server.entity';
import { ServerMember } from '../servers/entities/server-member.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { Conversation } from '../chat/entities/conversation.entity';
import { UnreadState } from '../notifications/entities/unread-state.entity';
import { Friendship } from '../friends/entities/friendship.entity';

/** Tailwind colour pairs assigned randomly to new users. */
const COLOR_PAIRS = [
  { avatarColor: 'bg-blue-100', textColor: 'text-blue-600' },
  { avatarColor: 'bg-pink-100', textColor: 'text-pink-600' },
  { avatarColor: 'bg-emerald-100', textColor: 'text-emerald-600' },
  { avatarColor: 'bg-orange-100', textColor: 'text-orange-600' },
  { avatarColor: 'bg-indigo-100', textColor: 'text-indigo-600' },
  { avatarColor: 'bg-red-100', textColor: 'text-red-600' },
  { avatarColor: 'bg-green-100', textColor: 'text-green-600' },
  { avatarColor: 'bg-purple-100', textColor: 'text-purple-600' },
] as const;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    @InjectRepository(Server)
    private readonly serverRepo: Repository<Server>,
    @InjectRepository(ServerMember)
    private readonly serverMemberRepo: Repository<ServerMember>,
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
    @InjectRepository(ChannelMember)
    private readonly channelMemberRepo: Repository<ChannelMember>,
    @InjectRepository(Conversation)
    private readonly conversationRepo: Repository<Conversation>,
    @InjectRepository(UnreadState)
    private readonly unreadRepo: Repository<UnreadState>,
    @InjectRepository(Friendship)
    private readonly friendshipRepo: Repository<Friendship>,
  ) {}

  /* ──────────── Reads ──────────── */

  async findById(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User "${id}" not found`);
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({
      where: { email },
      select: [
        'id',
        'email',
        'password',
        'name',
        'avatarInitials',
        'avatarColor',
        'textColor',
        'username',
        'bio',
        'phone',
        'status',
        'bannerColor',
        'statusMessage',
        'googleId',
        'authProvider',
        'isSystemAdmin',
      ],
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.repo.findOne({ where: { username } });
  }

  async findAll(excludeUserId?: string): Promise<Partial<User>[]> {
    const where = excludeUserId ? { id: Not(excludeUserId) } : {};
    return this.repo.find({
      where,
      order: { name: 'ASC' },
      select: ['id', 'name', 'username', 'avatarInitials', 'avatarColor',
               'textColor', 'avatarUrl', 'status', 'statusMessage', 'bio'],
    });
  }

  async search(query: string, excludeUserId?: string): Promise<Partial<User>[]> {
    const qb = this.repo
      .createQueryBuilder('user')
      .select(['user.id', 'user.name', 'user.username', 'user.avatarInitials',
               'user.avatarColor', 'user.textColor', 'user.avatarUrl',
               'user.status', 'user.statusMessage', 'user.bio'])
      .where(
        '(user.name LIKE :q OR user.username LIKE :q)',
        { q: `%${query}%` },
      )
      .orderBy('user.name', 'ASC')
      .take(20);

    if (excludeUserId) {
      qb.andWhere('user.id != :uid', { uid: excludeUserId });
    }

    return qb.getMany();
  }

  /* ──────────── Writes ──────────── */

  async create(data: Partial<User>): Promise<User> {
    if (data.email) {
      const dup = await this.repo.findOne({ where: { email: data.email } });
      if (dup) throw new ConflictException('Email already registered');
    }
    if (data.username) {
      const dup = await this.repo.findOne({
        where: { username: data.username },
      });
      if (dup) throw new ConflictException('Username already taken');
    }
    const user = this.repo.create(data);
    return this.repo.save(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);

    if (dto.username && dto.username !== user.username) {
      const dup = await this.findByUsername(dto.username);
      if (dup) throw new ConflictException('Username already taken');
    }

    const patch: Record<string, unknown> = { ...dto };
    if (typeof patch.dndUntil === 'string') {
      patch.dndUntil = new Date(patch.dndUntil);
    }

    Object.assign(user, patch);
    if (dto.name) user.avatarInitials = this.generateInitials(dto.name);

    return this.repo.save(user);
  }

  async setOnlineStatus(id: string, status: 'online' | 'idle' | 'offline'): Promise<void> {
    const update: any = { status };
    if (status === 'offline') update.lastSeen = new Date();
    await this.repo.update(id, update);
  }

  async setGoogleAuth(id: string, googleId: string): Promise<void> {
    await this.repo.update(id, { googleId, authProvider: 'google' });
  }

  async getAdminAnalytics(): Promise<{
    totalUsers: number;
    usersCreatedLast7Days: number;
    usersCreatedLast30Days: number;
    recentUsers: Array<Pick<User, 'id' | 'name' | 'email' | 'username' | 'createdAt'>>;
  }> {
    const now = Date.now();
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const [totalUsers, usersCreatedLast7Days, usersCreatedLast30Days, recentUsers] =
      await Promise.all([
        this.repo.count(),
        this.repo
          .createQueryBuilder('user')
          .where('user.createdAt >= :since', { since: sevenDaysAgo.toISOString() })
          .getCount(),
        this.repo
          .createQueryBuilder('user')
          .where('user.createdAt >= :since', { since: thirtyDaysAgo.toISOString() })
          .getCount(),
        this.repo.find({
          select: ['id', 'name', 'email', 'username', 'createdAt'],
          order: { createdAt: 'DESC' },
          take: 15,
        }),
      ]);

    return {
      totalUsers,
      usersCreatedLast7Days,
      usersCreatedLast30Days,
      recentUsers,
    };
  }

  async deleteUser(targetUserId: string, actorUserId: string): Promise<{ deletedUserId: string }> {
    const target = await this.repo.findOne({
      where: { id: targetUserId },
      select: ['id', 'name', 'email', 'isSystemAdmin'],
    });

    if (!target) {
      throw new NotFoundException(`User "${targetUserId}" not found`);
    }

    if (target.id === actorUserId) {
      throw new ForbiddenException('You cannot delete your own account from analytics');
    }

    if (target.isSystemAdmin) {
      throw new ForbiddenException('System admin accounts cannot be deleted');
    }

    const targetServers = await this.serverRepo.find({
      where: { ownerId: targetUserId },
      select: ['id'],
    });

    const targetChannels = await this.channelRepo.find({
      where: { createdById: targetUserId },
      select: ['id', 'serverId'],
    });

    const targetConversations = await this.conversationRepo
      .createQueryBuilder('conversation')
      .innerJoin('conversation.participants', 'participant', 'participant.id = :userId', { userId: targetUserId })
      .leftJoinAndSelect('conversation.participants', 'allParticipants')
      .getMany();

    const affectedServerIds = targetServers.map((server) => server.id);
    const affectedChannelServerIds = Array.from(new Set(targetChannels.map((channel) => channel.serverId).filter(Boolean) as string[]));

    // Transfer any owned servers to the deleting admin so the account removal does not wipe communities.
    for (const server of targetServers) {
      await this.serverRepo.update(server.id, { ownerId: actorUserId });

      const ownerMember = await this.serverMemberRepo.findOne({ where: { serverId: server.id, userId: actorUserId } });
      if (ownerMember) {
        ownerMember.role = 'owner';
        ownerMember.isBanned = false;
        await this.serverMemberRepo.save(ownerMember);
      } else {
        await this.serverMemberRepo.save(
          this.serverMemberRepo.create({
            serverId: server.id,
            userId: actorUserId,
            role: 'owner',
            isBanned: false,
          }),
        );
      }
    }

    // Transfer created-by ownership on channels so they remain available.
    for (const channel of targetChannels) {
      await this.channelRepo.update(channel.id, { createdById: actorUserId });

      const channelOwner = await this.channelMemberRepo.findOne({ where: { channelId: channel.id, userId: actorUserId } });
      if (channelOwner) {
        channelOwner.role = 'owner';
        channelOwner.canRead = true;
        channelOwner.canWrite = true;
        await this.channelMemberRepo.save(channelOwner);
      } else {
        await this.channelMemberRepo.save(
          this.channelMemberRepo.create({
            channelId: channel.id,
            userId: actorUserId,
            role: 'owner',
            canRead: true,
            canWrite: true,
          }),
        );
      }
    }

    // Remove DMs involving this user and their unread state records before deleting the user row.
    if (targetConversations.length) {
      await this.conversationRepo.delete({ id: In(targetConversations.map((conversation) => conversation.id)) });
    }

    await this.unreadRepo.delete({ userId: targetUserId });
    await this.friendshipRepo
      .createQueryBuilder()
      .delete()
      .where('requesterId = :userId OR addresseeId = :userId', { userId: targetUserId })
      .execute();

    await this.repo.delete(targetUserId);

    // Re-assert ownership/membership in case any cascades or triggers altered the communities during delete.
    for (const serverId of affectedServerIds) {
      await this.serverMemberRepo.upsert(
        { serverId, userId: actorUserId, role: 'owner', isBanned: false },
        ['serverId', 'userId'],
      );
    }

    for (const serverId of affectedChannelServerIds) {
      const channels = await this.channelRepo.find({ where: { serverId }, select: ['id'] });
      for (const channel of channels) {
        await this.channelMemberRepo.upsert(
          { channelId: channel.id, userId: actorUserId, role: 'owner', canRead: true, canWrite: true },
          ['channelId', 'userId'],
        );
      }
    }

    return { deletedUserId: targetUserId };
  }

  /* ──────────── Helpers ──────────── */

  generateInitials(name: string): string {
    return name
      .split(' ')
      .filter(Boolean)
      .map((p) => p.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  getRandomAvatarColors(): { avatarColor: string; textColor: string } {
    return COLOR_PAIRS[Math.floor(Math.random() * COLOR_PAIRS.length)];
  }
}

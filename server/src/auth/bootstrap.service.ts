import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { Server } from '../servers/entities/server.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { ServersService } from '../servers/servers.service';
import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_USERNAME, SANDBOX_SERVER_NAME } from './auth.constants';

const SALT_ROUNDS = 12;
const ADMIN_PASSWORD = '!Zando2005';

@Injectable()
export class SystemBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(SystemBootstrapService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Server)
    private readonly serverRepo: Repository<Server>,
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
    @InjectRepository(ChannelMember)
    private readonly channelMemberRepo: Repository<ChannelMember>,
    private readonly serversService: ServersService,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSystemData();
    } catch (error) {
      if (this.isMissingTableError(error)) {
        this.logger.warn('Detected missing database tables. Synchronizing schema and retrying bootstrap...');
        try {
          await this.dataSource.synchronize();
          await this.ensureSystemData();
          this.logger.log('Database schema synchronized and system defaults bootstrapped successfully');
          return;
        } catch (syncError) {
          this.logger.error('Schema synchronization retry failed', syncError as Error);
        }
      }
      this.logger.error('Failed to bootstrap system defaults', error as Error);
    }
  }

  async joinUserToSandbox(userId: string): Promise<void> {
    const admin = await this.ensureAdminAccount();
    const sandbox = await this.ensureSandboxServer(admin.id);
    await this.serversService.join(sandbox.id, userId);
  }

  private async ensureSystemData(): Promise<void> {
    const admin = await this.ensureAdminAccount();
    const sandbox = await this.ensureSandboxServer(admin.id);
    await this.syncExistingUsersToSandbox(sandbox.id, admin.id);
  }

  private async ensureAdminAccount(): Promise<User> {
    let admin = await this.userRepo.findOne({
      where: { email: ADMIN_EMAIL },
      select: [
        'id',
        'email',
        'password',
        'name',
        'username',
        'avatarInitials',
        'avatarColor',
        'textColor',
        'bio',
        'phone',
        'status',
      ],
    });

    if (!admin) {
      const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
      const username = await this.ensureUniqueUsername(ADMIN_USERNAME);
      admin = this.userRepo.create({
        email: ADMIN_EMAIL,
        password: hashedPassword,
        name: ADMIN_NAME,
        username,
        avatarInitials: 'AA',
        avatarColor: 'bg-zinc-900',
        textColor: 'text-white',
        bio: 'System administrator account',
        phone: '',
        status: 'offline',
      });
      admin = await this.userRepo.save(admin);
      this.logger.log(`Created system admin account (${ADMIN_EMAIL})`);
    } else {
      let changed = false;
      if (admin.name !== ADMIN_NAME) {
        admin.name = ADMIN_NAME;
        changed = true;
      }
      const passwordMatches = await bcrypt.compare(ADMIN_PASSWORD, admin.password);
      if (!passwordMatches) {
        admin.password = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
        changed = true;
      }
      if (admin.username !== ADMIN_USERNAME) {
        admin.username = await this.ensureUniqueUsername(ADMIN_USERNAME);
        changed = true;
      }
      if (changed) {
        admin = await this.userRepo.save(admin);
      }
    }

    return admin;
  }

  private async ensureSandboxServer(ownerId: string): Promise<Server> {
    let server = await this.serverRepo.findOne({
      where: { name: SANDBOX_SERVER_NAME, ownerId },
    });

    if (!server) {
      server = await this.serversService.create(
        {
          name: SANDBOX_SERVER_NAME,
          isPublic: true,
        },
        ownerId,
      );
      this.logger.log(`Created sandbox server (${SANDBOX_SERVER_NAME})`);
    }

    await this.ensureSandboxChannels(server.id, ownerId);
    return server;
  }

  private async syncExistingUsersToSandbox(serverId: string, adminId: string): Promise<void> {
    const users = await this.userRepo.find({ select: ['id'] });
    let joinedCount = 0;

    for (const user of users) {
      if (user.id === adminId) continue;
      await this.serversService.join(serverId, user.id);
      joinedCount += 1;
    }

    if (joinedCount > 0) {
      this.logger.log(`Synced ${joinedCount} existing user(s) to sandbox server`);
    }
  }

  private async ensureSandboxChannels(serverId: string, ownerId: string): Promise<void> {
    const templates: Array<Pick<Channel, 'name' | 'description' | 'type' | 'kind'>> = [
      {
        name: 'getting-started',
        description: 'Safe channel for trying onboarding and first messages.',
        type: 'public',
        kind: 'text',
      },
      {
        name: 'feature-lab',
        description: 'Try mentions, uploads, reactions, and message editing here.',
        type: 'public',
        kind: 'text',
      },
      {
        name: 'voice-lounge',
        description: 'Test voice channel behavior safely.',
        type: 'public',
        kind: 'voice',
      },
    ];

    for (const template of templates) {
      let channel = await this.channelRepo.findOne({
        where: { serverId, name: template.name },
      });

      if (!channel) {
        channel = await this.channelRepo.save(
          this.channelRepo.create({
            ...template,
            serverId,
            createdById: ownerId,
          }),
        );

        await this.channelMemberRepo.save(
          this.channelMemberRepo.create({
            channelId: channel.id,
            userId: ownerId,
            role: 'owner',
            canRead: true,
            canWrite: true,
          }),
        );
      }
    }
  }

  private async ensureUniqueUsername(baseUsername: string): Promise<string> {
    const normalized = baseUsername.startsWith('@') ? baseUsername : `@${baseUsername}`;

    let candidate = normalized;
    let suffix = 1;

    while (await this.userRepo.findOne({ where: { username: candidate } })) {
      suffix += 1;
      candidate = `${normalized}${suffix}`;
    }

    return candidate;
  }

  private isMissingTableError(error: unknown): boolean {
    const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
    return message.includes('no such table') || message.includes('relation') && message.includes('does not exist');
  }
}

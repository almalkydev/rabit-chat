import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, Not } from 'typeorm';
import { User } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';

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

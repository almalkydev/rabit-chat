import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  /** Register a new user and return a signed JWT. */
  async register(
    dto: RegisterDto,
  ): Promise<{ user: Omit<User, 'password'>; token: string }> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) throw new ConflictException('Email already registered');

    const hashedPassword = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const initials = this.usersService.generateInitials(dto.name);
    const colors = this.usersService.getRandomAvatarColors();
    const username =
      dto.username ||
      `@${dto.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    const user = await this.usersService.create({
      email: dto.email,
      password: hashedPassword,
      name: dto.name,
      avatarInitials: initials,
      avatarColor: colors.avatarColor,
      textColor: colors.textColor,
      username,
      bio: dto.bio || `Hello, I'm ${dto.name}!`,
      phone: dto.phone || '',
      status: 'online',
    });

    const token = this.signToken(user);
    const { password: _, ...safe } = user as User & { password: string };
    return { user: safe, token };
  }

  /** Verify credentials and return a signed JWT. */
  async login(
    dto: LoginDto,
  ): Promise<{ user: Omit<User, 'password'>; token: string }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid email or password');

    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) throw new UnauthorizedException('Invalid email or password');

    await this.usersService.setOnlineStatus(user.id, 'online');

    const token = this.signToken(user);
    const { password: _, ...safe } = user;
    return { user: safe, token };
  }

  /** Return the authenticated user's full profile. */
  async getProfile(userId: string): Promise<User> {
    return this.usersService.findById(userId);
  }

  private signToken(user: User): string {
    return this.jwtService.sign({ sub: user.id, email: user.email });
  }
}

import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';
import { SystemBootstrapService } from './bootstrap.service';
import { ADMIN_EMAIL } from './auth.constants';

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly systemBootstrapService: SystemBootstrapService,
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

    await this.systemBootstrapService.joinUserToSandbox(user.id);

    const token = this.signToken(user);
    return { user: this.withAdminFlag(user), token };
  }

  /** Verify credentials and return a signed JWT. */
  async login(
    dto: LoginDto,
  ): Promise<{ user: Omit<User, 'password'>; token: string }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid email or password');

    if (!user.password) {
      throw new UnauthorizedException('This account does not use a password sign-in. Use Google sign-in instead.');
    }

    let ok = false;
    try {
      ok = await bcrypt.compare(dto.password, user.password);
    } catch {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!ok) throw new UnauthorizedException('Invalid email or password');

    await this.usersService.setOnlineStatus(user.id, 'online');

    const token = this.signToken(user);
    return { user: this.withAdminFlag(user), token };
  }

  async googleAuth(idToken: string): Promise<{ user: Omit<User, 'password'>; token: string }> {
    const clientIdRaw = this.configService.get<string>('GOOGLE_CLIENT_ID', '').trim();
    if (!clientIdRaw) {
      throw new BadRequestException('Google auth is not configured on the server');
    }
    if (!idToken) {
      throw new BadRequestException('Google id token is required');
    }

    const audiences = clientIdRaw.split(',').map((v) => v.trim()).filter(Boolean);
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: audiences,
    });
    const payload = ticket.getPayload();

    if (!payload?.email || !payload.sub) {
      throw new UnauthorizedException('Invalid Google token payload');
    }
    if (!payload.email_verified) {
      throw new UnauthorizedException('Google email is not verified');
    }

    const email = payload.email.toLowerCase();
    const displayName = (payload.name || payload.given_name || email.split('@')[0] || 'User').trim();
    const googlePicture = payload.picture || undefined;

    let user = await this.usersService.findByEmail(email);

    if (!user) {
      const initials = this.usersService.generateInitials(displayName);
      const colors = this.usersService.getRandomAvatarColors();
      const username = await this.getUniqueUsername(`@${displayName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`);
      const randomPassword = randomBytes(24).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, SALT_ROUNDS);

      user = await this.usersService.create({
        email,
        password: hashedPassword,
        name: displayName,
        username,
        avatarInitials: initials,
        avatarColor: colors.avatarColor,
        textColor: colors.textColor,
        avatarUrl: googlePicture,
        bio: `Hello, I'm ${displayName}!`,
        phone: '',
        status: 'online',
      });

      await this.systemBootstrapService.joinUserToSandbox(user.id);
    } else {
      // Existing account: gently update profile fields from Google.
      await this.usersService.update(user.id, {
        name: user.name || displayName,
        avatarUrl: user.avatarUrl || googlePicture,
      });
      user = await this.usersService.findById(user.id);
    }

    await this.usersService.setOnlineStatus(user.id, 'online');

    const token = this.signToken(user);
    return { user: this.withAdminFlag(user), token };
  }

  /** Return the authenticated user's full profile. */
  async getProfile(userId: string): Promise<User & { isSystemAdmin: boolean }> {
    const user = await this.usersService.findById(userId);
    return this.withAdminFlag(user);
  }

  private signToken(user: User): string {
    return this.jwtService.sign({ sub: user.id, email: user.email });
  }

  private withAdminFlag(user: User): User & { isSystemAdmin: boolean } {
    return {
      ...user,
      isSystemAdmin: user.email === ADMIN_EMAIL,
    };
  }

  private async getUniqueUsername(base: string): Promise<string> {
    const normalized = base.startsWith('@') ? base : `@${base}`;
    let candidate = normalized;
    let suffix = 1;
    while (await this.usersService.findByUsername(candidate)) {
      suffix += 1;
      candidate = `${normalized}${suffix}`;
    }
    return candidate;
  }
}

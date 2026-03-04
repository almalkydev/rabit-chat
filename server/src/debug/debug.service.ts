import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { Conversation } from '../chat/entities/conversation.entity';
import { Message } from '../chat/entities/message.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { Reaction } from '../chat/entities/reaction.entity';
import { AuthService } from '../auth/auth.service';

const SALT_ROUNDS = 12;
const DEBUG_PASSWORD = 'Password1';

export interface DebugAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  username: string;
  avatarInitials: string;
  avatarColor: string;
  textColor: string;
}

const SEED_ACCOUNTS = [
  {
    email: 'alice@test.com',
    name: 'Alice Johnson',
    username: '@alice',
    bio: 'Hey there! I\'m Alice — a frontend dev.',
    avatarColor: '#6366F1',
    textColor: '#FFFFFF',
  },
  {
    email: 'bob@test.com',
    name: 'Bob Smith',
    username: '@bob',
    bio: 'Bob here. Backend engineer. Coffee addict.',
    avatarColor: '#10B981',
    textColor: '#FFFFFF',
  },
  {
    email: 'carol@test.com',
    name: 'Carol Williams',
    username: '@carol',
    bio: 'Full-stack developer & open source contributor.',
    avatarColor: '#F59E0B',
    textColor: '#1F2937',
  },
  {
    email: 'dave@test.com',
    name: 'Dave Brown',
    username: '@dave',
    bio: 'DevOps guru. Infrastructure is my playground.',
    avatarColor: '#EF4444',
    textColor: '#FFFFFF',
  },
  {
    email: 'eve@test.com',
    name: 'Eve Davis',
    username: '@eve',
    bio: 'Product designer who codes. Pixel-perfect or nothing.',
    avatarColor: '#EC4899',
    textColor: '#FFFFFF',
  },
];

const CHANNEL_SEEDS = [
  {
    name: 'general',
    description: 'Company-wide announcements and work-based matters',
    type: 'public' as const,
    topic: 'Welcome to the team! 🎉',
    messages: [
      { sender: 0, text: 'Welcome to #general everyone! 👋' },
      { sender: 1, text: 'Hey team! Excited to kick things off here.' },
      { sender: 2, text: 'Great to be here! What are we building first?' },
      { sender: 0, text: 'We\'re starting with the messaging platform. Sprint 1 begins Monday!' },
      { sender: 3, text: 'CI/CD pipeline is ready to go. Let\'s ship it! 🚀' },
      { sender: 4, text: 'Design specs are in Figma. Check the #design channel for details.' },
    ],
  },
  {
    name: 'random',
    description: 'Non-work banter and water cooler conversation',
    type: 'public' as const,
    topic: 'Fun stuff only 🎲',
    messages: [
      { sender: 2, text: 'Anyone tried that new coffee place on 5th?' },
      { sender: 1, text: 'Yes! The cold brew is amazing ☕' },
      { sender: 4, text: 'Adding it to my list. Thanks!' },
      { sender: 3, text: 'I prefer tea, but the pastries looked good 🍰' },
    ],
  },
  {
    name: 'engineering',
    description: 'Technical discussions, code reviews, and architecture decisions',
    type: 'public' as const,
    topic: 'Keep it technical 🔧',
    messages: [
      { sender: 1, text: 'Just pushed the WebSocket implementation. PR #42 is ready for review.' },
      { sender: 0, text: 'Looking at it now. The event handling looks clean.' },
      { sender: 2, text: 'Should we add rate limiting to the socket events too?' },
      { sender: 1, text: 'Good idea. I\'ll add it in a follow-up PR.' },
      { sender: 3, text: 'FYI — staging env is updated with the latest build.' },
    ],
  },
  {
    name: 'design',
    description: 'Design discussions, mockups, and UI/UX feedback',
    type: 'public' as const,
    topic: 'Pixels matter ✨',
    messages: [
      { sender: 4, text: 'New mockups for the channel sidebar are up in Figma!' },
      { sender: 0, text: 'Love the dark theme option. The contrast is perfect.' },
      { sender: 4, text: 'Thanks! I used oklch for better color consistency.' },
    ],
  },
  {
    name: 'project-alpha',
    description: 'Private discussion for Project Alpha team',
    type: 'private' as const,
    topic: 'Confidential 🔒',
    messages: [
      { sender: 0, text: 'This is the private channel for Project Alpha.' },
      { sender: 1, text: 'Got it. I\'ll keep all sensitive discussions here.' },
    ],
  },
];

const DM_CONVERSATIONS: {
  between: [number, number];
  messages: { sender: number; text: string }[];
}[] = [
  {
    between: [0, 1],
    messages: [
      { sender: 0, text: 'Hey Bob! Did you finish the API refactor?' },
      { sender: 1, text: 'Almost done — just fixing the auth middleware.' },
      { sender: 0, text: 'Nice. Let me know when it\'s merged, I\'ll update the frontend.' },
      { sender: 1, text: 'Will do. Probably within the hour.' },
      { sender: 0, text: 'Perfect. I\'ll start on the WebSocket integration while I wait.' },
      { sender: 1, text: 'Sounds like a plan 👍' },
    ],
  },
  {
    between: [0, 2],
    messages: [
      { sender: 2, text: 'Alice, have you looked at the new design specs?' },
      { sender: 0, text: 'Yes! The dark mode mockups look amazing.' },
      { sender: 2, text: 'Thanks! I spent all weekend on them 😅' },
      { sender: 0, text: 'It shows. The contrast ratios are spot on.' },
    ],
  },
  {
    between: [1, 2],
    messages: [
      { sender: 1, text: 'Carol, can you review my PR? It\'s the rate limiter module.' },
      { sender: 2, text: 'Sure, I\'ll take a look after standup.' },
      { sender: 1, text: 'Great, no rush. Just want a second pair of eyes.' },
    ],
  },
  {
    between: [0, 3],
    messages: [
      { sender: 3, text: 'The CI pipeline is updated. Deploys should be faster now.' },
      { sender: 0, text: 'Awesome, Dave! How much faster are we talking?' },
      { sender: 3, text: 'Shaved off about 3 minutes by caching node_modules.' },
      { sender: 0, text: 'That\'s huge for our workflow. Thanks!' },
    ],
  },
  {
    between: [0, 4],
    messages: [
      { sender: 4, text: 'Hey Alice! I finished the mobile responsive designs.' },
      { sender: 0, text: 'Oh great! Can you drop them in Figma?' },
      { sender: 4, text: 'Already done ✨ Check the "Mobile v2" page.' },
      { sender: 0, text: 'Looking now... These are beautiful, Eve!' },
    ],
  },
];

const EMOJI_REACTIONS = ['👍', '❤️', '😂', '🎉', '🔥', '👀', '💯', '🚀'];

@Injectable()
export class DebugService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Conversation)
    private readonly convRepo: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly msgRepo: Repository<Message>,
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
    @InjectRepository(ChannelMember)
    private readonly memberRepo: Repository<ChannelMember>,
    @InjectRepository(Reaction)
    private readonly reactionRepo: Repository<Reaction>,
    private readonly authService: AuthService,
  ) {}

  async seed(): Promise<{ accounts: DebugAccount[] }> {
    const hashedPassword = await bcrypt.hash(DEBUG_PASSWORD, SALT_ROUNDS);
    const users: User[] = [];

    // Upsert users
    for (const acct of SEED_ACCOUNTS) {
      let user = await this.userRepo.findOne({ where: { email: acct.email } });
      if (!user) {
        const initials = acct.name
          .split(' ')
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        user = this.userRepo.create({
          email: acct.email,
          password: hashedPassword,
          name: acct.name,
          username: acct.username,
          avatarInitials: initials,
          avatarColor: acct.avatarColor,
          textColor: acct.textColor,
          bio: acct.bio,
          phone: '',
          status: 'offline',
        });
        user = await this.userRepo.save(user);
      }
      users.push(user);
    }

    // Seed channels
    for (const template of CHANNEL_SEEDS) {
      let channel = await this.channelRepo.findOne({ where: { name: template.name } });
      if (!channel) {
        channel = this.channelRepo.create({
          name: template.name,
          description: template.description,
          type: template.type,
          topic: template.topic,
          createdById: users[0].id,
        });
        channel = await this.channelRepo.save(channel);

        // Add all users as members (for public) or first 3 for private
        const membersToAdd = template.type === 'private' ? users.slice(0, 2) : users;
        for (let i = 0; i < membersToAdd.length; i++) {
          const member = this.memberRepo.create({
            channelId: channel.id,
            userId: membersToAdd[i].id,
            role: i === 0 ? 'owner' : 'member',
          });
          await this.memberRepo.save(member);
        }

        // Add messages
        const baseTime = Date.now() - template.messages.length * 120_000;
        for (let k = 0; k < template.messages.length; k++) {
          const tmpl = template.messages[k];
          const msg = this.msgRepo.create({
            channelId: channel.id,
            senderId: users[tmpl.sender].id,
            text: tmpl.text,
            createdAt: new Date(baseTime + k * 120_000),
          });
          const saved = await this.msgRepo.save(msg);

          // Add some random reactions to ~40% of messages
          if (Math.random() < 0.4) {
            const numReactions = Math.floor(Math.random() * 3) + 1;
            for (let r = 0; r < numReactions; r++) {
              const reactUser = users[Math.floor(Math.random() * users.length)];
              const emoji = EMOJI_REACTIONS[Math.floor(Math.random() * EMOJI_REACTIONS.length)];
              try {
                const reaction = this.reactionRepo.create({
                  messageId: saved.id,
                  userId: reactUser.id,
                  emoji,
                });
                await this.reactionRepo.save(reaction);
              } catch {
                // ignore duplicate reactions
              }
            }
          }
        }
      }
    }

    // Seed DM conversations
    for (const template of DM_CONVERSATIONS) {
      const [i, j] = template.between;
      const userA = users[i];
      const userB = users[j];

      const existing = await this.convRepo
        .createQueryBuilder('c')
        .innerJoin('c.participants', 'p1', 'p1.id = :a', { a: userA.id })
        .innerJoin('c.participants', 'p2', 'p2.id = :b', { b: userB.id })
        .leftJoinAndSelect('c.participants', 'all')
        .getMany();

      const directConv = existing.find((c) => c.participants.length === 2);
      if (directConv) continue;

      const conv = this.convRepo.create({ participants: [userA, userB] });
      const savedConv = await this.convRepo.save(conv);

      const baseTime = Date.now() - template.messages.length * 60_000;
      for (let k = 0; k < template.messages.length; k++) {
        const tmpl = template.messages[k];
        const msg = this.msgRepo.create({
          conversationId: savedConv.id,
          senderId: users[tmpl.sender].id,
          text: tmpl.text,
          createdAt: new Date(baseTime + k * 60_000),
        });
        await this.msgRepo.save(msg);
      }

      savedConv.updatedAt = new Date(baseTime + (template.messages.length - 1) * 60_000);
      await this.convRepo.save(savedConv);
    }

    const accounts: DebugAccount[] = users.map((u, idx) => ({
      id: u.id,
      email: SEED_ACCOUNTS[idx].email,
      password: DEBUG_PASSWORD,
      name: u.name,
      username: u.username,
      avatarInitials: u.avatarInitials,
      avatarColor: u.avatarColor,
      textColor: u.textColor,
    }));

    return { accounts };
  }

  async quickLogin(email: string): Promise<{ user: Omit<User, 'password'>; token: string }> {
    return this.authService.login({ email, password: DEBUG_PASSWORD });
  }
}

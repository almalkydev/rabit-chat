import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Reaction } from './entities/reaction.entity';
import { User } from '../users/entities/user.entity';
import { ChannelsService } from '../channels/channels.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { FriendsService } from '../friends/friends.service';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversation)
    private readonly convRepo: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly msgRepo: Repository<Message>,
    @InjectRepository(Reaction)
    private readonly reactionRepo: Repository<Reaction>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly channelsService: ChannelsService,
    private readonly notificationsService: NotificationsService,
    private readonly friendsService: FriendsService,
  ) {}

  private normalizeText(text?: string): string | undefined {
    if (!text) return undefined;
    const cleaned = text.replace(/\r\n/g, '\n').trim();
    if (!cleaned) return undefined;
    if (cleaned.length > 8000) {
      throw new BadRequestException('Message is too long');
    }
    return cleaned;
  }

  private extractMentions(text?: string): string[] {
    if (!text) return [];
    const mentions = new Set<string>();
    const regex = /(^|\s)@([a-zA-Z0-9_.-]{2,32})/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      mentions.add(match[2].toLowerCase());
    }
    return Array.from(mentions);
  }

  async getConversations(userId: string) {
    const conversations = await this.convRepo
      .createQueryBuilder('c')
      .innerJoin('c.participants', 'me', 'me.id = :userId', { userId })
      .leftJoinAndSelect('c.participants', 'p')
      .orderBy('c.updatedAt', 'DESC')
      .getMany();

    const unreadMap = await this.notificationsService.getUnreadMap(userId);

    // Batch-load last message per conversation in a single query (avoids N+1)
    const convIds = conversations.map((c) => c.id);
    const lastMessages: Record<string, Message> = {};
    if (convIds.length) {
      const lastMsgs = await this.msgRepo
        .createQueryBuilder('m')
        .leftJoinAndSelect('m.sender', 'sender')
        .where('m.conversationId IN (:...convIds)', { convIds })
        .andWhere('m.deleted = :deleted', { deleted: false })
        .orderBy('m.createdAt', 'DESC')
        .getMany();

      // Group by conversationId, keep only the first (newest) per conversation
      for (const msg of lastMsgs) {
        if (msg.conversationId && !lastMessages[msg.conversationId]) {
          lastMessages[msg.conversationId] = msg;
        }
      }
    }

    return conversations.map((conv) => {
      const last = lastMessages[conv.id] ?? null;
      return {
        id: conv.id,
        participants: conv.participants,
        lastMessage: last
          ? {
              id: last.id,
              text:
                last.text ||
                (last.fileName
                  ? `📎 ${last.fileName}`
                  : last.imageUrl
                    ? '📷 Photo'
                    : ''),
              senderId: last.senderId,
              senderName: last.sender?.name,
              createdAt: last.createdAt,
            }
          : null,
        unreadCount: unreadMap[`conversation:${conv.id}`] || 0,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
      };
    });
  }

  async getConversation(conversationId: string, userId: string): Promise<Conversation> {
    const conv = await this.convRepo.findOne({
      where: { id: conversationId },
      relations: ['participants'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');

    const isMember = conv.participants.some((p) => p.id === userId);
    if (!isMember) throw new ForbiddenException('You are not a participant');

    return conv;
  }

  async createConversation(dto: CreateConversationDto, userId: string): Promise<Conversation> {
    const allIds = [...new Set([userId, ...dto.participantIds])];

    // Block check for DMs (2 participants)
    if (allIds.length === 2) {
      const otherId = allIds.find((id) => id !== userId)!;
      const blocked = await this.friendsService.isBlockedEitherWay(userId, otherId);
      if (blocked) throw new ForbiddenException('Cannot start a conversation with this user');

      const existing = await this.findDirectConversation(allIds[0], allIds[1]);
      if (existing) return existing;
    }

    const users = await this.userRepo.find({ where: { id: In(allIds) } });
    if (users.length !== allIds.length)
      throw new BadRequestException('One or more participants not found');

    const conv = this.convRepo.create({ participants: users });
    return this.convRepo.save(conv);
  }

  private async findDirectConversation(a: string, b: string): Promise<Conversation | null> {
    const convs = await this.convRepo
      .createQueryBuilder('c')
      .innerJoin('c.participants', 'p1', 'p1.id = :a', { a })
      .innerJoin('c.participants', 'p2', 'p2.id = :b', { b })
      .leftJoinAndSelect('c.participants', 'all')
      .getMany();

    return convs.find((c) => c.participants.length === 2) ?? null;
  }

  async getMessages(
    conversationId: string,
    userId: string,
    limit = 50,
    offset = 0,
  ): Promise<Message[]> {
    await this.getConversation(conversationId, userId);
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    return this.msgRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.sender', 'sender')
      .leftJoinAndSelect('m.reactions', 'reactions')
      .leftJoinAndSelect('reactions.user', 'ruser')
      .leftJoinAndSelect('m.replyTo', 'replyTo')
      .leftJoinAndSelect('replyTo.sender', 'replyToSender')
      .where('m.conversationId = :conversationId', { conversationId })
      .andWhere('m.deleted = :deleted', { deleted: false })
      .andWhere('m.parentId IS NULL')
      .orderBy('m.createdAt', 'ASC')
      .take(safeLimit)
      .skip(safeOffset)
      .getMany();
  }

  async getChannelMessages(
    channelId: string,
    userId: string,
    limit = 50,
    offset = 0,
  ): Promise<Message[]> {
    await this.channelsService.getChannel(channelId, userId);
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const msgs = await this.msgRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.sender', 'sender')
      .leftJoinAndSelect('m.reactions', 'reactions')
      .leftJoinAndSelect('reactions.user', 'ruser')
      .leftJoinAndSelect('m.replyTo', 'replyTo')
      .leftJoinAndSelect('replyTo.sender', 'replyToSender')
      .where('m.channelId = :channelId', { channelId })
      .andWhere('m.deleted = :deleted', { deleted: false })
      .andWhere('m.parentId IS NULL')
      .orderBy('m.createdAt', 'ASC')
      .take(safeLimit)
      .skip(safeOffset)
      .getMany();

    const parentIds = msgs.map((m) => m.id);
    if (parentIds.length) {
      const rawCounts = await this.msgRepo
        .createQueryBuilder('m')
        .select('m.parentId', 'parentId')
        .addSelect('COUNT(m.id)', 'count')
        .where('m.parentId IN (:...parentIds)', { parentIds })
        .andWhere('m.deleted = :deleted', { deleted: false })
        .groupBy('m.parentId')
        .getRawMany<{ parentId: string; count: string }>();

      const countMap = new Map(rawCounts.map((r) => [r.parentId, Number(r.count)]));
      msgs.forEach((msg) => {
        msg.replyCount = countMap.get(msg.id) || 0;
      });
    }

    return msgs;
  }

  async createMessage(dto: CreateMessageDto, senderId: string): Promise<Message> {
    const normalizedText = this.normalizeText(dto.text);
    if (!normalizedText && !dto.imageUrl && !dto.fileUrl) {
      throw new BadRequestException('Message must have text, image, or file content');
    }

    if (dto.conversationId && dto.channelId) {
      throw new BadRequestException('Message cannot belong to both conversation and channel');
    }

    let recipients: User[] = [];

    if (dto.conversationId) {
      const conversation = await this.getConversation(dto.conversationId, senderId);
      recipients = conversation.participants.filter((p) => p.id !== senderId);

      // Block check for DMs
      if (recipients.length === 1) {
        const blocked = await this.friendsService.isBlockedEitherWay(senderId, recipients[0].id);
        if (blocked) throw new ForbiddenException('Cannot send messages to this user');
      }
    } else if (dto.channelId) {
      const isMember = await this.channelsService.isMember(dto.channelId, senderId);
      const canWrite = await this.channelsService.canWrite(dto.channelId, senderId);
      if (!isMember) throw new ForbiddenException('You must join this channel first');
      if (!canWrite) throw new ForbiddenException('You do not have write permission in this channel');

      const channel = await this.channelsService.getChannel(dto.channelId, senderId);
      recipients = channel.members
        .map((m: { user: User }) => m.user)
        .filter((u: User) => u.id !== senderId);
    } else {
      throw new BadRequestException('Message must belong to a conversation or channel');
    }

    const msg = this.msgRepo.create({
      conversationId: dto.conversationId || undefined,
      channelId: dto.channelId || undefined,
      senderId,
      text: normalizedText,
      imageUrl: dto.imageUrl,
      fileName: dto.fileName,
      fileSize: dto.fileSize,
      fileUrl: dto.fileUrl,
      fileThumbnail: dto.fileThumbnail,
      parentId: dto.parentId || undefined,
      replyToId: dto.replyToId || undefined,
    });

    const saved = await this.msgRepo.save(msg);

    if (dto.parentId) {
      await this.msgRepo.increment({ id: dto.parentId }, 'replyCount', 1);
    }

    if (dto.conversationId) {
      await this.convRepo.update(dto.conversationId, { updatedAt: new Date() });
    }

    const mentions = this.extractMentions(normalizedText);
    const mentionedUsers = mentions.length
      ? await this.userRepo.find({ where: { username: In(mentions) } })
      : [];
    const mentionedUserIds = new Set(mentionedUsers.map((u) => u.id));

    for (const recipient of recipients) {
      await this.notificationsService.incrementUnread(
        recipient.id,
        dto.channelId ? 'channel' : 'conversation',
        dto.channelId || dto.conversationId!,
      );

      await this.notificationsService.createNotification({
        userId: recipient.id,
        type: mentionedUserIds.has(recipient.id) ? 'mention' : 'message',
        messageId: saved.id,
        conversationId: dto.conversationId,
        channelId: dto.channelId,
        preview: normalizedText?.slice(0, 240),
      });
    }

    const withRelations = await this.msgRepo.findOneOrFail({
      where: { id: saved.id },
      relations: ['sender', 'reactions', 'reactions.user', 'replyTo', 'replyTo.sender'],
    });

    (withRelations as any).mentionedUserIds = Array.from(mentionedUserIds);
    (withRelations as any).recipientUserIds = recipients.map((r) => r.id);

    return withRelations;
  }

  async getThread(parentId: string, userId: string): Promise<{ parent: Message; replies: Message[] }> {
    const parent = await this.msgRepo.findOne({
      where: { id: parentId },
      relations: ['sender', 'reactions', 'reactions.user'],
    });
    if (!parent) throw new NotFoundException('Message not found');

    if (parent.conversationId) {
      await this.getConversation(parent.conversationId, userId);
    } else if (parent.channelId) {
      await this.channelsService.getChannel(parent.channelId, userId);
    }

    const replies = await this.msgRepo.find({
      where: { parentId, deleted: false },
      relations: ['sender', 'reactions', 'reactions.user'],
      order: { createdAt: 'ASC' },
    });

    return { parent, replies };
  }

  async editMessage(messageId: string, userId: string, text: string): Promise<Message> {
    const msg = await this.msgRepo.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== userId) throw new ForbiddenException('You can only edit your own messages');
    if (msg.deleted) throw new BadRequestException('Cannot edit a deleted message');

    msg.text = this.normalizeText(text);
    msg.edited = true;
    msg.editedAt = new Date();
    await this.msgRepo.save(msg);

    return this.msgRepo.findOneOrFail({
      where: { id: messageId },
      relations: ['sender', 'reactions', 'reactions.user'],
    });
  }

  async deleteMessage(messageId: string, userId: string): Promise<Message> {
    const msg = await this.msgRepo.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== userId) throw new ForbiddenException('You can only delete your own messages');

    msg.deleted = true;
    msg.text = undefined;
    msg.imageUrl = undefined;
    msg.fileUrl = undefined;
    msg.fileName = undefined;
    await this.msgRepo.save(msg);

    return this.msgRepo.findOneOrFail({
      where: { id: messageId },
      relations: ['sender', 'reactions', 'reactions.user'],
    });
  }

  async getMessageById(messageId: string): Promise<Message> {
    const message = await this.msgRepo.findOne({
      where: { id: messageId },
      relations: ['sender', 'reactions', 'reactions.user'],
    });
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }

  async addReaction(messageId: string, userId: string, emoji: string): Promise<Reaction> {
    const cleanEmoji = (emoji || '').trim();
    if (!cleanEmoji || cleanEmoji.length > 16) {
      throw new BadRequestException('Invalid emoji');
    }

    const msg = await this.msgRepo.findOne({ where: { id: messageId } });
    if (!msg) throw new NotFoundException('Message not found');

    if (msg.conversationId) {
      await this.getConversation(msg.conversationId, userId);
    } else if (msg.channelId) {
      const isMember = await this.channelsService.isMember(msg.channelId, userId);
      if (!isMember) throw new ForbiddenException('You are not allowed to react in this channel');
    }

    const existing = await this.reactionRepo.findOne({
      where: { messageId, userId, emoji: cleanEmoji },
    });
    if (existing) {
      return this.reactionRepo.findOneOrFail({
        where: { id: existing.id },
        relations: ['user'],
      });
    }

    const reaction = this.reactionRepo.create({ messageId, userId, emoji: cleanEmoji });
    const saved = await this.reactionRepo.save(reaction);
    return this.reactionRepo.findOneOrFail({ where: { id: saved.id }, relations: ['user'] });
  }

  async removeReaction(messageId: string, userId: string, emoji: string): Promise<void> {
    const msg = await this.msgRepo.findOne({ where: { id: messageId } });
    if (!msg) throw new NotFoundException('Message not found');

    if (msg.conversationId) {
      await this.getConversation(msg.conversationId, userId);
    } else if (msg.channelId) {
      const isMember = await this.channelsService.isMember(msg.channelId, userId);
      if (!isMember) throw new ForbiddenException('You are not allowed to remove reactions here');
    }

    await this.reactionRepo.delete({ messageId, userId, emoji: emoji.trim() });
  }

  async getReactions(messageId: string): Promise<Reaction[]> {
    return this.reactionRepo.find({
      where: { messageId },
      relations: ['user'],
    });
  }

  async searchMessages(
    userId: string,
    query: string,
    channelId?: string,
    limit = 30,
  ): Promise<Message[]> {
    const q = query?.trim();
    if (!q) return [];

    const escapedQ = q.replace(/%/g, '\\%').replace(/_/g, '\\_');

    const myChannels = await this.channelsService.getMyChannels(userId);
    const channelIds = myChannels.map((c: { id: string }) => c.id);

    const myConversations = await this.getConversations(userId);
    const conversationIds = myConversations.map((c) => c.id);

    const qb = this.msgRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.sender', 'sender')
      .where('m.deleted = :deleted', { deleted: false })
      .andWhere("m.text LIKE :q ESCAPE '\\'", { q: `%${escapedQ}%` })
      .orderBy('m.createdAt', 'DESC')
      .take(Math.min(limit, 100));

    if (channelId) {
      if (!channelIds.includes(channelId)) {
        throw new ForbiddenException('No access to this channel');
      }
      qb.andWhere('m.channelId = :channelId', { channelId });
    } else {
      if (!channelIds.length && !conversationIds.length) return [];
      const whereParts: string[] = [];
      if (channelIds.length) whereParts.push('m.channelId IN (:...channelIds)');
      if (conversationIds.length) whereParts.push('m.conversationId IN (:...conversationIds)');
      qb.andWhere(`(${whereParts.join(' OR ')})`, { channelIds, conversationIds });
    }

    return qb.getMany();
  }

  async getSharedMedia(conversationId: string, userId: string): Promise<Message[]> {
    await this.getConversation(conversationId, userId);
    return this.msgRepo
      .createQueryBuilder('m')
      .where('m.conversationId = :cid', { cid: conversationId })
      .andWhere('m.imageUrl IS NOT NULL')
      .andWhere('m.deleted = :deleted', { deleted: false })
      .orderBy('m.createdAt', 'DESC')
      .getMany();
  }

  async getSharedFiles(conversationId: string, userId: string): Promise<Message[]> {
    await this.getConversation(conversationId, userId);
    return this.msgRepo
      .createQueryBuilder('m')
      .where('m.conversationId = :cid', { cid: conversationId })
      .andWhere('m.fileUrl IS NOT NULL')
      .andWhere('m.deleted = :deleted', { deleted: false })
      .orderBy('m.createdAt', 'DESC')
      .getMany();
  }

  /* ── Pin/Unpin Messages ── */

  async pinMessage(messageId: string, userId: string): Promise<Message> {
    const msg = await this.msgRepo.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });
    if (!msg) throw new NotFoundException('Message not found');

    // Verify user has access to the message's channel/conversation
    if (msg.conversationId) {
      await this.getConversation(msg.conversationId, userId);
    } else if (msg.channelId) {
      const isMember = await this.channelsService.isMember(msg.channelId, userId);
      if (!isMember) throw new ForbiddenException('You are not allowed to pin messages here');
    }

    msg.isPinned = true;
    msg.pinnedAt = new Date();
    msg.pinnedById = userId;
    await this.msgRepo.save(msg);

    return this.msgRepo.findOneOrFail({
      where: { id: messageId },
      relations: ['sender', 'reactions', 'reactions.user', 'pinnedBy'],
    });
  }

  async unpinMessage(messageId: string, userId: string): Promise<Message> {
    const msg = await this.msgRepo.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });
    if (!msg) throw new NotFoundException('Message not found');

    // Verify user has access to the message's channel/conversation
    if (msg.conversationId) {
      await this.getConversation(msg.conversationId, userId);
    } else if (msg.channelId) {
      const isMember = await this.channelsService.isMember(msg.channelId, userId);
      if (!isMember) throw new ForbiddenException('You are not allowed to unpin messages here');
    }

    msg.isPinned = false;
    msg.pinnedAt = undefined;
    msg.pinnedById = undefined;
    await this.msgRepo.save(msg);

    return this.msgRepo.findOneOrFail({
      where: { id: messageId },
      relations: ['sender', 'reactions', 'reactions.user'],
    });
  }

  async getPinnedMessages(channelId?: string, conversationId?: string, userId?: string): Promise<Message[]> {
    const qb = this.msgRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.sender', 'sender')
      .leftJoinAndSelect('m.pinnedBy', 'pinnedBy')
      .where('m.isPinned = :pinned', { pinned: true })
      .andWhere('m.deleted = :deleted', { deleted: false });

    if (channelId) {
      if (userId) {
        const isMember = await this.channelsService.isMember(channelId, userId);
        if (!isMember) throw new ForbiddenException('No access to this channel');
      }
      qb.andWhere('m.channelId = :channelId', { channelId });
    } else if (conversationId) {
      if (userId) {
        await this.getConversation(conversationId, userId);
      }
      qb.andWhere('m.conversationId = :conversationId', { conversationId });
    } else {
      return [];
    }

    return qb.orderBy('m.pinnedAt', 'DESC').getMany();
  }
}

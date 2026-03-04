import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { UnreadState } from './entities/unread-state.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifRepo: Repository<Notification>,
    @InjectRepository(UnreadState)
    private readonly unreadRepo: Repository<UnreadState>,
  ) {}

  async listForUser(userId: string): Promise<Notification[]> {
    return this.notifRepo.find({ where: { userId }, order: { createdAt: 'DESC' }, take: 100 });
  }

  async createNotification(payload: {
    userId: string;
    type: 'message' | 'mention';
    messageId?: string;
    conversationId?: string;
    channelId?: string;
    serverId?: string;
    preview?: string;
  }): Promise<Notification> {
    const notif = this.notifRepo.create({
      ...payload,
      read: false,
    });
    return this.notifRepo.save(notif);
  }

  async markNotificationRead(id: string, userId: string): Promise<void> {
    await this.notifRepo.update({ id, userId }, { read: true });
  }

  async markScopeRead(userId: string, scopeType: 'conversation' | 'channel', scopeId: string): Promise<UnreadState> {
    let state = await this.unreadRepo.findOne({ where: { userId, scopeType, scopeId } });
    if (!state) {
      state = this.unreadRepo.create({ userId, scopeType, scopeId, unreadCount: 0, muted: false });
    }

    state.unreadCount = 0;
    state.lastReadAt = new Date();
    return this.unreadRepo.save(state);
  }

  async setMute(userId: string, scopeType: 'conversation' | 'channel', scopeId: string, muted: boolean): Promise<UnreadState> {
    let state = await this.unreadRepo.findOne({ where: { userId, scopeType, scopeId } });
    if (!state) {
      state = this.unreadRepo.create({ userId, scopeType, scopeId, unreadCount: 0, muted });
    } else {
      state.muted = muted;
    }
    return this.unreadRepo.save(state);
  }

  async incrementUnread(userId: string, scopeType: 'conversation' | 'channel', scopeId: string): Promise<UnreadState> {
    let state = await this.unreadRepo.findOne({ where: { userId, scopeType, scopeId } });
    if (!state) {
      state = this.unreadRepo.create({ userId, scopeType, scopeId, unreadCount: 0, muted: false });
    }
    if (!state.muted) {
      state.unreadCount += 1;
    }
    return this.unreadRepo.save(state);
  }

  async getUnreadMap(userId: string): Promise<Record<string, number>> {
    const rows = await this.unreadRepo.find({ where: { userId } });
    const map: Record<string, number> = {};
    for (const row of rows) {
      map[`${row.scopeType}:${row.scopeId}`] = row.unreadCount;
    }
    return map;
  }

  async markAllRead(userId: string): Promise<void> {
    await this.unreadRepo.update({ userId }, { unreadCount: 0, lastReadAt: new Date() });
    await this.notifRepo.update({ userId, read: false }, { read: true });
  }

  async getState(userId: string, scopeType: 'conversation' | 'channel', scopeId: string): Promise<UnreadState | null> {
    return this.unreadRepo.findOne({ where: { userId, scopeType, scopeId } });
  }
}

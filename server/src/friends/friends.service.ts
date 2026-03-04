import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Friendship, FriendshipStatus } from './entities/friendship.entity';

@Injectable()
export class FriendsService {
  constructor(
    @InjectRepository(Friendship)
    private readonly repo: Repository<Friendship>,
  ) {}

  /* ──────────── Queries ──────────── */

  /** Get all accepted friends for a user. */
  async getFriends(userId: string): Promise<Friendship[]> {
    return this.repo.find({
      where: [
        { requesterId: userId, status: 'accepted' },
        { addresseeId: userId, status: 'accepted' },
      ],
      relations: ['requester', 'addressee'],
      order: { updatedAt: 'DESC' },
    });
  }

  /** Get pending incoming friend requests for a user. */
  async getIncomingRequests(userId: string): Promise<Friendship[]> {
    return this.repo.find({
      where: { addresseeId: userId, status: 'pending' },
      relations: ['requester', 'addressee'],
      order: { createdAt: 'DESC' },
    });
  }

  /** Get pending outgoing friend requests from a user. */
  async getOutgoingRequests(userId: string): Promise<Friendship[]> {
    return this.repo.find({
      where: { requesterId: userId, status: 'pending' },
      relations: ['requester', 'addressee'],
      order: { createdAt: 'DESC' },
    });
  }

  /** Get users blocked by this user. */
  async getBlocked(userId: string): Promise<Friendship[]> {
    return this.repo.find({
      where: { requesterId: userId, status: 'blocked' },
      relations: ['requester', 'addressee'],
      order: { updatedAt: 'DESC' },
    });
  }

  /** Check if two users are friends. */
  async areFriends(userId1: string, userId2: string): Promise<boolean> {
    const f = await this.findBetween(userId1, userId2);
    return f?.status === 'accepted';
  }

  /** Check if userId has blocked targetId. */
  async isBlocked(userId: string, targetId: string): Promise<boolean> {
    const f = await this.repo.findOne({
      where: { requesterId: userId, addresseeId: targetId, status: 'blocked' },
    });
    return !!f;
  }

  /** Check if either side has blocked the other. */
  async isBlockedEitherWay(userId1: string, userId2: string): Promise<boolean> {
    const f = await this.repo.findOne({
      where: [
        { requesterId: userId1, addresseeId: userId2, status: 'blocked' },
        { requesterId: userId2, addresseeId: userId1, status: 'blocked' },
      ],
    });
    return !!f;
  }

  /* ──────────── Actions ──────────── */

  /** Send a friend request. */
  async sendRequest(requesterId: string, addresseeId: string): Promise<Friendship> {
    if (requesterId === addresseeId) {
      throw new BadRequestException('Cannot send a friend request to yourself');
    }

    // Check if there's already a relationship
    const existing = await this.findBetween(requesterId, addresseeId);

    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictException('Already friends');
      }
      if (existing.status === 'pending') {
        // If the other person sent us a request, auto-accept
        if (existing.addresseeId === requesterId) {
          existing.status = 'accepted';
          const saved = await this.repo.save(existing);
          return this.repo.findOneOrFail({
            where: { id: saved.id },
            relations: ['requester', 'addressee'],
          });
        }
        throw new ConflictException('Friend request already sent');
      }
      if (existing.status === 'blocked') {
        // If WE blocked them, can't send request
        if (existing.requesterId === requesterId) {
          throw new ForbiddenException('You have blocked this user. Unblock them first.');
        }
        // If THEY blocked us
        throw new ForbiddenException('Unable to send friend request to this user');
      }
    }

    const friendship = this.repo.create({
      requesterId,
      addresseeId,
      status: 'pending',
    });
    const saved = await this.repo.save(friendship);
    return this.repo.findOneOrFail({
      where: { id: saved.id },
      relations: ['requester', 'addressee'],
    });
  }

  /** Accept a pending friend request. */
  async acceptRequest(userId: string, friendshipId: string): Promise<Friendship> {
    const f = await this.repo.findOne({
      where: { id: friendshipId },
      relations: ['requester', 'addressee'],
    });
    if (!f) throw new NotFoundException('Friend request not found');
    if (f.addresseeId !== userId) throw new ForbiddenException('Not your request to accept');
    if (f.status !== 'pending') throw new ConflictException('Request is not pending');

    f.status = 'accepted';
    const saved = await this.repo.save(f);
    return this.repo.findOneOrFail({
      where: { id: saved.id },
      relations: ['requester', 'addressee'],
    });
  }

  /** Reject (delete) a pending friend request. */
  async rejectRequest(userId: string, friendshipId: string): Promise<void> {
    const f = await this.repo.findOne({ where: { id: friendshipId } });
    if (!f) throw new NotFoundException('Friend request not found');
    if (f.addresseeId !== userId && f.requesterId !== userId) {
      throw new ForbiddenException('Not your request');
    }
    if (f.status !== 'pending') throw new ConflictException('Request is not pending');
    await this.repo.remove(f);
  }

  /** Remove a friend (unfriend). */
  async removeFriend(userId: string, targetId: string): Promise<void> {
    const f = await this.findBetween(userId, targetId);
    if (!f || f.status !== 'accepted') {
      throw new NotFoundException('Friendship not found');
    }
    await this.repo.remove(f);
  }

  /** Block a user. Removes any existing friendship. */
  async blockUser(userId: string, targetId: string): Promise<Friendship> {
    if (userId === targetId) throw new BadRequestException('Cannot block yourself');

    // Check if already blocked by the user
    const alreadyBlocked = await this.repo.findOne({
      where: { requesterId: userId, addresseeId: targetId, status: 'blocked' },
    });
    if (alreadyBlocked) throw new ConflictException('User is already blocked');

    // Remove any existing relationship (accepted/pending friends)
    const existing = await this.repo.find({
      where: [
        { requesterId: userId, addresseeId: targetId },
        { requesterId: targetId, addresseeId: userId },
      ],
    });
    
    for (const rel of existing) {
      // Don't remove if the other person blocked us
      if (rel.status === 'blocked' && rel.requesterId === targetId) {
        continue;
      }
      await this.repo.remove(rel);
    }

    // Create a new blocked relationship
    const block = this.repo.create({
      requesterId: userId,
      addresseeId: targetId,
      status: 'blocked',
    });
    const saved = await this.repo.save(block);

    // Return with full user relations
    return this.repo.findOneOrFail({
      where: { id: saved.id },
      relations: ['requester', 'addressee'],
    });
  }

  /** Unblock a user. Returns the friendship that was deleted. */
  async unblockUser(userId: string, targetId: string): Promise<Friendship> {
    const f = await this.repo.findOne({
      where: { requesterId: userId, addresseeId: targetId, status: 'blocked' },
      relations: ['requester', 'addressee'],
    });
    if (!f) throw new NotFoundException('Block not found');
    await this.repo.remove(f);
    return f;
  }

  /** Get friendship status between two users from userId's perspective. */
  async getStatus(userId: string, targetId: string): Promise<{
    status: 'none' | 'friends' | 'pending_outgoing' | 'pending_incoming' | 'blocked_by_me' | 'blocked_by_them';
    friendshipId?: string;
  }> {
    const f = await this.findBetween(userId, targetId);
    if (!f) return { status: 'none' };

    if (f.status === 'accepted') return { status: 'friends', friendshipId: f.id };
    if (f.status === 'pending') {
      if (f.requesterId === userId) return { status: 'pending_outgoing', friendshipId: f.id };
      return { status: 'pending_incoming', friendshipId: f.id };
    }
    if (f.status === 'blocked') {
      if (f.requesterId === userId) return { status: 'blocked_by_me', friendshipId: f.id };
      return { status: 'blocked_by_them', friendshipId: f.id };
    }
    return { status: 'none' };
  }

  /* ──────────── Helpers ──────────── */

  /** Load a friendship by ID with user relations (used by gateway before deleting). */
  async findByIdWithRelations(id: string): Promise<Friendship | null> {
    return this.repo.findOne({
      where: { id },
      relations: ['requester', 'addressee'],
    });
  }

  private async findBetween(userId1: string, userId2: string): Promise<Friendship | null> {
    return this.repo.findOne({
      where: [
        { requesterId: userId1, addresseeId: userId2 },
        { requesterId: userId2, addresseeId: userId1 },
      ],
      relations: ['requester', 'addressee'],
    });
  }
}

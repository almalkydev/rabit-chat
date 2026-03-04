import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { ChatService } from './chat.service';
import { ChannelsService } from '../channels/channels.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FriendsService } from '../friends/friends.service';

interface AuthSocket extends Socket {
  data: { user: { sub: string; email: string; name?: string } };
}

@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
@WebSocketGateway({
  cors: {
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly onlineSockets = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly chatService: ChatService,
    private readonly channelsService: ChannelsService,
    private readonly notificationsService: NotificationsService,
    private readonly friendsService: FriendsService,
  ) {}

  private emitToUser(userId: string, event: string, payload: unknown): void {
    const socketIds = this.onlineSockets.get(userId);
    if (!socketIds) return;
    for (const socketId of socketIds) {
      this.server.to(socketId).emit(event, payload);
    }
  }

  async handleConnection(client: AuthSocket): Promise<void> {
    try {
      const token =
        client.handshake?.auth?.token ||
        client.handshake?.headers?.authorization?.split(' ')[1];
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = await this.jwtService.verifyAsync(token);
      const userId: string = payload.sub;

      // Only set to 'online' if user hasn't explicitly chosen another status
      const currentUser = await this.usersService.findById(userId);
      const newStatus = currentUser.status === 'idle' ? 'idle' : 'online';

      // Cache user info on the socket to avoid DB lookups on every event
      client.data = { user: { ...payload, name: currentUser.name } };

      if (!this.onlineSockets.has(userId)) this.onlineSockets.set(userId, new Set());
      this.onlineSockets.get(userId)!.add(client.id);

      await this.usersService.setOnlineStatus(userId, newStatus);

      const convs = await this.chatService.getConversations(userId);
      for (const c of convs) client.join(`conv:${c.id}`);

      const channels = await this.channelsService.getMyChannels(userId);
      for (const ch of channels) client.join(`ch:${ch.id}`);

      this.server.emit('userOnline', { userId });
      this.server.emit('statusChanged', { userId, status: newStatus });
      this.logger.log(`User ${userId} connected`);
    } catch {
      client.disconnect();
    }
  }

  async handleDisconnect(client: AuthSocket): Promise<void> {
    const userId = client.data?.user?.sub;
    if (!userId) return;

    const sockets = this.onlineSockets.get(userId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.onlineSockets.delete(userId);
        await this.usersService.setOnlineStatus(userId, 'offline');
        this.server.emit('userOffline', { userId });

        // Clean up voice channel presence
        for (const [chId, users] of this.voiceChannelUsers) {
          if (users.has(userId)) {
            users.delete(userId);
            if (users.size === 0) {
              this.voiceChannelUsers.delete(chId);
            }
            this.server.emit('voiceChannelUpdate', {
              channelId: chId,
              userIds: Array.from(users),
            });
          }
        }
      }
    }
    this.logger.log(`User ${userId} disconnected`);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody()
    data: {
      conversationId?: string;
      channelId?: string;
      parentId?: string;
      text?: string;
      imageUrl?: string;
      fileName?: string;
      fileSize?: string;
      fileUrl?: string;
      fileThumbnail?: string;
    },
  ) {
    const userId = client.data.user.sub;
    try {
      const message = await this.chatService.createMessage(
        {
          conversationId: data.conversationId,
          channelId: data.channelId,
          parentId: data.parentId,
          text: data.text,
          imageUrl: data.imageUrl,
          fileName: data.fileName,
          fileSize: data.fileSize,
          fileUrl: data.fileUrl,
          fileThumbnail: data.fileThumbnail,
        },
        userId,
      );

      const room = message.channelId ? `ch:${message.channelId}` : `conv:${message.conversationId}`;

      if (data.parentId) {
        this.server.to(room).emit('threadReply', {
          parentId: data.parentId,
          message,
        });
      }

      this.server.to(room).emit('newMessage', message);

      if (message.conversationId) {
        const convs = await this.chatService.getConversations(userId);
        const updated = convs.find((c) => c.id === message.conversationId);
        if (updated) {
          this.server.to(room).emit('conversationUpdated', updated);
        }
      }

      const recipientUserIds: string[] = (message as any).recipientUserIds || [];
      const mentionedUserIds: string[] = (message as any).mentionedUserIds || [];
      const unreadCache = new Map<string, Record<string, number>>();

      for (const rid of recipientUserIds) {
        let map = unreadCache.get(rid);
        if (!map) {
          map = await this.notificationsService.getUnreadMap(rid);
          unreadCache.set(rid, map);
        }

        this.emitToUser(rid, 'unreadUpdated', {
          unreadMap: map,
          scopeType: message.channelId ? 'channel' : 'conversation',
          scopeId: message.channelId || message.conversationId,
        });

        if (mentionedUserIds.includes(rid)) {
          this.emitToUser(rid, 'mentioned', {
            messageId: message.id,
            conversationId: message.conversationId,
            channelId: message.channelId,
            senderId: message.senderId,
            text: message.text,
          });
        }
      }

      return { success: true, message };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('editMessage')
  async handleEditMessage(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { messageId: string; text: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const message = await this.chatService.editMessage(data.messageId, userId, data.text);
      const room = message.channelId ? `ch:${message.channelId}` : `conv:${message.conversationId}`;
      this.server.to(room).emit('messageEdited', message);
      return { success: true, message };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('deleteMessage')
  async handleDeleteMessage(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { messageId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const message = await this.chatService.deleteMessage(data.messageId, userId);
      const room = message.channelId ? `ch:${message.channelId}` : `conv:${message.conversationId}`;
      this.server.to(room).emit('messageDeleted', { messageId: data.messageId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('addReaction')
  async handleAddReaction(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { messageId: string; emoji: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const reaction = await this.chatService.addReaction(data.messageId, userId, data.emoji);
      const message = await this.chatService.getMessageById(data.messageId);
      const room = message.channelId ? `ch:${message.channelId}` : `conv:${message.conversationId}`;
      this.server.to(room).emit('reactionAdded', {
        messageId: data.messageId,
        reaction,
      });
      return { success: true, reaction };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('removeReaction')
  async handleRemoveReaction(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { messageId: string; emoji: string },
  ) {
    const userId = client.data.user.sub;
    try {
      await this.chatService.removeReaction(data.messageId, userId, data.emoji);
      const message = await this.chatService.getMessageById(data.messageId);
      const room = message.channelId ? `ch:${message.channelId}` : `conv:${message.conversationId}`;
      this.server.to(room).emit('reactionRemoved', {
        messageId: data.messageId,
        userId,
        emoji: data.emoji,
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { conversationId?: string; channelId?: string },
  ) {
    const userId = client.data.user.sub;
    const userName = client.data.user.name || 'Unknown';
    const room = data.channelId ? `ch:${data.channelId}` : `conv:${data.conversationId}`;
    client.to(room).emit('userTyping', {
      conversationId: data.conversationId,
      channelId: data.channelId,
      userId,
      userName,
    });
  }

  @SubscribeMessage('stopTyping')
  handleStopTyping(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { conversationId?: string; channelId?: string },
  ) {
    const userId = client.data.user.sub;
    const room = data.channelId ? `ch:${data.channelId}` : `conv:${data.conversationId}`;
    client.to(room).emit('userStoppedTyping', {
      conversationId: data.conversationId,
      channelId: data.channelId,
      userId,
    });
  }

  @SubscribeMessage('joinConversation')
  async handleJoinConversation(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      // Verify the user is a participant of this conversation
      await this.chatService.getConversation(data.conversationId, userId);
      client.join(`conv:${data.conversationId}`);
      return { success: true };
    } catch {
      return { success: false, error: 'Not a participant of this conversation' };
    }
  }

  @SubscribeMessage('joinChannel')
  async handleJoinChannel(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { channelId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      // Verify the user is a member of this channel
      const isMember = await this.channelsService.isMember(data.channelId, userId);
      if (!isMember) return { success: false, error: 'Not a member of this channel' };
      client.join(`ch:${data.channelId}`);
      return { success: true };
    } catch {
      return { success: false, error: 'Channel not found' };
    }
  }

  @SubscribeMessage('updateStatus')
  async handleUpdateStatus(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { status: 'online' | 'idle' | 'offline' },
  ) {
    const userId = client.data.user.sub;
    try {
      await this.usersService.setOnlineStatus(userId, data.status as any);
      this.server.emit('statusChanged', { userId, status: data.status });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('profileUpdated')
  async handleProfileUpdated(
    @ConnectedSocket() client: AuthSocket,
  ) {
    const userId = client.data.user.sub;
    try {
      const user = await this.usersService.findById(userId);
      // Broadcast to ALL connected clients (including the sender for consistency)
      this.server.emit('userProfileUpdated', {
        userId: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl || '',
        bannerUrl: user.bannerUrl || '',
        bannerColor: user.bannerColor || '',
        avatarInitials: user.avatarInitials,
        avatarColor: user.avatarColor,
        textColor: user.textColor,
        bio: user.bio,
        username: user.username,
        statusMessage: user.statusMessage,
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('markRead')
  async handleMarkRead(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { scopeType: 'conversation' | 'channel'; scopeId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      await this.notificationsService.markScopeRead(userId, data.scopeType, data.scopeId);
      const unreadMap = await this.notificationsService.getUnreadMap(userId);
      this.emitToUser(userId, 'unreadUpdated', {
        unreadMap,
        scopeType: data.scopeType,
        scopeId: data.scopeId,
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /* ══════════ Friend Events ══════════ */

  @SubscribeMessage('friendRequest')
  async handleFriendRequest(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { addresseeId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const friendship = await this.friendsService.sendRequest(userId, data.addresseeId);
      // If auto-accepted (mutual request), notify both
      if (friendship.status === 'accepted') {
        this.emitToUser(userId, 'friendAccepted', { friendship });
        this.emitToUser(data.addresseeId, 'friendAccepted', { friendship });
      } else {
        this.emitToUser(data.addresseeId, 'friendRequestReceived', { friendship });
        this.emitToUser(userId, 'friendRequestSent', { friendship });
      }
      return { success: true, friendship };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('friendAccept')
  async handleFriendAccept(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { friendshipId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const friendship = await this.friendsService.acceptRequest(userId, data.friendshipId);
      this.emitToUser(friendship.requesterId, 'friendAccepted', { friendship });
      this.emitToUser(friendship.addresseeId, 'friendAccepted', { friendship });
      return { success: true, friendship };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('friendReject')
  async handleFriendReject(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { friendshipId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      // Load the friendship before removing so we can notify the other party
      const friendship = await this.friendsService.findByIdWithRelations(data.friendshipId);
      await this.friendsService.rejectRequest(userId, data.friendshipId);
      this.emitToUser(userId, 'friendRequestRemoved', { friendshipId: data.friendshipId });
      // Notify the other party so their pending list updates
      if (friendship) {
        const otherId = friendship.requesterId === userId ? friendship.addresseeId : friendship.requesterId;
        this.emitToUser(otherId, 'friendRequestRemoved', { friendshipId: data.friendshipId });
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('friendRemove')
  async handleFriendRemove(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { targetId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      await this.friendsService.removeFriend(userId, data.targetId);
      this.emitToUser(userId, 'friendRemoved', { targetId: data.targetId });
      this.emitToUser(data.targetId, 'friendRemoved', { targetId: userId });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('friendBlock')
  async handleFriendBlock(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { targetId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      // Try to create the block. If REST already created it, this may throw ConflictException.
      await this.friendsService.blockUser(userId, data.targetId).catch(() => {});

      // Notify the blocked user regardless (idempotent notifications)
      this.emitToUser(data.targetId, 'blockedByUser', { blockerId: userId });
      this.emitToUser(data.targetId, 'friendRemoved', { targetId: userId });

      return { success: true, blockedUserId: data.targetId };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('friendUnblock')
  async handleFriendUnblock(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { targetId: string },
  ) {
    const userId = client.data.user.sub;
    try {
      // Try to remove the block. If REST already removed it, this may throw NotFoundException.
      await this.friendsService.unblockUser(userId, data.targetId).catch(() => {});

      // Notify the previously blocked user regardless (idempotent notifications)
      this.emitToUser(data.targetId, 'unblockedByUser', { unblockerId: userId });

      return { success: true, unblockedUserId: data.targetId };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /* ══════════ Call Signaling Events ══════════ */

  @SubscribeMessage('callUser')
  async handleCallUser(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { targetUserId: string; callId: string; callType: 'audio' | 'video'; conversationId?: string },
  ) {
    const userId = client.data.user.sub;
    try {
      const caller = await this.usersService.findById(userId);
      this.emitToUser(data.targetUserId, 'incomingCall', {
        callId: data.callId,
        callType: data.callType,
        conversationId: data.conversationId,
        caller: {
          id: caller.id,
          name: caller.name,
          avatarUrl: caller.avatarUrl,
          avatarInitials: caller.avatarInitials,
          avatarColor: caller.avatarColor,
          textColor: caller.textColor,
        },
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @SubscribeMessage('callAccepted')
  async handleCallAccepted(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { callId: string; callerId: string },
  ) {
    const userId = client.data.user.sub;
    this.emitToUser(data.callerId, 'callAccepted', {
      callId: data.callId,
      userId,
    });
    return { success: true };
  }

  @SubscribeMessage('callRejected')
  async handleCallRejected(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { callId: string; callerId: string },
  ) {
    const userId = client.data.user.sub;
    this.emitToUser(data.callerId, 'callRejected', {
      callId: data.callId,
      userId,
    });
    return { success: true };
  }

  @SubscribeMessage('callEnded')
  async handleCallEnded(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { callId: string; targetUserId: string },
  ) {
    const userId = client.data.user.sub;
    this.emitToUser(data.targetUserId, 'callEnded', {
      callId: data.callId,
      userId,
    });
    return { success: true };
  }

  /* ══════════ Voice Channel Presence ══════════ */

  private voiceChannelUsers = new Map<string, Set<string>>();

  @SubscribeMessage('joinVoiceChannel')
  async handleJoinVoiceChannel(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { channelId: string },
  ) {
    const userId = client.data.user.sub;

    // Verify channel membership before allowing join
    const isMember = await this.channelsService.isMember(data.channelId, userId);
    if (!isMember) {
      return { success: false, error: 'You are not a member of this channel' };
    }

    if (!this.voiceChannelUsers.has(data.channelId)) {
      this.voiceChannelUsers.set(data.channelId, new Set());
    }

    // Leave any other voice channel first
    for (const [chId, users] of this.voiceChannelUsers) {
      if (chId !== data.channelId && users.has(userId)) {
        users.delete(userId);
        if (users.size === 0) this.voiceChannelUsers.delete(chId);
        this.server.emit('voiceChannelUpdate', {
          channelId: chId,
          userIds: Array.from(users),
        });
      }
    }

    this.voiceChannelUsers.get(data.channelId)!.add(userId);
    const userIds = Array.from(this.voiceChannelUsers.get(data.channelId)!);
    this.server.emit('voiceChannelUpdate', {
      channelId: data.channelId,
      userIds,
    });
    return { success: true, userIds };
  }

  @SubscribeMessage('leaveVoiceChannel')
  async handleLeaveVoiceChannel(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { channelId: string },
  ) {
    const userId = client.data.user.sub;
    const users = this.voiceChannelUsers.get(data.channelId);
    if (users) {
      users.delete(userId);
      if (users.size === 0) this.voiceChannelUsers.delete(data.channelId);
    }
    this.server.emit('voiceChannelUpdate', {
      channelId: data.channelId,
      userIds: users ? Array.from(users) : [],
    });
    return { success: true };
  }

  @SubscribeMessage('getVoiceChannelUsers')
  async handleGetVoiceChannelUsers(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() data: { channelId: string },
  ) {
    const users = this.voiceChannelUsers.get(data.channelId);
    return { success: true, userIds: users ? Array.from(users) : [] };
  }
}

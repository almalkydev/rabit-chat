/**
 * Thin wrapper around Socket.IO client.
 * Tracks event listeners so they survive reconnections.
 */
import { io, Socket } from 'socket.io-client';
import { api } from './api';

class SocketService {
  private socket: Socket | null = null;
  private listeners = new Map<string, Set<(...args: any[]) => void>>();

  connect(): void {
    const token = api.getToken();
    if (!token || this.socket?.connected) return;

    const rawSocketUrl = (import.meta as any).env?.VITE_SOCKET_URL as string | undefined;
    const socketUrl = rawSocketUrl || '/';
    const isProd = (import.meta as any).env?.PROD === true;
    if (isProd && !rawSocketUrl) {
      console.error('[socket] Missing VITE_SOCKET_URL in production; websocket will fallback to same-origin /.');
    }

    this.socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () =>
      console.log('[ws] connected:', this.socket?.id),
    );
    this.socket.on('disconnect', (r) => console.log('[ws] disconnected:', r));
    this.socket.on('connect_error', (e) =>
      console.error('[ws] error:', e.message),
    );

    for (const [event, cbs] of this.listeners) {
      for (const cb of cbs) this.socket.on(event, cb);
    }
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }

  on(event: string, cb: (...args: any[]) => void): void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(cb);
    this.socket?.on(event, cb);
  }

  off(event: string, cb: (...args: any[]) => void): void {
    this.listeners.get(event)?.delete(cb);
    this.socket?.off(event, cb);
  }

  emit(event: string, data?: unknown): Promise<any> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        this.connect();
        resolve(undefined);
        return;
      }
      this.socket.emit(event, data, (response: any) => resolve(response));
    });
  }

  /* ── Convenience helpers ── */

  sendMessage(data: {
    conversationId?: string;
    channelId?: string;
    parentId?: string;
    replyToId?: string;
    text?: string;
    imageUrl?: string;
    fileName?: string;
    fileSize?: string;
    fileUrl?: string;
    fileThumbnail?: string;
  }) {
    return this.emit('sendMessage', data);
  }

  editMessage(messageId: string, text: string) {
    return this.emit('editMessage', { messageId, text });
  }

  deleteMessage(messageId: string) {
    return this.emit('deleteMessage', { messageId });
  }

  addReaction(data: { messageId: string; emoji: string; channelId?: string; conversationId?: string }) {
    return this.emit('addReaction', data);
  }

  removeReaction(data: { messageId: string; emoji: string; channelId?: string; conversationId?: string }) {
    return this.emit('removeReaction', data);
  }

  joinConversation(conversationId: string) {
    return this.emit('joinConversation', { conversationId });
  }

  joinChannel(channelId: string) {
    return this.emit('joinChannel', { channelId });
  }

  markRead(scopeType: 'conversation' | 'channel', scopeId: string) {
    return this.emit('markRead', { scopeType, scopeId });
  }

  updateStatus(status: 'online' | 'idle' | 'offline') {
    return this.emit('updateStatus', { status });
  }

  /** Broadcast profile change (avatar, banner, name, etc.) to all connected clients */
  notifyProfileUpdated() {
    return this.emit('profileUpdated');
  }

  typing(data: { conversationId?: string; channelId?: string }) {
    return this.emit('typing', data);
  }

  stopTyping(data: { conversationId?: string; channelId?: string }) {
    return this.emit('stopTyping', data);
  }

  /* ── Call signaling ── */

  callUser(data: { targetUserId: string; callId: string; callType: 'audio' | 'video'; conversationId?: string }) {
    return this.emit('callUser', data);
  }

  callAccepted(data: { callId: string; callerId: string }) {
    return this.emit('callAccepted', data);
  }

  callRejected(data: { callId: string; callerId: string }) {
    return this.emit('callRejected', data);
  }

  callEnded(data: { callId: string; targetUserId: string }) {
    return this.emit('callEnded', data);
  }

  /* ── Voice channel presence ── */

  joinVoiceChannel(channelId: string) {
    return this.emit('joinVoiceChannel', { channelId });
  }

  leaveVoiceChannel(channelId: string) {
    return this.emit('leaveVoiceChannel', { channelId });
  }

  getVoiceChannelUsers(channelId: string) {
    return this.emit('getVoiceChannelUsers', { channelId });
  }
}

export const socketService = new SocketService();

/**
 * Centralised HTTP client for the Slack-inspired chat API.
 * All requests automatically attach the stored JWT.
 */

const RAW_API_BASE = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined;
const API_BASE = (RAW_API_BASE || '/api').replace(/\/$/, '');
const IS_PROD = (import.meta as any).env?.PROD === true;

if (IS_PROD && !RAW_API_BASE) {
  console.error('[api] Missing VITE_API_BASE_URL in production; requests will fallback to same-origin /api.');
}

class ApiService {
  private token: string | null = null;

  /* ── Token management ── */

  setToken(token: string | null): void {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  /* ── Generic request helper ── */

  private async request<T>(url: string, opts: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      ...((opts.headers as Record<string, string>) || {}),
    };

    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!(opts.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${url}`, { ...opts, headers });

    if (!res.ok) {
      if (res.status === 404 && API_BASE === '/api' && IS_PROD) {
        throw new Error('Backend API is not configured. Set VITE_API_BASE_URL in Vercel to your Render API URL (for example: https://<service>.onrender.com/api).');
      }
      const body = await res.json().catch(() => ({ message: 'Request failed' }));
      const message = Array.isArray(body?.message)
        ? body.message.join(', ')
        : (body?.message || `HTTP ${res.status}`);
      const error = new Error(message) as Error & { status?: number; body?: unknown };
      error.status = res.status;
      error.body = body;
      throw error;
    }

    return res.json();
  }

  /* ── Auth ── */

  async register(data: {
    email: string;
    password: string;
    name: string;
    username?: string;
    phone?: string;
  }) {
    const result = await this.request<{ user: any; token: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(data) },
    );
    this.setToken(result.token);
    return result;
  }

  async login(data: { email: string; password: string }) {
    const result = await this.request<{ user: any; token: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(data) },
    );
    this.setToken(result.token);
    return result;
  }

  async googleAuth(idToken: string) {
    const result = await this.request<{ user: any; token: string }>(
      '/auth/google',
      { method: 'POST', body: JSON.stringify({ idToken }) },
    );
    this.setToken(result.token);
    return result;
  }

  async getMe() {
    return this.request<any>('/auth/me');
  }

  /* ── Users ── */

  async getUsers() {
    return this.request<any[]>('/users');
  }

  async getUser(id: string) {
    return this.request<any>(`/users/${id}`);
  }

  async searchUsers(q: string) {
    return this.request<any[]>(`/users/search?q=${encodeURIComponent(q)}`);
  }

  async updateUser(id: string, data: Record<string, unknown>) {
    return this.request<any>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteUser(id: string) {
    return this.request<{ deletedUserId: string }>(`/users/${id}`, {
      method: 'DELETE',
    });
  }

  async getAdminAnalytics() {
    return this.request<{
      totalUsers: number;
      usersCreatedLast7Days: number;
      usersCreatedLast30Days: number;
      recentUsers: Array<{
        id: string;
        name: string;
        email: string;
        username: string;
        createdAt: string;
      }>;
    }>('/users/admin/analytics');
  }

  /* ── Channels ── */

  async getChannels() {
    return this.request<any[]>('/channels');
  }

  async getMyChannels() {
    return this.request<any[]>('/channels/mine');
  }

  async getChannel(id: string) {
    return this.request<any>(`/channels/${id}`);
  }

  async createChannel(data: { name: string; description?: string; type?: string; kind?: string; serverId?: string; categoryId?: string }) {
    return this.request<any>('/channels', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateChannel(id: string, data: Record<string, unknown>) {
    return this.request<any>(`/channels/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async joinChannel(id: string) {
    return this.request<any>(`/channels/${id}/join`, { method: 'POST' });
  }

  async leaveChannel(id: string) {
    return this.request<any>(`/channels/${id}/leave`, { method: 'DELETE' });
  }

  async addChannelMember(channelId: string, userId: string) {
    return this.request<any>(`/channels/${channelId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  /* ── Categories ── */

  async getCategories(serverId: string) {
    return this.request<any[]>(`/channels/categories/${serverId}`);
  }

  async createCategory(serverId: string, name: string) {
    return this.request<any>('/channels/categories', {
      method: 'POST',
      body: JSON.stringify({ serverId, name }),
    });
  }

  async updateCategory(id: string, data: { name?: string; position?: number }) {
    return this.request<any>(`/channels/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteCategory(id: string) {
    return this.request<any>(`/channels/categories/${id}`, { method: 'DELETE' });
  }

  /* ── Servers ── */

  async getMyServers() {
    return this.request<any[]>('/servers/mine');
  }

  async getServer(id: string) {
    return this.request<any>(`/servers/${id}`);
  }

  async createServer(data: { name: string; iconUrl?: string; isPublic?: boolean }) {
    return this.request<any>('/servers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateServer(id: string, data: { name?: string; iconUrl?: string; isPublic?: boolean }) {
    return this.request<any>(`/servers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async joinServer(id: string, inviteCode?: string) {
    return this.request<any>(`/servers/${id}/join`, {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  }

  async joinServerByCode(inviteCode: string) {
    return this.request<any>('/servers/join-by-code', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  }

  async leaveServer(id: string) {
    return this.request<void>(`/servers/${id}/leave`, { method: 'DELETE' });
  }

  async createServerInvite(id: string, data?: { expiresInMinutes?: number; maxUses?: number }) {
    return this.request<{ code: string; expiresAt: string | null; maxUses: number }>(`/servers/${id}/invite`, {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    });
  }

  async getServerInvites(id: string) {
    return this.request<any[]>(`/servers/${id}/invites`);
  }

  async deleteServerInvite(serverId: string, inviteId: string) {
    return this.request<void>(`/servers/${serverId}/invites/${inviteId}`, { method: 'DELETE' });
  }

  /* ── Conversations (DMs) ── */

  async getConversations() {
    return this.request<any[]>('/chat/conversations');
  }

  async createConversation(participantIds: string[]) {
    return this.request<any>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ participantIds }),
    });
  }

  async getMessages(conversationId: string, limit = 50, offset = 0) {
    return this.request<any[]>(
      `/chat/conversations/${conversationId}/messages?limit=${limit}&offset=${offset}`,
    );
  }

  /* ── Channel Messages ── */

  async getChannelMessages(channelId: string, limit = 50, offset = 0) {
    return this.request<any[]>(
      `/chat/channels/${channelId}/messages?limit=${limit}&offset=${offset}`,
    );
  }

  /* ── Send message ── */

  async sendMessage(data: {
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
    return this.request<any>('/chat/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /* ── Edit / Delete ── */

  async editMessage(id: string, text: string) {
    return this.request<any>(`/chat/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ text }),
    });
  }

  async deleteMessage(id: string) {
    return this.request<any>(`/chat/messages/${id}`, { method: 'DELETE' });
  }

  /* ── Threads ── */

  async getThread(parentId: string) {
    return this.request<{ parent: any; replies: any[] }>(`/chat/threads/${parentId}`);
  }

  /* ── Reactions ── */

  async addReaction(messageId: string, emoji: string) {
    return this.request<any>(`/chat/messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  }

  async removeReaction(messageId: string, emoji: string) {
    return this.request<void>(
      `/chat/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`,
      { method: 'DELETE' },
    );
  }

  /* ── Notifications / unread ── */

  async getNotifications() {
    return this.request<any[]>('/notifications');
  }

  async getUnreadMap() {
    return this.request<Record<string, number>>('/notifications/unread-map');
  }

  async markNotificationRead(id: string) {
    return this.request<void>(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markScopeRead(scopeType: 'conversation' | 'channel', scopeId: string) {
    return this.request<any>('/notifications/scope/read', {
      method: 'POST',
      body: JSON.stringify({ scopeType, scopeId }),
    });
  }

  async markAllRead() {
    return this.request<any>('/notifications/read-all', {
      method: 'POST',
    });
  }

  async setScopeMute(scopeType: 'conversation' | 'channel', scopeId: string, muted: boolean) {
    return this.request<any>('/notifications/scope/mute', {
      method: 'POST',
      body: JSON.stringify({ scopeType, scopeId, muted }),
    });
  }

  /* ── Search ── */

  async searchMessages(q: string, channelId?: string) {
    let url = `/chat/search?q=${encodeURIComponent(q)}`;
    if (channelId) url += `&channelId=${channelId}`;
    return this.request<any[]>(url);
  }

  /* ── Shared content ── */

  async getSharedFiles(conversationId: string) {
    return this.request<any[]>(`/chat/conversations/${conversationId}/files`);
  }

  async getSharedMedia(conversationId: string) {
    return this.request<any[]>(`/chat/conversations/${conversationId}/media`);
  }

  /* ── Files ── */

  async uploadFile(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.request<{ url: string; fileName: string; fileSize: string }>(
      '/files/upload',
      { method: 'POST', body: form },
    );
  }

  /* ── Session ── */

  logout(): void {
    this.setToken(null);
  }
  async getRoles(serverId: string) {
    return this.request<any[]>(`/servers/${serverId}/roles`);
  }

  async createRole(serverId: string, data: any) {
    return this.request<any>(`/servers/${serverId}/roles`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRole(serverId: string, roleId: string, data: any) {
    return this.request<any>(`/servers/${serverId}/roles/${roleId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteRole(serverId: string, roleId: string) {
    return this.request<void>(`/servers/${serverId}/roles/${roleId}`, {
      method: 'DELETE',
    });
  }

  async reorderRoles(serverId: string, roleIds: string[]) {
    return this.request<any[]>(`/servers/${serverId}/roles/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ roleIds }),
    });
  }

  async assignRole(serverId: string, roleId: string, memberId: string) {
    return this.request<void>(`/servers/${serverId}/roles/${roleId}/assign/${memberId}`, {
      method: 'POST',
    });
  }

  async removeRole(serverId: string, roleId: string, memberId: string) {
    return this.request<void>(`/servers/${serverId}/roles/${roleId}/remove/${memberId}`, {
      method: 'DELETE',
    });
  }

  async getRoleMembers(serverId: string, roleId: string) {
    return this.request<any[]>(`/servers/${serverId}/roles/${roleId}/members`);
  }

  /* ── Channel Permission Overrides ── */

  async getChannelOverrides(serverId: string, channelId: string) {
    return this.request<any[]>(`/servers/${serverId}/roles/channel-overrides/${channelId}`);
  }

  async setChannelOverride(serverId: string, channelId: string, data: { targetType: 'role' | 'member'; targetId: string; allow?: string; deny?: string }) {
    return this.request<any>(`/servers/${serverId}/roles/channel-overrides/${channelId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteChannelOverride(serverId: string, channelId: string, targetType: 'role' | 'member', targetId: string) {
    return this.request<void>(`/servers/${serverId}/roles/channel-overrides/${channelId}/${targetType}/${targetId}`, {
      method: 'DELETE',
    });
  }

  /* ── Server Members ── */

  async getServerMembers(serverId: string) {
    return this.request<any[]>(`/servers/${serverId}/members`);
  }

  async kickMember(serverId: string, memberId: string) {
    return this.request<void>(`/servers/${serverId}/members/${memberId}/kick`, {
      method: 'DELETE',
    });
  }

  async banMember(serverId: string, memberId: string) {
    return this.request<void>(`/servers/${serverId}/members/${memberId}/ban`, {
      method: 'POST',
    });
  }

  /* ── Pin/Unpin Messages ── */

  async pinMessage(messageId: string) {
    return this.request<any>(`/chat/messages/${messageId}/pin`, {
      method: 'POST',
    });
  }

  async unpinMessage(messageId: string) {
    return this.request<any>(`/chat/messages/${messageId}/pin`, {
      method: 'DELETE',
    });
  }

  async getPinnedMessages(channelId?: string, conversationId?: string) {
    if (channelId) {
      return this.request<any[]>(`/chat/channels/${channelId}/pinned`);
    }
    if (conversationId) {
      return this.request<any[]>(`/chat/conversations/${conversationId}/pinned`);
    }
    return [];
  }

  /* ══════════ Friends & Blocking ══════════ */

  async getFriends() {
    return this.request<any[]>('/friends');
  }

  async getIncomingRequests() {
    return this.request<any[]>('/friends/requests/incoming');
  }

  async getOutgoingRequests() {
    return this.request<any[]>('/friends/requests/outgoing');
  }

  async getBlockedUsers() {
    return this.request<any[]>('/friends/blocked');
  }

  async getFriendStatus(targetId: string) {
    return this.request<{ status: string; friendshipId?: string }>(`/friends/status/${targetId}`);
  }

  async sendFriendRequest(addresseeId: string) {
    return this.request<any>(`/friends/request/${addresseeId}`, { method: 'POST' });
  }

  async acceptFriendRequest(friendshipId: string) {
    return this.request<any>(`/friends/accept/${friendshipId}`, { method: 'POST' });
  }

  async rejectFriendRequest(friendshipId: string) {
    return this.request<any>(`/friends/reject/${friendshipId}`, { method: 'DELETE' });
  }

  async removeFriend(targetId: string) {
    return this.request<any>(`/friends/remove/${targetId}`, { method: 'DELETE' });
  }

  async blockUser(targetId: string) {
    return this.request<any>(`/friends/block/${targetId}`, { method: 'POST' });
  }

  async unblockUser(targetId: string) {
    return this.request<any>(`/friends/unblock/${targetId}`, { method: 'DELETE' });
  }

  /* ── GetStream Video Token ── */

  async getStreamToken(): Promise<{ configured: boolean; apiKey: string; token: string }> {
    return this.request<{ configured: boolean; apiKey: string; token: string }>('/stream/token');
  }

  async uploadImage(file: File, folder: string = 'chatapp'): Promise<{ url: string; publicId: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/files/upload/image/${folder}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}` },
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Upload failed');
    }
    return res.json();
  }
}

export const api = new ApiService();

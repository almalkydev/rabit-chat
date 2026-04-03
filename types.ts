/**
 * Shared type definitions for the Rabit chat app.
 */

export interface User {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  avatarColor: string;
  textColor: string;
  username: string;
  bio?: string;
  phone?: string;
  bannerColor?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  status: 'online' | 'idle' | 'offline';
  statusMessage?: string;
  lastSeen?: string;
  doNotDisturb?: boolean;
  dndUntil?: string;
  isSystemAdmin?: boolean;
}

export interface Reaction {
  id: string;
  messageId: string;
  userId: string;
  user?: User;
  emoji: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId?: string;
  channelId?: string;
  senderId: string;
  sender?: User;
  text?: string;
  imageUrl?: string;
  fileName?: string;
  fileSize?: string;
  fileUrl?: string;
  fileThumbnail?: string;
  parentId?: string;
  replyToId?: string;
  replyTo?: Message;
  replyCount: number;
  reactions: Reaction[];
  edited: boolean;
  editedAt?: string;
  deleted: boolean;
  isPinned?: boolean;
  pinnedAt?: string;
  pinnedById?: string;
  pinnedBy?: User;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationPreview {
  id: string;
  participants: User[];
  lastMessage?: {
    id: string;
    text: string;
    senderId: string;
    senderName: string;
    createdAt: string;
  };
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelMember {
  id: string;
  channelId: string;
  userId: string;
  user?: User;
  role: 'owner' | 'admin' | 'member';
  joinedAt: string;
}

export interface Channel {
  id: string;
  name: string;
  description?: string;
  topic?: string;
  type: 'public' | 'private';
  kind: 'text' | 'voice';
  archived: boolean;
  serverId?: string;
  categoryId?: string;
  position?: number;
  createdById: string;
  createdBy?: User;
  members: ChannelMember[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  serverId: string;
  position: number;
  channels?: Channel[];
  createdAt: string;
}

export interface Role {
  id: string;
  name: string;
  color: string;
  /** Permission bitfield as decimal string */
  permissions: string;
  position: number;
  isDefault?: boolean;
  hoist?: boolean;
  mentionable?: boolean;
}

export interface ChannelOverride {
  id: string;
  channelId: string;
  targetType: 'role' | 'member';
  targetId: string;
  allow: string;
  deny: string;
}

/* ── Permission bitfield constants (mirrors server/src/common/permissions.ts) ── */

export const P = {
  ADMINISTRATOR:        1n << 0n,
  VIEW_CHANNELS:        1n << 1n,
  MANAGE_CHANNELS:      1n << 2n,
  MANAGE_ROLES:         1n << 3n,
  MANAGE_SERVER:        1n << 4n,
  CREATE_INVITE:        1n << 5n,
  KICK_MEMBERS:         1n << 6n,
  BAN_MEMBERS:          1n << 7n,
  SEND_MESSAGES:        1n << 10n,
  ATTACH_FILES:         1n << 11n,
  ADD_REACTIONS:        1n << 12n,
  MENTION_EVERYONE:     1n << 13n,
  MANAGE_MESSAGES:      1n << 14n,
  READ_MESSAGE_HISTORY: 1n << 15n,
  CONNECT:              1n << 17n,
  SPEAK:                1n << 18n,
  MUTE_MEMBERS:         1n << 19n,
  DEAFEN_MEMBERS:       1n << 20n,
  MOVE_MEMBERS:         1n << 21n,
} as const;

export const ALL_PERMISSIONS = Object.values(P).reduce((a, b) => a | b, 0n);

/** Default @everyone perms for new servers */
export const DEFAULT_EVERYONE_PERMS =
  P.VIEW_CHANNELS | P.CREATE_INVITE | P.SEND_MESSAGES | P.ATTACH_FILES |
  P.ADD_REACTIONS | P.READ_MESSAGE_HISTORY | P.CONNECT | P.SPEAK;

export function permFromStr(s: string | null | undefined): bigint {
  if (!s) return 0n;
  try { return BigInt(s); } catch { return 0n; }
}

export function permToStr(b: bigint): string { return b.toString(); }

export function hasPerm(perms: bigint, flag: bigint): boolean {
  if ((perms & P.ADMINISTRATOR) !== 0n) return true;
  return (perms & flag) === flag;
}

/** Compute effective permissions for a member at server level */
export function computePerms(opts: {
  isOwner: boolean;
  everyonePerms: bigint;
  rolePerms: bigint[];
}): bigint {
  if (opts.isOwner) return ALL_PERMISSIONS;
  let p = opts.everyonePerms;
  for (const rp of opts.rolePerms) p |= rp;
  if ((p & P.ADMINISTRATOR) !== 0n) return ALL_PERMISSIONS;
  return p;
}

export const PERMISSION_GROUPS = [
  {
    name: 'General Server',
    permissions: [
      { flag: P.ADMINISTRATOR,   key: 'ADMINISTRATOR',   label: 'Administrator',   description: 'Grants all permissions and bypasses channel overrides.' },
      { flag: P.VIEW_CHANNELS,   key: 'VIEW_CHANNELS',   label: 'View Channels',   description: 'Allows members to view channels by default.' },
      { flag: P.MANAGE_CHANNELS, key: 'MANAGE_CHANNELS', label: 'Manage Channels',  description: 'Create, edit and delete channels and categories.' },
      { flag: P.MANAGE_ROLES,    key: 'MANAGE_ROLES',    label: 'Manage Roles',     description: 'Create, edit and delete roles lower than their highest role.' },
      { flag: P.MANAGE_SERVER,   key: 'MANAGE_SERVER',   label: 'Manage Server',    description: 'Change the server name, icon and other settings.' },
      { flag: P.CREATE_INVITE,   key: 'CREATE_INVITE',   label: 'Create Invite',    description: 'Create invite links to the server.' },
    ],
  },
  {
    name: 'Membership',
    permissions: [
      { flag: P.KICK_MEMBERS, key: 'KICK_MEMBERS', label: 'Kick Members', description: 'Remove members from the server.' },
      { flag: P.BAN_MEMBERS,  key: 'BAN_MEMBERS',  label: 'Ban Members',  description: 'Permanently ban members from the server.' },
    ],
  },
  {
    name: 'Text Channel',
    permissions: [
      { flag: P.SEND_MESSAGES,        key: 'SEND_MESSAGES',        label: 'Send Messages',        description: 'Send messages in text channels.' },
      { flag: P.ATTACH_FILES,         key: 'ATTACH_FILES',         label: 'Attach Files',         description: 'Upload files and images.' },
      { flag: P.ADD_REACTIONS,        key: 'ADD_REACTIONS',        label: 'Add Reactions',        description: 'Add emoji reactions to messages.' },
      { flag: P.MENTION_EVERYONE,     key: 'MENTION_EVERYONE',     label: 'Mention @everyone',    description: 'Use @everyone and @here mentions.' },
      { flag: P.MANAGE_MESSAGES,      key: 'MANAGE_MESSAGES',      label: 'Manage Messages',      description: 'Delete and pin messages from other members.' },
      { flag: P.READ_MESSAGE_HISTORY, key: 'READ_MESSAGE_HISTORY', label: 'Read Message History',  description: 'View messages sent before joining.' },
    ],
  },
  {
    name: 'Voice Channel',
    permissions: [
      { flag: P.CONNECT,        key: 'CONNECT',        label: 'Connect',        description: 'Connect to voice channels.' },
      { flag: P.SPEAK,          key: 'SPEAK',           label: 'Speak',           description: 'Speak in voice channels.' },
      { flag: P.MUTE_MEMBERS,   key: 'MUTE_MEMBERS',   label: 'Mute Members',   description: 'Mute other members in voice channels.' },
      { flag: P.DEAFEN_MEMBERS, key: 'DEAFEN_MEMBERS', label: 'Deafen Members',  description: 'Deafen other members in voice channels.' },
      { flag: P.MOVE_MEMBERS,   key: 'MOVE_MEMBERS',   label: 'Move Members',    description: 'Move members between voice channels.' },
    ],
  },
];

export const ROLE_COLORS = ['#99aab5', '#1abc9c', '#2ecc71', '#3498db', '#9b59b6', '#e91e63', '#f1c40f', '#e67e22', '#e74c3c', '#95a5a6', '#607d8b'];

export interface ServerMember {
  id: string;
  serverId: string;
  userId: string;
  user?: User;
  role: 'owner' | 'admin' | 'member';
  roles: Role[];
  joinedAt: string;
}

export interface Server {
  id: string;
  name: string;
  iconUrl?: string;
  inviteCode: string;
  isPublic: boolean;
  ownerId: string;
  owner?: User;
  members: ServerMember[];
  roles: Role[];
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'message' | 'mention';
  messageId?: string;
  conversationId?: string;
  channelId?: string;
  serverId?: string;
  preview?: string;
  read: boolean;
  createdAt: string;
}

export type ActiveView =
  | { type: 'channel'; id: string }
  | { type: 'dm'; id: string }
  | { type: 'unreads' }
  | { type: 'friends' }
  | { type: 'mentions' }
  | null;

export type FriendshipStatus = 'pending' | 'accepted' | 'blocked';

export type FriendRelation =
  | 'none'
  | 'friends'
  | 'pending_outgoing'
  | 'pending_incoming'
  | 'blocked_by_me'
  | 'blocked_by_them';

export interface Friendship {
  id: string;
  requesterId: string;
  requester: User;
  addresseeId: string;
  addressee: User;
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Discord-style permission bitfield system.
 * Permissions are stored as decimal string representations of bigints.
 */

export const PermissionFlags = {
  // General Server
  ADMINISTRATOR:        1n << 0n,   // 1 – Grants all permissions, bypasses channel overrides
  VIEW_CHANNELS:        1n << 1n,   // 2
  MANAGE_CHANNELS:      1n << 2n,   // 4
  MANAGE_ROLES:         1n << 3n,   // 8
  MANAGE_SERVER:        1n << 4n,   // 16
  CREATE_INVITE:        1n << 5n,   // 32

  // Membership
  KICK_MEMBERS:         1n << 6n,   // 64
  BAN_MEMBERS:          1n << 7n,   // 128

  // Text Channel
  SEND_MESSAGES:        1n << 10n,  // 1024
  ATTACH_FILES:         1n << 11n,  // 2048
  ADD_REACTIONS:        1n << 12n,  // 4096
  MENTION_EVERYONE:     1n << 13n,  // 8192
  MANAGE_MESSAGES:      1n << 14n,  // 16384
  READ_MESSAGE_HISTORY: 1n << 15n,  // 32768

  // Voice
  CONNECT:              1n << 17n,  // 131072
  SPEAK:                1n << 18n,  // 262144
  MUTE_MEMBERS:         1n << 19n,  // 524288
  DEAFEN_MEMBERS:       1n << 20n,  // 1048576
  MOVE_MEMBERS:         1n << 21n,  // 2097152
} as const;

/** Default @everyone permissions for new servers */
export const DEFAULT_EVERYONE_PERMISSIONS =
  PermissionFlags.VIEW_CHANNELS |
  PermissionFlags.CREATE_INVITE |
  PermissionFlags.SEND_MESSAGES |
  PermissionFlags.ATTACH_FILES |
  PermissionFlags.ADD_REACTIONS |
  PermissionFlags.READ_MESSAGE_HISTORY |
  PermissionFlags.CONNECT |
  PermissionFlags.SPEAK;

/** All permission flags ORed together */
export const ALL_PERMISSIONS = Object.values(PermissionFlags).reduce((a, b) => a | b, 0n);

/** Convert a bitfield bigint to its decimal string for DB storage */
export function permToString(bits: bigint): string {
  return bits.toString();
}

/** Parse a decimal string from DB back to bigint */
export function permFromString(str: string | null | undefined): bigint {
  if (!str) return 0n;
  try { return BigInt(str); } catch { return 0n; }
}

/** Check if a bitfield includes a specific permission */
export function hasPermission(permissions: bigint, flag: bigint): boolean {
  if ((permissions & PermissionFlags.ADMINISTRATOR) !== 0n) return true;
  return (permissions & flag) === flag;
}

/** Group definitions for permission UI */
export const PermissionGroups = [
  {
    name: 'General Server',
    permissions: [
      { flag: 'ADMINISTRATOR',   label: 'Administrator',   description: 'Grants all permissions and bypasses channel overrides. This is a dangerous permission.' },
      { flag: 'VIEW_CHANNELS',   label: 'View Channels',   description: 'Allows members to view channels by default.' },
      { flag: 'MANAGE_CHANNELS', label: 'Manage Channels',  description: 'Create, edit and delete channels and categories.' },
      { flag: 'MANAGE_ROLES',    label: 'Manage Roles',     description: 'Create, edit and delete roles lower than their highest role.' },
      { flag: 'MANAGE_SERVER',   label: 'Manage Server',    description: 'Change the server name, icon and other settings.' },
      { flag: 'CREATE_INVITE',   label: 'Create Invite',    description: 'Create invite links to the server.' },
    ],
  },
  {
    name: 'Membership',
    permissions: [
      { flag: 'KICK_MEMBERS', label: 'Kick Members', description: 'Remove members from the server.' },
      { flag: 'BAN_MEMBERS',  label: 'Ban Members',  description: 'Permanently ban members from the server.' },
    ],
  },
  {
    name: 'Text Channel',
    permissions: [
      { flag: 'SEND_MESSAGES',        label: 'Send Messages',        description: 'Send messages in text channels.' },
      { flag: 'ATTACH_FILES',         label: 'Attach Files',         description: 'Upload files and images.' },
      { flag: 'ADD_REACTIONS',        label: 'Add Reactions',        description: 'Add emoji reactions to messages.' },
      { flag: 'MENTION_EVERYONE',     label: 'Mention @everyone',    description: 'Use @everyone and @here mentions.' },
      { flag: 'MANAGE_MESSAGES',      label: 'Manage Messages',      description: 'Delete and pin messages from other members.' },
      { flag: 'READ_MESSAGE_HISTORY', label: 'Read Message History',  description: 'View messages sent before joining the channel.' },
    ],
  },
  {
    name: 'Voice Channel',
    permissions: [
      { flag: 'CONNECT',        label: 'Connect',        description: 'Connect to voice channels.' },
      { flag: 'SPEAK',          label: 'Speak',           description: 'Speak in voice channels.' },
      { flag: 'MUTE_MEMBERS',   label: 'Mute Members',   description: 'Mute other members in voice channels.' },
      { flag: 'DEAFEN_MEMBERS', label: 'Deafen Members',  description: 'Deafen other members in voice channels.' },
      { flag: 'MOVE_MEMBERS',   label: 'Move Members',    description: 'Move members between voice channels.' },
    ],
  },
];

/**
 * Compute the effective permission bitfield for a member in a server.
 *
 * Evaluation order (matching Discord):
 * 1. Server owner → all permissions
 * 2. @everyone (base/default) role permissions
 * 3. Union of all assigned role permissions
 * 4. If ADMINISTRATOR in result → all permissions
 * 5. Apply channel overrides if channelOverrides provided:
 *    a. Start from server-level result
 *    b. Apply @everyone channel deny, then allow
 *    c. Collect all role overrides: union denies, union allows
 *    d. Apply: deny first, then allow
 *    e. Apply member-specific override: deny first, then allow
 *    f. Even channel overrides cannot override ADMINISTRATOR
 */
export function computePermissions(opts: {
  isOwner: boolean;
  everyonePermissions: bigint;
  rolePermissions: bigint[]; // permissions for each assigned role
  channelOverrides?: {
    everyoneAllow?: bigint;
    everyoneDeny?: bigint;
    roleAllows?: bigint[];
    roleDenies?: bigint[];
    memberAllow?: bigint;
    memberDeny?: bigint;
  };
}): bigint {
  // 1. Owner bypasses everything
  if (opts.isOwner) return ALL_PERMISSIONS;

  // 2-3. Start with @everyone, then union all role permissions
  let permissions = opts.everyonePermissions;
  for (const rp of opts.rolePermissions) {
    permissions |= rp;
  }

  // 4. ADMINISTRATOR bypasses everything
  if ((permissions & PermissionFlags.ADMINISTRATOR) !== 0n) return ALL_PERMISSIONS;

  // 5. Apply channel overrides
  if (opts.channelOverrides) {
    const co = opts.channelOverrides;

    // a. Start from the server-level computed permission
    let channelPerms = permissions;

    // b. @everyone channel override
    if (co.everyoneDeny) channelPerms &= ~co.everyoneDeny;
    if (co.everyoneAllow) channelPerms |= co.everyoneAllow;

    // c. Role overrides (union)
    let roleDeny = 0n;
    let roleAllow = 0n;
    if (co.roleDenies) for (const rd of co.roleDenies) roleDeny |= rd;
    if (co.roleAllows) for (const ra of co.roleAllows) roleAllow |= ra;

    // d. Apply role overrides
    channelPerms &= ~roleDeny;
    channelPerms |= roleAllow;

    // e. Member-specific override
    if (co.memberDeny) channelPerms &= ~co.memberDeny;
    if (co.memberAllow) channelPerms |= co.memberAllow;

    permissions = channelPerms;
  }

  return permissions;
}

/**
 * Convert legacy permission string array to bitfield.
 * Used for migration from the old system.
 */
export function legacyPermissionsTobitfield(perms: string[]): bigint {
  let bits = 0n;
  for (const p of perms) {
    if (p in PermissionFlags) {
      bits |= PermissionFlags[p as keyof typeof PermissionFlags];
    }
  }
  return bits;
}

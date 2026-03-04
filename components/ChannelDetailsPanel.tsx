import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import type { Message } from '../types';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  X,
  Hash,
  Lock,
  UserPlus,
  Search,
  Phone,
  MoreHorizontal,
  Pin,
  ChevronRight,
  Calendar,
  Pencil,
  Settings,
  BellOff,
  LogOut,
  MessageSquare,
  Copy,
  Crown,
  Shield,
  Info,
  Plus,
  Check,
  Ban,
  ShieldOff,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import EditChannelDialog from './EditChannelDialog';
import { BlockButton } from './BlockButton';
import { useStream } from '../contexts/StreamContext';

/* ═══════════════════════════ Profile Popup ═══════════════════════════ */
/* Anchored to the left of the members panel (right side of clicked row) */
const ProfilePopup: React.FC<{
  user: any;
  anchorRect: DOMRect | null;
  onClose: () => void;
  onMessage: (userId: string) => void;
  currentUserId?: string;
  server?: any;
  onRolesChanged?: () => void;
}> = ({ user: profileUser, anchorRect, onClose, onMessage, currentUserId, server, onRolesChanged }) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!anchorRect) return;
    // Defer layout calc to next frame so popup is measured after mount
    requestAnimationFrame(() => {
      if (!popupRef.current) return;
      const popupW = 320;
      const popupH = popupRef.current.offsetHeight || 300;
      // Position to the left of the panel
      let left = anchorRect.left - popupW - 8;
      if (left < 8) left = anchorRect.right + 8;
      let top = anchorRect.top;
      if (top + popupH > window.innerHeight - 8) {
        top = Math.max(window.innerHeight - popupH - 8, 8);
      }
      setPos({ top, left });
    });
  }, [anchorRect]);

  const serverMember = server?.members?.find((m: any) => m.userId === profileUser.id);
  const isOwner = server?.ownerId === profileUser.id;
  const memberRoles = serverMember?.roles ?? [];
  const iAmOwner = server?.ownerId === currentUserId;
  const [togglingRole, setTogglingRole] = useState<string | null>(null);
  const [showRoleEditor, setShowRoleEditor] = useState(false);

  return (
    <>
      <div className="fixed inset-0 z-[102]" onClick={onClose} />
      <div
        ref={popupRef}
        className={cn(
          'fixed z-[103] w-80 rounded-xl border border-border bg-card shadow-2xl overflow-hidden',
          pos ? 'animate-popup-in' : 'opacity-0 pointer-events-none',
        )}
        style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}
      >
        <div className="h-16 w-full overflow-hidden" style={profileUser.bannerUrl ? undefined : getBannerStyle(profileUser.bannerColor)}>
          {profileUser.bannerUrl && (
            <img src={profileUser.bannerUrl} alt="" className="w-full h-full object-cover" />
          )}
        </div>
        <button
          className="absolute top-1.5 right-1.5 size-6 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center transition-colors"
          onClick={onClose}
        >
          <X className="size-3 text-white" />
        </button>
        <div className="px-4 pb-4">
          <div className="flex items-center gap-3 -mt-6">
            <Avatar className="size-12 ring-3 ring-card">
              {profileUser.avatarUrl && <AvatarImage src={profileUser.avatarUrl} alt={profileUser.name} className="object-cover" />}
              <AvatarFallback
                className="text-sm font-bold"
                style={{ backgroundColor: profileUser.avatarColor, color: profileUser.textColor }}
              >
                {profileUser.avatarInitials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 pt-6">
              <p className="text-sm font-semibold truncate">{profileUser.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {profileUser.username?.startsWith('@') ? profileUser.username : `@${profileUser.username}`}
              </p>
            </div>
          </div>
          {(isOwner || memberRoles.length > 0) && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {isOwner && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-yellow-500/15 text-yellow-500 border border-yellow-500/30 flex items-center gap-1">
                  <Crown className="size-2.5" /> Owner
                </span>
              )}
              {memberRoles.map((r: any) => (
                <span
                  key={r.id}
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full border"
                  style={{ color: r.color, borderColor: r.color + '40', backgroundColor: r.color + '15' }}
                >
                  {r.name}
                </span>
              ))}
              {iAmOwner && server?.roles?.length > 0 && (
                <button
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded-full border border-dashed border-muted-foreground/30 text-muted-foreground hover:bg-muted/50 transition-colors flex items-center gap-0.5"
                  onClick={() => setShowRoleEditor(!showRoleEditor)}
                >
                  <Plus className="size-2.5" />
                </button>
              )}
            </div>
          )}
          {/* No roles yet but owner can add */}
          {iAmOwner && server?.roles?.length > 0 && !memberRoles.length && (
            <button
              className="mt-2 text-[10px] font-medium px-2 py-0.5 rounded-full border border-dashed border-muted-foreground/30 text-muted-foreground hover:bg-muted/50 transition-colors flex items-center gap-1"
              onClick={() => setShowRoleEditor(!showRoleEditor)}
            >
              <Plus className="size-2.5" /> Add Role
            </button>
          )}
          {/* Role editor dropdown */}
          {showRoleEditor && iAmOwner && server?.roles?.length > 0 && serverMember && (
            <div className="mt-2 p-2 rounded-lg border border-border bg-popover/80">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 px-1">Manage Roles</p>
              {server.roles.map((role: any) => {
                const hasRole = memberRoles.some((r: any) => r.id === role.id);
                return (
                  <button
                    key={role.id}
                    className="w-full flex items-center gap-2 px-2 py-1 text-xs hover:bg-muted rounded transition-colors"
                    disabled={togglingRole === role.id}
                    onClick={async () => {
                      setTogglingRole(role.id);
                      try {
                        if (hasRole) {
                          await api.removeRole(server.id, role.id, serverMember.id);
                        } else {
                          await api.assignRole(server.id, role.id, serverMember.id);
                        }
                        onRolesChanged?.();
                      } catch { /* silent */ }
                      setTogglingRole(null);
                    }}
                  >
                    <div className={cn(
                      'size-3.5 rounded border flex items-center justify-center transition-colors',
                      hasRole ? 'bg-primary border-primary' : 'border-muted-foreground/30',
                    )}>
                      {hasRole && <Check className="size-2.5 text-primary-foreground" />}
                    </div>
                    <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: role.color || '#888' }} />
                    <span className="truncate">{role.name}</span>
                    {togglingRole === role.id && <span className="ml-auto text-[10px] text-muted-foreground">...</span>}
                  </button>
                );
              })}
            </div>
          )}
          {profileUser.bio && (
            <p className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap line-clamp-3">{profileUser.bio}</p>
          )}
          <Separator className="my-3" />
          <div className="flex justify-end gap-2">
            {profileUser.id !== currentUserId && (
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={() => { onMessage(profileUser.id); onClose(); }}
              >
                Send Message
              </Button>
            )}
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

/* ═══════════════════════════ Member Row ═══════════════════════════ */
const MemberRow: React.FC<{
  member: any;
  user: any;
  isOnline: boolean;
  isIdle: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  roles: any[];
  onContextMenu: (e: React.MouseEvent, u: any) => void;
  onClick: (e: React.MouseEvent, u: any) => void;
}> = ({ member, user: u, isOnline, isIdle, isOwner, isAdmin, roles, onContextMenu, onClick }) => (
  <div
    className={cn(
      'flex items-center gap-2.5 py-1 px-2 mx-1 rounded-md transition-colors cursor-pointer group',
      'hover:bg-muted/60',
      !isOnline && !isIdle && 'opacity-50',
    )}
    onContextMenu={(e) => { e.preventDefault(); onContextMenu(e, u); }}
    onClick={(e) => onClick(e, u)}
  >
    <div className="relative shrink-0">
      <Avatar className="size-8">
        {u.avatarUrl && <AvatarImage src={u.avatarUrl} alt={u.name} className="object-cover" />}
        <AvatarFallback
          className="text-[10px] font-bold"
          style={{ backgroundColor: u.avatarColor, color: u.textColor }}
        >
          {u.avatarInitials}
        </AvatarFallback>
      </Avatar>
      <span
        className={cn(
          'absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-background',
          isOnline ? 'bg-green-500' : isIdle ? 'bg-yellow-500' : 'bg-muted-foreground/40',
        )}
      />
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-1">
        <span className="text-[13px] font-medium truncate">{u.name}</span>
        {isOwner && <Crown className="size-3 text-yellow-500 shrink-0" />}
        {!isOwner && isAdmin && <Shield className="size-3 text-blue-400 shrink-0" />}
      </div>
      {u.statusMessage && (
        <p className="text-[10px] text-muted-foreground truncate">{u.statusMessage}</p>
      )}
    </div>
  </div>
);

/* ═══════════════════════════ Main Panel ═══════════════════════════ */
const ChannelDetailsPanel: React.FC = () => {
  const { state, toggleDetailsPanel, startNewChat, loadServers, sendFriendRequest, blockUser, unblockUser } = useApp();
  const { startDmCall } = useStream();
  const { activeView, myChannels, conversations, user } = state;
  const [editChannelOpen, setEditChannelOpen] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<Message[]>([]);
  const [memberCtx, setMemberCtx] = useState<{ x: number; y: number; user: any } | null>(null);
  const [profileUser, setProfileUser] = useState<any>(null);
  const [profileAnchorRect, setProfileAnchorRect] = useState<DOMRect | null>(null);
  const [roleSubmenuOpen, setRoleSubmenuOpen] = useState(false);
  const [togglingRole, setTogglingRole] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  // Fetch pinned messages when activeView changes
  useEffect(() => {
    let cancelled = false;
    setPinnedMessages([]);
    if (!activeView) return;
    const fetchPinned = async () => {
      try {
        let msgs: Message[] = [];
        if (activeView.type === 'channel') {
          msgs = await api.getPinnedMessages(activeView.id);
        } else if (activeView.type === 'dm') {
          msgs = await api.getPinnedMessages(undefined, activeView.id);
        }
        if (!cancelled) setPinnedMessages(msgs);
      } catch { /* ignore */ }
    };
    fetchPinned();
    return () => { cancelled = true; };
  }, [activeView]);

  // Reset search when view changes
  useEffect(() => { setSearchFilter(''); setProfileUser(null); }, [activeView]);

  const channelInfo = useMemo(() => {
    if (!activeView || activeView.type !== 'channel') return null;
    return myChannels.find((c) => c.id === activeView.id) ?? null;
  }, [activeView, myChannels]);

  const dmInfo = useMemo(() => {
    if (!activeView || activeView.type !== 'dm') return null;
    const conv = conversations.find((c) => c.id === activeView.id);
    if (!conv || !user) return null;
    const other = conv.participants.find((p) => p.id !== user.id) ?? conv.participants[0];
    return { conv, other };
  }, [activeView, conversations, user]);

  const selectedServer = useMemo(
    () => state.servers.find(s => s.id === state.selectedServerId) ?? null,
    [state.servers, state.selectedServerId],
  );

  const handleMemberClick = useCallback((e: React.MouseEvent, u: any) => {
    const row = (e.currentTarget as HTMLElement);
    setProfileAnchorRect(row.getBoundingClientRect());
    setProfileUser(u);
  }, []);

  const handleMemberContextMenu = useCallback((e: React.MouseEvent, u: any) => {
    setMemberCtx({ x: e.clientX, y: e.clientY, user: u });
  }, []);

  /* Build grouped member lists for the channel */
  const memberGroups = useMemo(() => {
    if (!channelInfo?.members) return [];
    const members = channelInfo.members;
    const groups: { label: string; color?: string; members: any[] }[] = [];

    // Collect role groups from server roles
    const serverRoles = selectedServer?.roles ?? [];
    const roleMap = new Map<string, { label: string; color: string; members: any[] }>();

    for (const role of serverRoles) {
      roleMap.set(role.id, { label: role.name, color: role.color || '#888', members: [] });
    }

    const ungrouped: any[] = [];

    for (const member of members) {
      const u = member.user;
      if (!u) continue;

      // Filter by search
      if (searchFilter) {
        const q = searchFilter.toLowerCase();
        const name = (u.name || '').toLowerCase();
        const username = (u.username || '').toLowerCase();
        if (!name.includes(q) && !username.includes(q)) continue;
      }

      const serverMember = selectedServer?.members?.find((m: any) => m.userId === u.id);
      const memberRoles = serverMember?.roles ?? [];
      const isOwner = selectedServer?.ownerId === u.id;
      const userStatus = state.userStatuses?.[u.id] ?? u.status ?? 'offline';
      const isOnline = state.onlineUsers.includes(u.id) || userStatus === 'online';
      const isIdle = userStatus === 'idle';

      const enriched = {
        ...member,
        _user: u,
        _isOnline: isOnline || isIdle,
        _isIdle: isIdle,
        _isOwner: isOwner,
        _isAdmin: member.role === 'admin',
        _roles: memberRoles,
        _userStatus: userStatus,
      };

      if (memberRoles.length > 0) {
        // Place in the first role group
        const firstRole = memberRoles[0];
        const group = roleMap.get(firstRole.id);
        if (group) group.members.push(enriched);
        else ungrouped.push(enriched);
      } else {
        ungrouped.push(enriched);
      }
    }

    // Add role groups that have members
    for (const role of serverRoles) {
      const group = roleMap.get(role.id);
      if (group && group.members.length > 0) {
        // Sort: online first
        group.members.sort((a: any, b: any) => (b._isOnline ? 1 : 0) - (a._isOnline ? 1 : 0));
        groups.push(group);
      }
    }

    // Split ungrouped into online/offline
    const online = ungrouped.filter(m => m._isOnline);
    const offline = ungrouped.filter(m => !m._isOnline);

    if (online.length > 0) {
      groups.push({ label: 'Online', members: online });
    }
    if (offline.length > 0) {
      groups.push({ label: 'Offline', members: offline });
    }

    return groups;
  }, [channelInfo, selectedServer, state.onlineUsers, state.userStatuses, searchFilter]);

  if (!activeView) return null;

  /* ═══════ Channel details — Discord-style members panel ═══════ */
  if (channelInfo) {
    const memberCount = channelInfo.members?.length ?? 0;

    return (
      <aside className="w-[240px] border-l border-border bg-card/50 flex flex-col shrink-0 h-full">
        {/* Header */}
        <div className="h-[49px] px-3 flex items-center justify-between border-b border-border shrink-0">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Members — {memberCount}
          </h3>
          <Button
            variant="ghost"
            size="icon"
            className="size-6 rounded-md"
            onClick={() => toggleDetailsPanel(false)}
          >
            <X className="size-3.5" />
          </Button>
        </div>

        {/* Search members */}
        {memberCount > 5 && (
          <div className="px-2 pt-2 pb-1">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground/50" />
              <input
                type="text"
                placeholder="Search members"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full h-7 rounded-md pl-7 pr-2 text-xs bg-muted/50 border-0 placeholder:text-muted-foreground/40 outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
        )}

        {/* Members list */}
        <ScrollArea className="flex-1">
          <div className="py-2">
            {memberGroups.map((group) => (
              <div key={group.label} className="mb-2">
                <div className="px-3 pt-3 pb-1 flex items-center gap-1.5">
                  {group.color && (
                    <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: group.color }} />
                  )}
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {group.label} — {group.members.length}
                  </span>
                </div>
                {group.members.map((m: any) => (
                  <MemberRow
                    key={m.id}
                    member={m}
                    user={m._user}
                    isOnline={m._isOnline && !m._isIdle}
                    isIdle={m._isIdle}
                    isOwner={m._isOwner}
                    isAdmin={m._isAdmin}
                    roles={m._roles}
                    onContextMenu={handleMemberContextMenu}
                    onClick={handleMemberClick}
                  />
                ))}
              </div>
            ))}
            {memberGroups.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">
                {searchFilter ? 'No members found' : 'No members'}
              </p>
            )}
          </div>
        </ScrollArea>

        <EditChannelDialog
          open={editChannelOpen}
          onClose={() => setEditChannelOpen(false)}
          channel={channelInfo}
        />

        {/* Member right-click context menu */}
        {memberCtx && (
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => { setMemberCtx(null); setRoleSubmenuOpen(false); }} onContextMenu={(e) => { e.preventDefault(); setMemberCtx(null); setRoleSubmenuOpen(false); }} />
            <div
              className="fixed z-[101] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
              style={{
                left: Math.min(memberCtx.x, typeof window !== 'undefined' ? window.innerWidth - 208 : 400),
                top: (() => {
                  const menuH = memberCtx.user.id !== user?.id ? 200 : 80;
                  const y = memberCtx.y;
                  return typeof window !== 'undefined' && y + menuH > window.innerHeight
                    ? Math.max(y - menuH, 8) : y;
                })(),
              }}
            >
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setProfileAnchorRect(rect);
                  setProfileUser(memberCtx.user);
                  setMemberCtx(null);
                }}
              >
                <Info className="size-3.5" /> View Profile
              </button>
              {memberCtx.user.id !== user?.id && (
                <>
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { startNewChat(memberCtx.user.id); setMemberCtx(null); }}
                  >
                    <MessageSquare className="size-3.5" /> Message
                  </button>
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { const uname = memberCtx.user.username || memberCtx.user.name; navigator.clipboard.writeText(uname?.startsWith('@') ? uname : `@${uname}`); setMemberCtx(null); }}
                  >
                    <Copy className="size-3.5" /> Copy Username
                  </button>
                  {(() => {
                    const iAmOwner = selectedServer?.ownerId === user?.id;
                    const targetMember = selectedServer?.members?.find((m: any) => m.userId === memberCtx.user.id);
                    if (!iAmOwner || !selectedServer?.roles?.length) return null;
                    return (
                      <div className="relative">
                        <button
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                          onClick={() => setRoleSubmenuOpen(!roleSubmenuOpen)}
                        >
                          <Plus className="size-3.5" /> Roles
                          <ChevronRight className="size-3 ml-auto" />
                        </button>
                        {roleSubmenuOpen && (
                          <div className="absolute left-full top-0 ml-1 w-44 bg-popover border border-border rounded-xl shadow-xl py-1 z-[102]">
                            <p className="px-3 py-1 text-[10px] font-semibold text-muted-foreground uppercase">Roles</p>
                            {selectedServer.roles.map((role: any) => {
                              const hasRole = targetMember?.roles?.some((r: any) => r.id === role.id);
                              return (
                                <button
                                  key={role.id}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                                  disabled={togglingRole === role.id}
                                  onClick={async () => {
                                    if (!targetMember) return;
                                    setTogglingRole(role.id);
                                    try {
                                      if (hasRole) {
                                        await api.removeRole(selectedServer.id, role.id, targetMember.id);
                                      } else {
                                        await api.assignRole(selectedServer.id, role.id, targetMember.id);
                                      }
                                      loadServers();
                                    } catch { /* silent */ }
                                    setTogglingRole(null);
                                  }}
                                >
                                  <div className={cn(
                                    'size-3.5 rounded border flex items-center justify-center transition-colors',
                                    hasRole ? 'bg-primary border-primary' : 'border-muted-foreground/30',
                                  )}>
                                    {hasRole && <Check className="size-2.5 text-primary-foreground" />}
                                  </div>
                                  <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: role.color || '#888' }} />
                                  <span className="truncate">{role.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className="border-t border-border my-1" />
                  <BlockButton
                    userId={memberCtx?.user?.id!}
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-xs"
                    showText={true}
                    onSuccess={() => setMemberCtx(null)}
                  />
                </>
              )}
            </div>
          </>
        )}

        {/* Profile popup */}
        {profileUser && (
          <ProfilePopup
            user={profileUser}
            anchorRect={profileAnchorRect}
            onClose={() => setProfileUser(null)}
            onMessage={startNewChat}
            currentUserId={user?.id}
            server={selectedServer}
            onRolesChanged={loadServers}
          />
        )}
      </aside>
    );
  }

  /* ═══════ DM details / profile view ═══════ */
  if (dmInfo) {
    const { other } = dmInfo;
    // Determine effective status: prefer real-time userStatuses, then onlineUsers list, then participant DB status
    const rawStatus = other ? (state.userStatuses?.[other.id] ?? (other as any).status ?? 'offline') : 'offline';
    const inOnlineList = other != null && state.onlineUsers.includes(other.id);
    // If the userStatuses map says online/idle, trust it. Otherwise fall back to onlineUsers list.
    const effectiveStatus = rawStatus === 'online' ? 'online'
      : rawStatus === 'idle' ? 'idle'
      : inOnlineList ? 'online'
      : 'offline';
    const isOnline = effectiveStatus === 'online';
    const isIdle = effectiveStatus === 'idle';

    return (
      <aside className="w-[340px] border-l border-border bg-background flex flex-col shrink-0 h-full">
        <div className="h-[49px] px-4 flex items-center justify-between border-b border-border shrink-0">
          <h3 className="text-sm font-bold">Profile</h3>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 rounded-lg"
            onClick={() => toggleDetailsPanel(false)}
          >
            <X className="size-4" />
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-4 pb-4">
            {/* Profile banner */}
            <div className="relative">
              <div className="h-24 w-full" style={other?.bannerUrl ? undefined : getBannerStyle(other?.bannerColor)}>
                {other?.bannerUrl && (
                  <img src={other.bannerUrl} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
                <Avatar className="size-20 ring-4 ring-background">
                  {(other as any)?.avatarUrl && <AvatarImage src={(other as any).avatarUrl} alt={other?.name} className="object-cover" />}
                  <AvatarFallback
                    className="text-2xl font-bold"
                    style={{ backgroundColor: other?.avatarColor, color: other?.textColor }}
                  >
                    {other?.avatarInitials ?? '?'}
                  </AvatarFallback>
                </Avatar>
              </div>
            </div>

            <div className="pt-8 px-6 flex flex-col items-center text-center">
              <h3 className="text-lg font-bold">{other?.name ?? 'Unknown'}</h3>
              {other?.username && (
                <p className="text-sm text-muted-foreground">
                  {other.username?.startsWith('@') ? other.username : `@${other.username}`}
                </p>
              )}
              <div className="flex items-center gap-1.5 mt-1">
                <span
                  className={cn(
                    'size-2.5 rounded-full',
                    isOnline ? 'bg-green-500' : isIdle ? 'bg-yellow-500' : 'bg-muted-foreground/30',
                  )}
                />
                <span className="text-xs text-muted-foreground capitalize">
                  {isOnline ? 'Online' : isIdle ? 'Idle' : 'Offline'}
                </span>
              </div>
              {(other as any)?.statusMessage && (
                <p className="text-xs text-muted-foreground mt-1 italic">{(other as any).statusMessage}</p>
              )}
            </div>

            <div className="flex items-center justify-center gap-6 px-6">
              <ActionButton icon={Phone} label="Call" onClick={() => {
                if (activeView && activeView.type === 'dm' && activeView.id && other) {
                  startDmCall(`dm-${activeView.id}`, other.id, 'audio', activeView.id);
                }
              }} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <div>
                    <ActionButton icon={MoreHorizontal} label="More" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-48 rounded-xl">
                  <DropdownMenuItem className="gap-2 cursor-pointer text-xs">
                    <BellOff className="size-3.5" /> Mute Conversation
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer text-xs"
                    onSelect={async (e) => {
                      e.preventDefault();
                      const isBlocked = state.blockedUsers.some((b: any) => b.addresseeId === other?.id);
                      if (other?.id) {
                        if (isBlocked) {
                          await unblockUser(other.id);
                        } else {
                          await blockUser(other.id);
                        }
                      }
                    }}
                  >
                    {state.blockedUsers.some((b: any) => b.addresseeId === other?.id) ? (
                      <>
                        <ShieldOff className="size-3.5" /> Unblock User
                      </>
                    ) : (
                      <>
                        <Ban className="size-3.5 text-destructive" /> Block User
                      </>
                    )}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Separator />

            {other?.bio && (
              <div className="px-6">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-muted-foreground">Bio</p>
                  <p className="text-sm whitespace-pre-wrap">{other.bio}</p>
                </div>
                <Separator className="mt-4" />
              </div>
            )}

            {(other as any)?.email && (
              <div className="px-6 space-y-1">
                <p className="text-[11px] font-medium text-muted-foreground">Email</p>
                <p className="text-sm">{(other as any).email}</p>
              </div>
            )}

            {(other as any)?.phone && (
              <div className="px-6 space-y-1">
                <p className="text-[11px] font-medium text-muted-foreground">Phone</p>
                <p className="text-sm">{(other as any).phone}</p>
              </div>
            )}

            <Separator />

            {/* Pinned messages in DM */}
            <div className="px-6">
              <DetailSection title="Pinned" count={pinnedMessages.length}>
                {pinnedMessages.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No pinned messages</p>
                ) : (
                  <div className="space-y-2">
                    {pinnedMessages.map((msg) => (
                      <div key={msg.id} className="flex items-start gap-2 p-2 rounded-md bg-muted/40 hover:bg-muted/60 transition-colors">
                        <Pin className="size-3.5 mt-0.5 text-amber-500 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold truncate">{msg.sender?.name ?? 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground line-clamp-2">{msg.text}</p>
                          <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                            {new Date(msg.pinnedAt ?? msg.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </DetailSection>
            </div>
          </div>
        </ScrollArea>
      </aside>
    );
  }

  return null;
};

/* ═══════════════════════════ Helper Components ═══════════════════════════ */

const ActionButton: React.FC<{ icon: React.FC<any>; label: string; onClick?: () => void }> = ({ icon: Icon, label, onClick }) => (
  <div className="flex flex-col items-center gap-1">
    <button
      onClick={onClick}
      className="size-9 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
    >
      <Icon className="size-4 text-muted-foreground" />
    </button>
    <span className="text-[10px] text-muted-foreground">{label}</span>
  </div>
);

const DetailSection: React.FC<{
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, count, defaultOpen = false, children }) => {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-1 hover:opacity-80 transition-opacity"
      >
        <span className="text-sm font-semibold">{title}</span>
        <div className="flex items-center gap-1.5">
          {count != null && <span className="text-xs text-muted-foreground">{count}</span>}
          <ChevronRight className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-90')} />
        </div>
      </button>
      {open && <div className="mt-2 space-y-2">{children}</div>}
    </div>
  );
};

export default ChannelDetailsPanel;

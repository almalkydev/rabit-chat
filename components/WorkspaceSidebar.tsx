import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import type { ConversationPreview, Channel, Category, User as AppUser } from '../types';
import { P, ALL_PERMISSIONS, permFromStr, computePerms, hasPerm } from '../types';
import { api } from '../services/api';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';
import { formatUsername } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Hash,
  Lock,
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  Search,
  LogOut,
  User,
  PenSquare,
  Inbox,
  Pencil,
  Link,
  Settings,
  Trash2,
  Users,
  Circle,
  Moon,
  MinusCircle,
  MessageSquare,
  UserPlus,
  Copy,
  Ban,
  ShieldOff,
  Info,
  FolderPlus,
  Volume2,
  PhoneOff,
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  GripVertical,
} from 'lucide-react';
import SettingsPage from './SettingsPage';
import CreateChannelDialog from './CreateChannelDialog';
import EditChannelDialog from './EditChannelDialog';
import InviteCodeDialog from './InviteCodeDialog';
import ServerSettingsDialog from './ServerSettingsDialog';
import FullProfilePanel from './FullProfilePanel';
import { useStream } from '../contexts/StreamContext';

const WorkspaceSidebar: React.FC = () => {
  const {
    state,
    selectChannel,
    selectDm,
    selectUnreads,
    selectFriends,
    selectMentions,
    startNewChat,
    logout,
    getOtherParticipant,
    setSearchQuery,
    leaveServer,
    leaveChannel,
    updateProfile,
    setServerSettingsOpen,
    blockUser,
    unblockUser,
    loadChannels,
  } = useApp();

  const [channelsOpen, setChannelsOpen] = useState(true);
  const [dmsOpen, setDmsOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [newDmOpen, setNewDmOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; type: 'channel' | 'category' | 'categoryItem' | 'sidebar'; channel?: Channel; category?: Category;
  } | null>(null);
  const [dmContextMenu, setDmContextMenu] = useState<{
    x: number; y: number; user: any; convId: string;
  } | null>(null);
  const [viewProfileUser, setViewProfileUser] = useState<any>(null);
  const [viewProfilePos, setViewProfilePos] = useState({ x: 0, y: 0 });

  /* ── Categories ── */
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [createChanCatId, setCreateChanCatId] = useState<string | undefined>(undefined);

  const user = state.user;
  const selectedServer = state.servers.find((s) => s.id === state.selectedServerId) ?? null;
  const isGroupView = !!selectedServer;

  const { voiceUsers, joinVoiceChannel: joinVoiceChannelCall, inCall, voiceChannelId: currentVoiceChannelId, micMuted, deafened, toggleMic, toggleDeafen, callMode } = useStream();
  const [voiceUserDirectory, setVoiceUserDirectory] = useState<Record<string, AppUser>>({});

  useEffect(() => {
    if (!selectedServer) return;

    const serverUserMap = new Map<string, AppUser>();
    for (const m of selectedServer.members || []) {
      if (m?.user?.id) {
        serverUserMap.set(m.user.id, m.user as AppUser);
      }
    }

    const visibleVoiceIds = state.channels
      .filter((c) => c.serverId === selectedServer.id && c.kind === 'voice')
      .map((c) => c.id);
    const userIds = new Set<string>();
    for (const chId of visibleVoiceIds) {
      for (const uid of voiceUsers[chId] || []) {
        userIds.add(uid);
      }
    }

    const missing = Array.from(userIds).filter((uid) => !serverUserMap.has(uid) && !voiceUserDirectory[uid]);
    if (!missing.length) return;

    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        missing.map(async (uid) => {
          try {
            const u = await api.getUser(uid);
            return u as AppUser;
          } catch {
            return null;
          }
        }),
      );

      if (cancelled) return;
      setVoiceUserDirectory((prev) => {
        const next = { ...prev };
        for (const u of results) {
          if (u?.id) next[u.id] = u;
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedServer, state.channels, voiceUsers, voiceUserDirectory]);

  /* Admin / Owner check using new permission bitfield system */
  const isServerOwner = useMemo(() => isGroupView && user?.id === selectedServer?.ownerId, [isGroupView, user?.id, selectedServer?.ownerId]);

  const myPerms = useMemo(() => {
    if (!isGroupView || !selectedServer || !user) return 0n;
    if (isServerOwner) return ALL_PERMISSIONS;
    const myMember = selectedServer.members?.find((m: any) => m.userId === user.id);
    if (!myMember) return 0n;
    const everyoneRole = selectedServer.roles?.find((r: any) => r.isDefault);
    const everyoneP = everyoneRole ? permFromStr(everyoneRole.permissions) : 0n;
    const myRolePerms = (myMember.roles || []).filter((r: any) => !r.isDefault).map((r: any) => permFromStr(r.permissions));
    return computePerms({ isOwner: false, everyonePerms: everyoneP, rolePerms: myRolePerms });
  }, [isGroupView, selectedServer, user, isServerOwner]);

  const isServerAdmin = useMemo(() => {
    if (isServerOwner) return true;
    return (myPerms & P.ADMINISTRATOR) !== 0n;
  }, [isServerOwner, myPerms]);

  const canManageChannels = useMemo(() => {
    if (isServerOwner) return true;
    return hasPerm(myPerms, P.MANAGE_CHANNELS);
  }, [isServerOwner, myPerms]);

  /* -- Channels filtered by selected group -- */
  const myChannelIds = useMemo(() => new Set(state.myChannels.map((ch) => ch.id)), [state.myChannels]);
  const filteredChannels = useMemo(() => {
    if (!isGroupView) return state.myChannels.filter((ch) => !ch.serverId);
    // In group view, show ALL server channels (including private ones user isn't a member of)
    return state.channels.filter((ch) => ch.serverId === selectedServer.id);
  }, [state.channels, state.myChannels, selectedServer, isGroupView]);

  /* -- Load categories when server changes -- */
  const selectedServerId = selectedServer?.id ?? null;
  const categoryCache = useRef<Record<string, Category[]>>({});

  const loadCategories = useCallback(async () => {
    if (!selectedServerId) {
      setCategories([]);
      setCategoriesLoading(false);
      return;
    }
    // Use cache immediately to avoid flicker
    if (categoryCache.current[selectedServerId]) {
      setCategories(categoryCache.current[selectedServerId]);
      setCategoriesLoading(false);
      return;
    }

    setCategories([]);
    setCategoriesLoading(true);
    try {
      const cats = await api.getCategories(selectedServerId);
      categoryCache.current[selectedServerId] = cats;
      setCategories(cats);
    } catch {
      if (!categoryCache.current[selectedServerId]) setCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  }, [selectedServerId]);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  /* -- Group channels by category -- */
  const channelsByCategory = useMemo(() => {
    const map: Record<string, Channel[]> = { uncategorized: [] };
    for (const cat of categories) map[cat.id] = [];
    for (const ch of filteredChannels) {
      if (ch.categoryId && map[ch.categoryId]) {
        map[ch.categoryId].push(ch);
      } else {
        map['uncategorized'].push(ch);
      }
    }
    // Sort each bucket by position
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    }
    return map;
  }, [filteredChannels, categories]);

  const showChannelsSkeleton = isGroupView && channelsOpen && (state.channelsLoading || categoriesLoading);

  const toggleCat = useCallback((catId: string) => {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      next.has(catId) ? next.delete(catId) : next.add(catId);
      return next;
    });
  }, []);

  const handleCreateCategory = useCallback(async () => {
    if (!selectedServer) return;
    try {
      const cat = await api.createCategory(selectedServer.id, 'New Category');
      setCategories((prev) => [...prev, cat]);
      setEditingCatId(cat.id);
      setEditingCatName(cat.name);
    } catch { /* silent */ }
  }, [selectedServer]);

  const handleRenameCategory = useCallback(async (catId: string, name: string) => {
    if (!name.trim()) return;
    try {
      await api.updateCategory(catId, { name: name.trim() });
      setCategories((prev) => prev.map((c) => c.id === catId ? { ...c, name: name.trim() } : c));
    } catch { /* silent */ }
    setEditingCatId(null);
  }, []);

  const handleDeleteCategory = useCallback(async (catId: string) => {
    try {
      await api.deleteCategory(catId);
      setCategories((prev) => prev.filter((c) => c.id !== catId));
    } catch { /* silent */ }
  }, []);

  /* ── Drag & drop for channels / categories (admin/owner only) ── */
  const dragItem = useRef<{ type: 'channel' | 'category'; id: string; catId?: string } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{ type: 'channel' | 'category'; id: string; position: 'before' | 'after' } | null>(null);

  const handleDragStartChannel = useCallback((e: React.DragEvent, ch: Channel) => {
    if (!canManageChannels) return;
    dragItem.current = { type: 'channel', id: ch.id, catId: ch.categoryId || 'uncategorized' };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ch.id);
    (e.currentTarget as HTMLElement).style.opacity = '0.5';
  }, [canManageChannels]);

  const handleDragStartCategory = useCallback((e: React.DragEvent, cat: Category) => {
    if (!canManageChannels) return;
    dragItem.current = { type: 'category', id: cat.id };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', cat.id);
    (e.currentTarget as HTMLElement).style.opacity = '0.5';
  }, [canManageChannels]);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    (e.currentTarget as HTMLElement).style.opacity = '1';
    dragItem.current = null;
    setDragOverTarget(null);
  }, []);

  const handleDragOverChannel = useCallback((e: React.DragEvent, chId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragItem.current || dragItem.current.type !== 'channel') return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDragOverTarget(prev => {
      if (prev?.type === 'channel' && prev.id === chId && prev.position === position) return prev;
      return { type: 'channel', id: chId, position };
    });
  }, []);

  const handleDragOverCategory = useCallback((e: React.DragEvent, catId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragItem.current) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDragOverTarget(prev => {
      if (prev?.type === 'category' && prev.id === catId && prev.position === position) return prev;
      return { type: 'category', id: catId, position };
    });
  }, []);

  const handleDropChannel = useCallback(async (e: React.DragEvent, targetChId: string, targetCatId: string | undefined) => {
    e.preventDefault();
    setDragOverTarget(null);
    const drag = dragItem.current;
    if (!drag || drag.type !== 'channel' || drag.id === targetChId) return;
    dragItem.current = null;

    const catKey = targetCatId || 'uncategorized';
    const bucket = [...(channelsByCategory[catKey] || [])];
    const targetIdx = bucket.findIndex(c => c.id === targetChId);
    if (targetIdx === -1) return;

    // Remove dragged channel from its original bucket
    const srcKey = drag.catId || 'uncategorized';
    const srcBucket = srcKey === catKey ? bucket : [...(channelsByCategory[srcKey] || [])];
    const draggedIdx = srcBucket.findIndex(c => c.id === drag.id);
    const [draggedCh] = draggedIdx >= 0 ? srcBucket.splice(draggedIdx, 1) : [filteredChannels.find(c => c.id === drag.id)];
    if (!draggedCh) return;

    // If same bucket, recalculate target after removal
    const finalBucket = srcKey === catKey ? srcBucket : bucket;
    const finalTargetIdx = finalBucket.findIndex(c => c.id === targetChId);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const insertBefore = e.clientY < rect.top + rect.height / 2;
    const insertIdx = insertBefore ? finalTargetIdx : finalTargetIdx + 1;
    finalBucket.splice(insertIdx, 0, { ...draggedCh, categoryId: targetCatId || (undefined as any) });

    // Fire API calls then refresh
    try {
      await Promise.all(finalBucket.map((ch, i) =>
        api.updateChannel(ch.id, { position: i, categoryId: targetCatId || null })
      ));
      await loadChannels();
    } catch { loadCategories(); }
  }, [channelsByCategory, filteredChannels, loadChannels, loadCategories]);

  const handleDropOnCategory = useCallback(async (e: React.DragEvent, targetCatId: string) => {
    e.preventDefault();
    setDragOverTarget(null);
    const drag = dragItem.current;
    if (!drag) return;
    dragItem.current = null;

    if (drag.type === 'category') {
      // Reorder categories
      if (drag.id === targetCatId) return;
      const oldCats = [...categories];
      const dragIdx = oldCats.findIndex(c => c.id === drag.id);
      const targetIdx = oldCats.findIndex(c => c.id === targetCatId);
      if (dragIdx < 0 || targetIdx < 0) return;
      const [moved] = oldCats.splice(dragIdx, 1);
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const insertBefore = e.clientY < rect.top + rect.height / 2;
      const newTargetIdx = oldCats.findIndex(c => c.id === targetCatId);
      const insertIdx = insertBefore ? newTargetIdx : newTargetIdx + 1;
      oldCats.splice(insertIdx, 0, moved);

      // Optimistic update
      setCategories(oldCats.map((c, i) => ({ ...c, position: i })));

      try {
        await Promise.all(oldCats.map((cat, i) => api.updateCategory(cat.id, { position: i })));
      } catch { loadCategories(); }
    } else if (drag.type === 'channel') {
      // Channel dropped on a category header — move to end of that category
      const bucket = [...(channelsByCategory[targetCatId] || [])];
      const draggedCh = filteredChannels.find(c => c.id === drag.id);
      if (!draggedCh) return;
      const srcKey = drag.catId || 'uncategorized';
      if (srcKey === targetCatId) return;

      try {
        await api.updateChannel(drag.id, { position: bucket.length, categoryId: targetCatId });
        await loadChannels();
      } catch { loadCategories(); }
    }
  }, [categories, channelsByCategory, filteredChannels, loadChannels, loadCategories]);

  /* -- Load users for new DM -- */
  useEffect(() => {
    if (!newDmOpen) return;
    (async () => {
      try {
        const users = userSearch.trim()
          ? await api.searchUsers(userSearch)
          : await api.getUsers();
        setAvailableUsers(users);
      } catch {
        /* silent */
      }
    })();
  }, [newDmOpen, userSearch]);

  const handleStartDm = useCallback(async (userId: string) => {
    await startNewChat(userId);
    setNewDmOpen(false);
    setUserSearch('');
  }, [startNewChat]);

  const isChannelActive = useCallback((id: string) =>
    state.activeView?.type === 'channel' && state.activeView.id === id, [state.activeView]);
  const isDmActive = useCallback((id: string) =>
    state.activeView?.type === 'dm' && state.activeView.id === id, [state.activeView]);

  /* ── Memoized inbox badge count ── */
  const inboxBadgeCount = useMemo(() => {
    const unreadMsgCount = Object.values(state.unreadMap).reduce((a, b) => a + b, 0);
    const unreadNotifCount = state.notifications.filter(n => !n.read).length;
    const total = unreadMsgCount + unreadNotifCount;
    return total > 0 ? total : undefined;
  }, [state.unreadMap, state.notifications]);

  /* ── Memoized sorted DM list ── */
  const sortedConversations = useMemo(() =>
    [...state.conversations].sort((a, b) => {
      const otherA = getOtherParticipant(a);
      const otherB = getOtherParticipant(b);
      const statusA = otherA ? (state.userStatuses[otherA.id] ?? otherA.status ?? 'offline') : 'offline';
      const statusB = otherB ? (state.userStatuses[otherB.id] ?? otherB.status ?? 'offline') : 'offline';
      const onlineA = statusA === 'online' || statusA === 'idle';
      const onlineB = statusB === 'online' || statusB === 'idle';
      if (onlineA !== onlineB) return onlineA ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }),
    [state.conversations, state.userStatuses, state.onlineUsers, getOtherParticipant],
  );

  return (
    <aside className="w-[240px] bg-sidebar text-sidebar-foreground flex flex-col shrink-0 h-full border-r border-sidebar-border">
      {/* Header */}
      <div className="h-[49px] px-3 flex items-center justify-between border-b border-sidebar-border shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-1.5 hover:opacity-80 transition-opacity min-w-0">
              <span className="font-bold text-sm truncate">
                {isGroupView ? selectedServer.name : 'Direct Messages'}
              </span>
              <ChevronDown className="size-3.5 text-sidebar-foreground/60 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 rounded-xl">
            <div className="px-3 py-2">
              <p className="text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setSettingsOpen(true)} className="gap-2 cursor-pointer">
              <User className="size-4" /> Profile & Settings
            </DropdownMenuItem>
            {isGroupView && (
              <>
                <DropdownMenuSeparator />
                {canManageChannels && (
                  <DropdownMenuItem onClick={() => setServerSettingsOpen(true)} className="gap-2 cursor-pointer">
                    <Settings className="size-4" /> Server Settings
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setInviteDialogOpen(true)} className="gap-2 cursor-pointer">
                  <Link className="size-4" /> Invite People
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => leaveServer(selectedServer.id)} className="gap-2 cursor-pointer text-destructive">
                  <LogOut className="size-4" /> Leave Group
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} className="gap-2 cursor-pointer text-destructive">
              <LogOut className="size-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isGroupView && (
          <Button variant="ghost" size="icon" className="size-7 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent" onClick={() => setNewDmOpen(true)}>
            <PenSquare className="size-4" />
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-sidebar-foreground/40" />
          <Input
            className="h-7 rounded-md pl-8 pr-3 bg-sidebar-accent/50 border-0 text-xs text-sidebar-foreground placeholder:text-sidebar-foreground/40 focus-visible:ring-1 focus-visible:ring-sidebar-ring"
            placeholder="Search..."
            type="text"
            value={state.searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Nav items (DM view only) */}
      {!isGroupView && (
        <div className="px-2 space-y-0.5 pb-1">
          <NavItem
            icon={Inbox}
            label="Inbox"
            badge={inboxBadgeCount}
            active={state.activeView?.type === 'unreads' || state.activeView?.type === 'mentions'}
            onClick={() => selectUnreads()}
          />
          <NavItem
            icon={Users}
            label="Friends"
            badge={state.incomingRequests.length || undefined}
            active={state.activeView?.type === 'friends'}
            onClick={() => selectFriends()}
          />
        </div>
      )}

      <ScrollArea className="flex-1">
        <div
          className="py-1 min-h-full"
          onContextMenu={(e) => {
            // Only show sidebar context menu when in group view and user is admin/owner
            // and the click target is the empty area (not a channel/category item)
            if (!isGroupView || !canManageChannels) return;
            const target = e.target as HTMLElement;
            // If right-clicking on an empty area of the sidebar (the div itself or scroll container)
            if (target.closest('[data-channel-item]') || target.closest('[data-category-item]')) return;
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, type: 'sidebar' });
          }}
        >
          {/* Channels (only in Group view) — with categories */}
          {isGroupView && (
            <>
              <SectionHeader
                label="Channels"
                open={channelsOpen}
                onToggle={() => setChannelsOpen(!channelsOpen)}
                onAdd={() => { setCreateChanCatId(undefined); setCreateChannelOpen(true); }}
                canAdd={canManageChannels}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({ x: e.clientX, y: e.clientY, type: 'category' });
                }}
              />
              {channelsOpen && (
                <div className="mt-0.5">
                  {showChannelsSkeleton ? (
                    <ChannelListSkeleton />
                  ) : (
                    <>
                  {/* Uncategorized channels */}
                  {channelsByCategory['uncategorized']?.map((ch) => (
                    <div
                      key={ch.id}
                      draggable={canManageChannels}
                      onDragStart={(e) => handleDragStartChannel(e, ch)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleDragOverChannel(e, ch.id)}
                      onDrop={(e) => handleDropChannel(e, ch.id, undefined)}
                      className={cn(
                        dragOverTarget?.type === 'channel' && dragOverTarget.id === ch.id && dragOverTarget.position === 'before' && 'border-t-2 border-t-primary',
                        dragOverTarget?.type === 'channel' && dragOverTarget.id === ch.id && dragOverTarget.position === 'after' && 'border-b-2 border-b-primary',
                      )}
                    >
                    <ChannelItem
                      ch={ch}
                      active={isChannelActive(ch.id) || currentVoiceChannelId === ch.id}
                      unread={state.unreadMap[`channel:${ch.id}`] || 0}
                      locked={ch.type === 'private' && !myChannelIds.has(ch.id)}
                      onClick={() => {
                        if (ch.kind === 'voice') {
                          joinVoiceChannelCall(`voice-${ch.id}`, ch.id);
                          return; // Discord-style: voice channels don't switch main view
                        }
                        selectChannel(ch.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, type: 'channel', channel: ch });
                      }}
                      voiceUserIds={voiceUsers[ch.id]}
                      serverMembers={selectedServer?.members}
                      fallbackUsers={voiceUserDirectory}
                      onVoiceUserClick={(u, e) => {
                        setViewProfilePos({ x: e.clientX, y: e.clientY });
                        setViewProfileUser(u);
                      }}
                    />
                    </div>
                  ))}

                  {/* Categorized channels */}
                  {categories.map((cat) => {
                    const catChannels = channelsByCategory[cat.id] || [];
                    const collapsed = collapsedCats.has(cat.id);
                    return (
                      <div key={cat.id}>
                        <div
                          data-category-item
                          draggable={canManageChannels}
                          onDragStart={(e) => handleDragStartCategory(e, cat)}
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleDragOverCategory(e, cat.id)}
                          onDrop={(e) => handleDropOnCategory(e, cat.id)}
                          className={cn(
                            'group/cat flex items-center gap-1 px-1 py-1 cursor-pointer select-none',
                            dragOverTarget?.type === 'category' && dragOverTarget.id === cat.id && dragOverTarget.position === 'before' && 'border-t-2 border-t-primary',
                            dragOverTarget?.type === 'category' && dragOverTarget.id === cat.id && dragOverTarget.position === 'after' && 'border-b-2 border-b-primary',
                          )}
                          onClick={() => toggleCat(cat.id)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setContextMenu({ x: e.clientX, y: e.clientY, type: 'categoryItem', category: cat });
                          }}
                        >
                          {collapsed ? <ChevronRight className="size-3 text-sidebar-foreground/40" /> : <ChevronDown className="size-3 text-sidebar-foreground/40" />}
                          {editingCatId === cat.id ? (
                            <input
                              autoFocus
                              className="flex-1 bg-transparent border border-border rounded px-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60 outline-none"
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              onBlur={() => handleRenameCategory(cat.id, editingCatName)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameCategory(cat.id, editingCatName);
                                if (e.key === 'Escape') setEditingCatId(null);
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="flex-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60 truncate">{cat.name}</span>
                          )}
                          {canManageChannels && (
                            <button
                              className="opacity-0 group-hover/cat:opacity-100 p-0.5 hover:text-sidebar-foreground transition-opacity"
                              onClick={(e) => { e.stopPropagation(); setCreateChanCatId(cat.id); setCreateChannelOpen(true); }}
                            >
                              <Plus className="size-3" />
                            </button>
                          )}
                        </div>
                        {!collapsed && catChannels.map((ch) => (
                          <div
                            key={ch.id}
                            draggable={canManageChannels}
                            onDragStart={(e) => handleDragStartChannel(e, ch)}
                            onDragEnd={handleDragEnd}
                            onDragOver={(e) => handleDragOverChannel(e, ch.id)}
                            onDrop={(e) => handleDropChannel(e, ch.id, cat.id)}
                            className={cn(
                              dragOverTarget?.type === 'channel' && dragOverTarget.id === ch.id && dragOverTarget.position === 'before' && 'border-t-2 border-t-primary',
                              dragOverTarget?.type === 'channel' && dragOverTarget.id === ch.id && dragOverTarget.position === 'after' && 'border-b-2 border-b-primary',
                            )}
                          >
                          <ChannelItem
                            ch={ch}
                            active={isChannelActive(ch.id) || currentVoiceChannelId === ch.id}
                            unread={state.unreadMap[`channel:${ch.id}`] || 0}
                            locked={ch.type === 'private' && !myChannelIds.has(ch.id)}
                            onClick={() => {
                              if (ch.kind === 'voice') {
                                joinVoiceChannelCall(`voice-${ch.id}`, ch.id);
                                return; // Discord-style: voice channels don't switch main view
                              }
                              selectChannel(ch.id);
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setContextMenu({ x: e.clientX, y: e.clientY, type: 'channel', channel: ch });
                            }}
                            voiceUserIds={voiceUsers[ch.id]}
                            serverMembers={selectedServer?.members}
                            fallbackUsers={voiceUserDirectory}
                            onVoiceUserClick={(u, e) => {
                              setViewProfilePos({ x: e.clientX, y: e.clientY });
                              setViewProfileUser(u);
                            }}
                          />
                          </div>
                        ))}
                        {!collapsed && catChannels.length === 0 && (
                          <p className="px-6 py-1 text-[10px] text-sidebar-foreground/30 italic">No channels</p>
                        )}
                      </div>
                    );
                  })}

                  {filteredChannels.length === 0 && categories.length === 0 && <p className="px-4 py-2 text-xs text-sidebar-foreground/40">No channels yet</p>}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* DMs (only in DM view) */}
          {!isGroupView && (
            <>
              <div className="my-1" />
              <SectionHeader label="Direct Messages" open={dmsOpen} onToggle={() => setDmsOpen(!dmsOpen)} onAdd={() => setNewDmOpen(true)} />
              {dmsOpen && (
                <div className="mt-0.5">
                  {sortedConversations
                    .map((conv) => {
                    const other = getOtherParticipant(conv);
                    const otherStatus = other ? (state.userStatuses[other.id] ?? other.status ?? 'offline') : 'offline';
                    const isOnline = otherStatus === 'online' || (other != null && state.onlineUsers.includes(other.id) && otherStatus !== 'idle' && otherStatus !== 'offline');
                    const isIdle = otherStatus === 'idle';
                    return (
                      <button key={conv.id} onClick={() => selectDm(conv.id)} onContextMenu={(e) => { e.preventDefault(); if (other) setDmContextMenu({ x: e.clientX, y: e.clientY, user: other, convId: conv.id }); }} className={cn('w-full flex items-center gap-2 px-4 py-[5px] text-sm transition-colors', isDmActive(conv.id) ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground')}>
                        <div className="relative shrink-0">
                          <Avatar className="size-5">{other?.avatarUrl && <AvatarImage src={other.avatarUrl} alt={other?.name} className="object-cover" />}<AvatarFallback className="text-[8px] font-bold" style={{ backgroundColor: other?.avatarColor ?? undefined, color: other?.textColor ?? undefined }}>{other?.avatarInitials ?? '?'}</AvatarFallback></Avatar>
                          <span className={cn('absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-1 ring-sidebar', isOnline ? 'bg-green-500' : isIdle ? 'bg-amber-400' : 'bg-sidebar-foreground/30')} />
                        </div>
                        <span className={cn('truncate', (state.unreadMap[`conversation:${conv.id}`] || conv.unreadCount || 0) > 0 && 'font-bold')}>{other?.name ?? 'Unknown'}</span>
                        {(state.unreadMap[`conversation:${conv.id}`] || conv.unreadCount || 0) > 0 && (
                          <Badge className="ml-auto size-[18px] rounded-full flex items-center justify-center p-0 text-[9px] font-bold bg-destructive text-destructive-foreground">{state.unreadMap[`conversation:${conv.id}`] || conv.unreadCount}</Badge>
                        )}
                      </button>
                    );
                  })}
                  {state.conversations.length === 0 && <p className="px-4 py-2 text-xs text-sidebar-foreground/40">No conversations yet</p>}
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>

      {/* New DM overlay */}
      {newDmOpen && (
        <div className="absolute inset-y-0 left-0 z-50 flex w-[240px] flex-col border-r border-sidebar-border bg-sidebar shadow-2xl">
          <div className="h-[49px] px-4 flex items-center justify-between border-b border-sidebar-border">
            <span className="text-sm font-semibold">New Message</span>
            <Button variant="ghost" size="icon" className="size-7 text-sidebar-foreground/60 hover:text-sidebar-foreground" onClick={() => { setNewDmOpen(false); setUserSearch(''); }}>
              <X className="size-4" />
            </Button>
          </div>
          <div className="px-3 py-2">
            <Input className="h-8 rounded-md bg-sidebar-accent/50 border-0 text-xs" placeholder="Search people..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} autoFocus />
          </div>
          <ScrollArea className="flex-1 px-2">
            {availableUsers.map((u) => (
              <button key={u.id} onClick={() => handleStartDm(u.id)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-sidebar-accent transition-colors">
                <Avatar className="size-6"><AvatarFallback className="text-[9px] font-bold" style={{ backgroundColor: u.avatarColor, color: u.textColor }}>{u.avatarInitials}</AvatarFallback></Avatar>
                <div className="text-left min-w-0">
                  <p className="text-xs font-medium truncate">{u.name}</p>
                  <p className="text-[10px] text-sidebar-foreground/50 truncate">{formatUsername(u.username, u.name)}</p>
                </div>
              </button>
            ))}
            {availableUsers.length === 0 && <p className="text-center text-xs text-sidebar-foreground/40 py-8">No users found</p>}
          </ScrollArea>
        </div>
      )}

      {/* Voice Connection Bar */}
      <VoiceConnectionBar channelName={
        currentVoiceChannelId
          ? state.myChannels.find((ch) => ch.id === currentVoiceChannelId)?.name
          : undefined
      } />

      {/* User footer */}
      <div className="px-3 py-2 border-t border-sidebar-border flex items-center gap-2">
        <Avatar className="size-8 cursor-pointer" onClick={() => setSettingsOpen(true)}>
          {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name} className="object-cover" />}
          <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: user?.avatarColor, color: user?.textColor }}>{user?.avatarInitials}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">{user?.name || formatUsername(user?.username, user?.name)}</p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1 hover:opacity-80 transition-opacity">
                <span className={cn(
                  'size-1.5 rounded-full',
                  user?.status === 'idle' ? 'bg-amber-400' :
                  user?.status === 'offline' ? 'bg-muted-foreground/40' : 'bg-green-500'
                )} />
                <span className="text-[10px] text-sidebar-foreground/60">
                  {user?.status === 'idle' ? 'Idle' :
                   user?.status === 'offline' ? 'Invisible' : 'Online'}
                </span>
                <ChevronDown className="size-2.5 text-sidebar-foreground/40" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44 rounded-xl">
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-xs"
                onClick={() => updateProfile({ status: 'online' })}
              >
                <Circle className="size-3 fill-green-500 text-green-500" /> Online
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-xs"
                onClick={() => updateProfile({ status: 'idle' })}
              >
                <Moon className="size-3 text-amber-400" /> Idle
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-xs"
                onClick={() => updateProfile({ status: 'offline' })}
              >
                <MinusCircle className="size-3 text-muted-foreground/50" /> Invisible
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <button
          onClick={toggleMic}
          className={cn(
            'size-7 rounded-md flex items-center justify-center transition-colors shrink-0',
            micMuted ? 'bg-destructive/20 text-destructive' : 'text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent',
          )}
          title={micMuted ? 'Unmute' : 'Mute'}
        >
          {micMuted ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        </button>
        <button
          onClick={toggleDeafen}
          className={cn(
            'size-7 rounded-md flex items-center justify-center transition-colors shrink-0',
            deafened ? 'bg-destructive/20 text-destructive' : 'text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent',
          )}
          title={deafened ? 'Undeafen' : 'Deafen'}
        >
          {deafened ? <HeadphoneOff className="size-3.5" /> : <Headphones className="size-3.5" />}
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="size-7 rounded-md flex items-center justify-center transition-colors shrink-0 text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent"
          title="User Settings"
        >
          <Settings className="size-3.5" />
        </button>
      </div>

      <SettingsPage open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CreateChannelDialog open={createChannelOpen} onClose={() => { setCreateChannelOpen(false); setCreateChanCatId(undefined); loadCategories(); }} serverId={isGroupView ? selectedServer.id : undefined} categoryId={createChanCatId} />
      <EditChannelDialog open={!!editingChannel} onClose={() => setEditingChannel(null)} channel={editingChannel} />
      {isGroupView && selectedServer && (
        <InviteCodeDialog
          open={inviteDialogOpen}
          onClose={() => setInviteDialogOpen(false)}
          serverId={selectedServer.id}
          serverName={selectedServer.name}
        />
      )}
      {isGroupView && selectedServer && (
        <ServerSettingsDialog
          open={state.serverSettingsOpen}
          onClose={() => setServerSettingsOpen(false)}
          serverId={selectedServer.id}
          isAdmin={canManageChannels}
        />
      )}

      {/* Channel context menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }} />
          <div
            className="fixed z-[101] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            {contextMenu.type === 'channel' && contextMenu.channel && (
              <>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { setEditingChannel(contextMenu.channel!); setContextMenu(null); }}
                >
                  <Pencil className="size-3.5" /> Edit Channel
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors text-destructive"
                  onClick={() => { leaveChannel(contextMenu.channel!.id); setContextMenu(null); }}
                >
                  <LogOut className="size-3.5" /> Leave Channel
                </button>
              </>
            )}
            {contextMenu.type === 'category' && (
              <>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { setCreateChanCatId(undefined); setCreateChannelOpen(true); setContextMenu(null); }}
                >
                  <Plus className="size-3.5" /> Create Channel
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { handleCreateCategory(); setContextMenu(null); }}
                >
                  <FolderPlus className="size-3.5" /> Create Category
                </button>
              </>
            )}
            {contextMenu.type === 'categoryItem' && contextMenu.category && (
              <>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { setCreateChanCatId(contextMenu.category!.id); setCreateChannelOpen(true); setContextMenu(null); }}
                >
                  <Plus className="size-3.5" /> Create Channel
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { setEditingCatId(contextMenu.category!.id); setEditingCatName(contextMenu.category!.name); setContextMenu(null); }}
                >
                  <Pencil className="size-3.5" /> Edit Category
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors text-destructive"
                  onClick={() => { handleDeleteCategory(contextMenu.category!.id); setContextMenu(null); }}
                >
                  <Trash2 className="size-3.5" /> Delete Category
                </button>
              </>
            )}
            {contextMenu.type === 'sidebar' && (
              <>
                {canManageChannels && (
                  <>
                    <button
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                      onClick={() => { setCreateChanCatId(undefined); setCreateChannelOpen(true); setContextMenu(null); }}
                    >
                      <Plus className="size-3.5" /> Create Channel
                    </button>
                    <button
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                      onClick={() => { handleCreateCategory(); setContextMenu(null); }}
                    >
                      <FolderPlus className="size-3.5" /> Create Category
                    </button>
                    <div className="border-t border-border my-1" />
                  </>
                )}
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => { setInviteDialogOpen(true); setContextMenu(null); }}
                >
                  <Link className="size-3.5" /> Invite People
                </button>
                {canManageChannels && (
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { setServerSettingsOpen(true); setContextMenu(null); }}
                  >
                    <Settings className="size-3.5" /> Server Settings
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* DM user context menu */}
      {dmContextMenu && (
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setDmContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setDmContextMenu(null); }} />
          <div
            className="fixed z-[101] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
            style={{
              left: Math.min(dmContextMenu.x, typeof window !== 'undefined' ? window.innerWidth - 208 : 400),
              top: (() => {
                const menuH = 180;
                const y = dmContextMenu.y;
                return typeof window !== 'undefined' && y + menuH > window.innerHeight
                  ? Math.max(y - menuH, 8) : y;
              })(),
            }}
          >
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => {
                setViewProfilePos({ x: dmContextMenu.x, y: dmContextMenu.y });
                setViewProfileUser(dmContextMenu.user);
                setDmContextMenu(null);
              }}
            >
              <Info className="size-3.5" /> View Profile
            </button>
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => { selectDm(dmContextMenu.convId); setDmContextMenu(null); }}
            >
              <MessageSquare className="size-3.5" /> Message
            </button>
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => { const uname = dmContextMenu.user.username || dmContextMenu.user.name; navigator.clipboard.writeText(uname?.startsWith('@') ? uname : `@${uname}`); setDmContextMenu(null); }}
            >
              <Copy className="size-3.5" /> Copy Username
            </button>
            <div className="border-t border-border my-1" />
            <button
              className={cn(
                'w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors',
                state.blockedUsers.some((b: any) => b.addresseeId === dmContextMenu.user.id)
                  ? 'text-amber-500'
                  : 'text-destructive',
              )}
              onClick={async () => {
                const uid = dmContextMenu.user.id;
                const isBlocked = state.blockedUsers.some((b: any) => b.addresseeId === uid);
                setDmContextMenu(null);
                if (isBlocked) {
                  await unblockUser(uid);
                } else {
                  await blockUser(uid);
                }
              }}
            >
              {state.blockedUsers.some((b: any) => b.addresseeId === dmContextMenu.user.id) ? (
                <><ShieldOff className="size-3.5" /> Unblock</>
              ) : (
                <><Ban className="size-3.5" /> Block</>
              )}
            </button>
          </div>
        </>
      )}

      {/* View profile panel (DM sidebar) */}
      {viewProfileUser && (
        <FullProfilePanel
          user={viewProfileUser}
          onClose={() => setViewProfileUser(null)}
          onSendMessage={() => {
            startNewChat(viewProfileUser.id);
            setViewProfileUser(null);
          }}
        />
      )}
    </aside>
  );
};

/* -- Nav Item -- */
const NavItem: React.FC<{ icon: React.FC<any>; label: string; badge?: number; active?: boolean; onClick?: () => void }> = React.memo(({ icon: Icon, label, badge, active, onClick }) => (
  <button
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-2 px-2 py-[5px] text-sm rounded-md sidebar-item',
      active
        ? 'bg-sidebar-primary text-sidebar-primary-foreground'
        : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
    )}
  >
    <Icon className="size-4 shrink-0 opacity-70" />
    <span className="truncate">{label}</span>
    {badge != null && badge > 0 && <Badge className="ml-auto text-[9px]">{badge}</Badge>}
  </button>
));

/* -- Section Header -- */
const SectionHeader: React.FC<{ label: string; open: boolean; onToggle: () => void; onAdd: () => void; onContextMenu?: (e: React.MouseEvent) => void; canAdd?: boolean }> = React.memo(({ label, open, onToggle, onAdd, onContextMenu, canAdd = true }) => (
  <div
    className="flex items-center justify-between px-4 py-0.5 group"
    onContextMenu={onContextMenu}
  >
    <button onClick={onToggle} className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors">
      <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
      {label}
    </button>
    {canAdd && (
      <Button variant="ghost" size="icon" className="size-5 text-sidebar-foreground/40 hover:text-sidebar-foreground opacity-0 group-hover:opacity-100 transition-opacity" onClick={onAdd}>
        <Plus className="size-3" />
      </Button>
    )}
  </div>
));

/* -- Channel List Skeleton -- */
const ChannelListSkeleton: React.FC = () => (
  <div className="px-3 py-1 space-y-2 animate-in fade-in duration-150" aria-hidden="true">
    {Array.from({ length: 8 }).map((_, index) => (
      <div key={index} className="flex items-center gap-2 px-1">
        <div className="size-3.5 rounded-sm bg-sidebar-accent/60 animate-pulse shrink-0" />
        <div
          className="h-3 rounded-full bg-sidebar-accent/60 animate-pulse"
          style={{ width: `${56 + ((index * 11) % 30)}%` }}
        />
      </div>
    ))}
  </div>
);

/* -- Channel Item -- */
const ChannelItem: React.FC<{
  ch: Channel;
  active: boolean;
  unread: number;
  onClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  voiceUserIds?: string[];
  serverMembers?: any[];
  fallbackUsers?: Record<string, AppUser>;
  onVoiceUserClick?: (user: AppUser, e: React.MouseEvent) => void;
  locked?: boolean;
}> = React.memo(({ ch, active, unread, onClick, onContextMenu, voiceUserIds, serverMembers, fallbackUsers, onVoiceUserClick, locked = false }) => {
  const { participants, voiceChannelId } = useStream();
  const isVoice = ch.kind === 'voice';
  const voiceUsers = useMemo(() => {
    if (!isVoice || !voiceUserIds?.length) return [];
    return voiceUserIds.map((uid) => {
      const member = serverMembers?.find((m: any) => m.userId === uid || m.user?.id === uid);
      const fallback = fallbackUsers?.[uid];
      return (member?.user || fallback || { id: uid, name: 'User', avatarInitials: 'U', avatarColor: '#5865f2', textColor: '#fff' }) as AppUser;
    });
  }, [isVoice, voiceUserIds, serverMembers, fallbackUsers]);

  return (
    <div>
      <div
        data-channel-item
        className={cn(
          'group/ch w-full flex items-center gap-2 px-4 py-[5px] text-sm transition-colors',
          locked ? 'text-sidebar-foreground/30 cursor-not-allowed' :
          active ? 'bg-sidebar-primary text-sidebar-primary-foreground cursor-pointer' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground cursor-pointer',
        )}
        onClick={locked ? undefined : onClick}
        onContextMenu={locked ? undefined : onContextMenu}
      >
        {isVoice ? <Volume2 className="size-3.5 shrink-0 opacity-70" /> : ch.type === 'private' ? <Lock className="size-3.5 shrink-0 opacity-70" /> : <Hash className="size-3.5 shrink-0 opacity-70" />}
        <span className={cn('truncate flex-1', unread > 0 && !locked && 'font-bold')}>{ch.name}</span>
        {locked && <Lock className="size-3 shrink-0 opacity-40" />}
        {!locked && !isVoice && unread > 0 && (
          <Badge className="ml-auto size-[18px] rounded-full flex items-center justify-center p-0 text-[9px] font-bold bg-destructive text-destructive-foreground">{unread}</Badge>
        )}
        {isVoice && voiceUsers.length > 0 && (
          <span className="text-[10px] text-green-400 font-medium ml-auto">{voiceUsers.length}</span>
        )}
      </div>
      {/* Voice channel connected users */}
      {isVoice && voiceUsers.length > 0 && (
        <div className="ml-7 mr-2 mb-1 space-y-0.5">
          {voiceUsers.map((u: any) => {
            const participant = voiceChannelId === ch.id ? participants.find(p => p.userId === u.id) : null;
            const isSpeaking = participant?.isSpeaking ?? false;
            const isMuted = participant ? !participant.audioStream : false;
            return (
              <div
                key={u.id}
                className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent/50 transition-colors cursor-pointer"
                onClick={(e) => onVoiceUserClick?.(u as AppUser, e)}
              >
                <Avatar className={cn("size-6 transition-all duration-200", isSpeaking ? "ring-2 ring-green-500 ring-offset-1 ring-offset-sidebar" : "")}>
                  {u.avatarUrl && <AvatarImage src={u.avatarUrl} />}
                  <AvatarFallback
                    className="text-[9px] font-bold"
                    style={{ backgroundColor: u.avatarColor, color: u.textColor }}
                  >
                    {u.avatarInitials}
                  </AvatarFallback>
                </Avatar>
                <span className={cn("text-xs truncate flex-1 transition-colors", isSpeaking ? "text-foreground font-medium" : "text-sidebar-foreground/70")}>{u.name}</span>
                {isMuted && <MicOff className="size-3 text-sidebar-foreground/40 shrink-0" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

/* -- Voice Connection Bar (bottom of sidebar) -- */
const VoiceConnectionBar: React.FC<{ channelName?: string }> = ({ channelName }) => {
  const { inCall, leaveCall, voiceChannelId, callMode } = useStream();

  if (!inCall) return null;

  return (
    <div className="border-t border-sidebar-border bg-sidebar">
      <div className="px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-semibold text-green-400">
                {callMode === 'dm' ? 'DM Call' : 'Voice Connected'}
              </span>
            </div>
            {(voiceChannelId || callMode === 'dm') && (
              <p className="text-[10px] text-sidebar-foreground/40 truncate mt-0.5">
                {callMode === 'dm' ? 'Direct Message' : channelName || 'Voice Channel'}
              </p>
            )}
          </div>
          <button
            onClick={() => leaveCall()}
            className="size-7 rounded-md bg-sidebar-accent hover:bg-destructive/20 flex items-center justify-center transition-colors group"
            title="Disconnect"
          >
            <PhoneOff className="size-3.5 text-sidebar-foreground/50 group-hover:text-destructive" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default WorkspaceSidebar;
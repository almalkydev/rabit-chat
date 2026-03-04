import React, { useEffect, useMemo, useState } from 'react';
import type { User } from '../types';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  X,
  MessageSquare,
  UserPlus,
  UserMinus,
  Circle,
  Moon,
  MinusCircle,
  Phone,
  Calendar,
  AtSign,
  Shield,
  Copy,
  Check,
} from 'lucide-react';
import { BlockButton } from './BlockButton';

interface FullProfilePanelProps {
  user: User;
  onClose: () => void;
  onSendMessage?: () => void;
}

const FullProfilePanel: React.FC<FullProfilePanelProps> = ({ user: profileUserProp, onClose, onSendMessage }) => {
  const { state, sendFriendRequest, removeFriend, startNewChat } = useApp();
  const currentUser = state.user;
  const [profileUser, setProfileUser] = useState<User>(profileUserProp);
  const isSelf = currentUser?.id === profileUser.id;
  const [copied, setCopied] = React.useState(false);
  const [mutualServers, setMutualServers] = useState<{ id: string; name: string }[]>([]);

  // Fetch fresh user data on mount to get latest avatar/banner
  useEffect(() => {
    let cancelled = false;
    const fetchFresh = async () => {
      try {
        const fresh = await api.getUser(profileUserProp.id);
        if (!cancelled && fresh) setProfileUser(fresh);
      } catch { /* use prop data as fallback */ }
    };
    fetchFresh();
    return () => { cancelled = true; };
  }, [profileUserProp.id]);

  // Get online status — prefer real-time userStatuses, then onlineUsers list, then prop
  const rawStatus = state.userStatuses[profileUser.id] ?? profileUser.status ?? 'offline';
  const inOnlineList = state.onlineUsers.includes(profileUser.id);
  const effectiveStatus = rawStatus === 'online' ? 'online'
    : rawStatus === 'idle' ? 'idle'
    : inOnlineList ? 'online'
    : 'offline';
  const isOnline = effectiveStatus === 'online';
  const isIdle = effectiveStatus === 'idle';

  // Friend status
  const friendship = useMemo(() => {
    return state.friends.find(
      (f: any) => f.requesterId === profileUser.id || f.addresseeId === profileUser.id
    );
  }, [state.friends, profileUser.id]);

  const isFriend = friendship?.status === 'accepted';
  const isPending = friendship?.status === 'pending';

  // Fetch mutual servers on mount
  useEffect(() => {
    if (isSelf || !profileUser.id) return;
    let cancelled = false;
    const fetchMutual = async () => {
      const results: { id: string; name: string }[] = [];
      for (const server of state.servers) {
        try {
          const members = await api.getServerMembers(server.id);
          if (members.some((m: any) => m.userId === profileUser.id)) {
            results.push({ id: server.id, name: server.name });
          }
        } catch { /* ignore */ }
      }
      if (!cancelled) setMutualServers(results);
    };
    fetchMutual();
    return () => { cancelled = true; };
  }, [profileUser.id, isSelf, state.servers]);

  // Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopyUsername = () => {
    const uname = profileUser.username?.startsWith('@') ? profileUser.username : `@${profileUser.username}`;
    navigator.clipboard.writeText(uname);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendMessage = () => {
    if (onSendMessage) {
      onSendMessage();
    } else {
      startNewChat(profileUser.id);
    }
    onClose();
  };

  const statusIcon = isOnline ? (
    <Circle className="size-3 fill-green-500 text-green-500" />
  ) : isIdle ? (
    <Moon className="size-3 text-amber-400" />
  ) : (
    <MinusCircle className="size-3 text-muted-foreground/40" />
  );

  const statusText = isOnline ? 'Online' : isIdle ? 'Idle' : 'Offline';

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Panel - centered overlay, not full screen but significantly larger */}
      <div className="fixed inset-0 z-[201] flex items-center justify-center p-8 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-scale-in"
          style={{ maxHeight: 'calc(100vh - 64px)' }}
        >
          {/* Banner */}
          <div
            className="relative h-32 w-full overflow-hidden"
            style={profileUser.bannerUrl ? undefined : getBannerStyle(profileUser.bannerColor)}
          >
            {profileUser.bannerUrl && (
              <img src={profileUser.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
            )}
            {/* Close button */}
            <button
              className="absolute top-3 right-3 size-8 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center transition-colors backdrop-blur-sm"
              onClick={onClose}
            >
              <X className="size-4 text-white" />
            </button>

            {/* Status badge on banner */}
            <div className="absolute bottom-3 right-3">
              <Badge
                variant="secondary"
                className={cn(
                  'text-[10px] px-2 py-0.5 gap-1 backdrop-blur-sm',
                  isOnline ? 'bg-green-500/20 text-green-100 border-green-500/30' :
                  isIdle ? 'bg-amber-500/20 text-amber-100 border-amber-500/30' :
                  'bg-black/20 text-white/70 border-white/10',
                )}
              >
                {statusIcon}
                {statusText}
              </Badge>
            </div>
          </div>

          {/* Profile info */}
          <div className="relative px-6">
            {/* Avatar overlapping banner */}
            <div className="flex items-end gap-4 -mt-10">
              <Avatar className="size-20 ring-4 ring-card shrink-0">
                {profileUser.avatarUrl && (
                  <AvatarImage src={profileUser.avatarUrl} alt={profileUser.name} className="object-cover" />
                )}
                <AvatarFallback
                  className="text-2xl font-bold"
                  style={{ backgroundColor: profileUser.avatarColor, color: profileUser.textColor }}
                >
                  {profileUser.avatarInitials}
                </AvatarFallback>
              </Avatar>

              {/* Action buttons */}
              {!isSelf && (
                <div className="flex items-center gap-2 pb-1 ml-auto">
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5 rounded-lg"
                    onClick={handleSendMessage}
                  >
                    <MessageSquare className="size-3.5" />
                    Message
                  </Button>
                  {!isFriend && !isPending && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5 rounded-lg"
                      onClick={() => sendFriendRequest(profileUser.id)}
                    >
                      <UserPlus className="size-3.5" />
                      Add Friend
                    </Button>
                  )}
                  {isPending && (
                    <Badge variant="secondary" className="text-[10px] px-2 py-1">
                      Pending
                    </Badge>
                  )}
                  {isFriend && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5 rounded-lg text-destructive hover:text-destructive"
                      onClick={() => removeFriend(friendship!.id)}
                    >
                      <UserMinus className="size-3.5" />
                      Remove
                    </Button>
                  )}
                </div>
              )}
              {isSelf && (
                <Badge variant="secondary" className="text-[10px] px-2 py-1 mb-1 ml-auto">
                  This is you
                </Badge>
              )}
            </div>

            {/* Name & username */}
            <div className="mt-4">
              <h2 className="text-xl font-bold text-foreground">{profileUser.name}</h2>
              <button
                onClick={handleCopyUsername}
                className="flex items-center gap-1 group hover:opacity-80 transition-opacity mt-0.5"
              >
                <span className="text-sm text-muted-foreground">
                  {profileUser.username?.startsWith('@') ? profileUser.username : `@${profileUser.username}`}
                </span>
                {copied ? (
                  <Check className="size-3 text-green-500" />
                ) : (
                  <Copy className="size-3 text-muted-foreground/0 group-hover:text-muted-foreground/60 transition-colors" />
                )}
              </button>
            </div>

            {/* Status message */}
            {profileUser.statusMessage && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-muted/50 border border-border/50">
                <p className="text-xs text-muted-foreground italic">{profileUser.statusMessage}</p>
              </div>
            )}
          </div>

          <ScrollArea className="max-h-[300px]">
            <div className="px-6 pb-6">
              <Separator className="my-4" />

              {/* Bio section */}
              {profileUser.bio && (
                <div className="mb-4">
                  <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">About Me</h4>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{profileUser.bio}</p>
                </div>
              )}

              {/* Details */}
              <div className="space-y-3">
                <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Details</h4>

                <div className="grid gap-2.5">
                  <DetailRow icon={AtSign} label="Username" value={profileUser.username?.startsWith('@') ? profileUser.username : `@${profileUser.username}`} />

                  {profileUser.phone && <DetailRow icon={Phone} label="Phone" value={profileUser.phone} />}
                  <DetailRow
                    icon={Calendar}
                    label="Member Since"
                    value={profileUser.lastSeen ? new Date(profileUser.lastSeen).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Unknown'}
                  />
                </div>
              </div>

              {/* Mutual servers */}
              {!isSelf && state.servers.length > 0 && (
                <>
                  <Separator className="my-4" />
                  <div>
                    <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">Mutual Servers</h4>
                    <div className="flex flex-wrap gap-2">
                      {mutualServers.map((s) => (
                        <Badge key={s.id} variant="outline" className="text-[10px] px-2 py-1 gap-1">
                          <Shield className="size-2.5" />
                          {s.name}
                        </Badge>
                      ))}
                      {mutualServers.length === 0 && (
                        <span className="text-xs text-muted-foreground/50">No mutual servers</span>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Block / Unblock action */}
              {!isSelf && (
                <>
                  <Separator className="my-4" />
                  <BlockButton
                    userId={profileUser.id}
                    variant="ghost"
                    size="sm"
                    className="w-full h-8 text-xs gap-1.5"
                    showText={true}
                  />
                </>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </>
  );
};

/* ── Detail row sub-component ── */
const DetailRow: React.FC<{ icon: React.FC<any>; label: string; value: string }> = React.memo(({ icon: Icon, label, value }) => (
  <div className="flex items-center gap-3">
    <div className="size-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
      <Icon className="size-3.5 text-muted-foreground" />
    </div>
    <div className="min-w-0">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className="text-xs font-medium text-foreground truncate">{value}</p>
    </div>
  </div>
));

DetailRow.displayName = 'DetailRow';

export default FullProfilePanel;

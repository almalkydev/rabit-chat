import React, { useState, useMemo, useCallback } from 'react';
import { useApp } from '../contexts/AppContext';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Plus, Settings, LogOut, Link } from 'lucide-react';
import InviteCodeDialog from './InviteCodeDialog';
import rabbitLogo from './logo/rabbitlogo.png';

interface Props {
  onCreateGroup: () => void;
}

/* ── Extracted ServerIcon with React.memo ── */
const ServerIcon: React.FC<{
  server: { id: string; name: string; iconUrl?: string; };
  isActive: boolean;
  onSelect: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, server: { id: string; name: string }) => void;
}> = React.memo(({ server, isActive, onSelect, onContextMenu }) => {
  const initial = (server.name || '?').charAt(0).toUpperCase();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="relative group">
          {/* Active indicator pill */}
          <div
            className={cn(
              'absolute -left-3 top-1/2 -translate-y-1/2 w-1 rounded-r-full bg-sidebar-foreground transition-all',
              isActive ? 'h-9' : 'h-0 group-hover:h-5',
            )}
          />
          <button
            onClick={() => onSelect(server.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              onContextMenu(e, server);
            }}
            className={cn(
              'size-11 rounded-2xl flex items-center justify-center transition-all duration-200 hover:rounded-xl text-sm font-bold',
              isActive
                ? 'bg-sidebar-primary text-sidebar-primary-foreground rounded-xl'
                : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground',
            )}
            title={server.name}
          >
            {server.iconUrl ? (
              <img
                src={server.iconUrl}
                alt={server.name}
                className="size-11 rounded-2xl object-cover"
              />
            ) : (
              initial
            )}
          </button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right" className="text-xs font-medium">
        {server.name}
      </TooltipContent>
    </Tooltip>
  );
});

const GroupStrip: React.FC<Props> = React.memo(({ onCreateGroup }) => {
  const { state, selectServer, leaveServer, setServerSettingsOpen } = useApp();
  const { servers, selectedServerId } = state;
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; serverId: string; serverName: string } | null>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteServerId, setInviteServerId] = useState('');
  const [inviteServerName, setInviteServerName] = useState('');

  /* Total unread DM count */
  const dmUnreadCount = useMemo(() => {
    return Object.entries(state.unreadMap)
      .filter(([key]) => key.startsWith('conversation:'))
      .reduce((sum, [, count]) => sum + count, 0);
  }, [state.unreadMap]);

  const handleServerContextMenu = useCallback((e: React.MouseEvent, server: { id: string; name: string }) => {
    setContextMenu({ x: e.clientX, y: e.clientY, serverId: server.id, serverName: server.name });
  }, []);

  return (
    <div className="w-[68px] bg-sidebar flex flex-col items-center py-3 gap-2 shrink-0 h-full border-r border-sidebar-border overflow-y-auto no-scrollbar">
      {/* DMs button */}
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="relative">
            <button
              onClick={() => selectServer(null)}
              className={cn(
                'group/dm size-11 rounded-2xl flex items-center justify-center transition-all duration-200 hover:rounded-xl',
                selectedServerId === null
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground rounded-xl'
                  : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground',
              )}
            >
              <img src={rabbitLogo} alt="DMs" className={cn(
                "size-6 object-contain transition-all duration-200",
                selectedServerId === null
                  ? "brightness-0 invert"
                  : "group-hover/dm:brightness-0 group-hover/dm:invert"
              )} />
            </button>
            {dmUnreadCount > 0 && (
              <span className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold flex items-center justify-center px-1 ring-2 ring-sidebar">
                {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
              </span>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="text-xs font-medium">
          Direct Messages
        </TooltipContent>
      </Tooltip>

      <div className="w-8 h-px bg-sidebar-border my-0.5" />

      {/* Group icons */}
      {servers.map((server) => (
        <ServerIcon
          key={server.id}
          server={server}
          isActive={selectedServerId === server.id}
          onSelect={selectServer}
          onContextMenu={handleServerContextMenu}
        />
      ))}

      <div className="w-8 h-px bg-sidebar-border my-0.5" />

      {/* Add / Join group button */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onCreateGroup}
            className="size-11 rounded-2xl bg-sidebar-accent text-sidebar-foreground/60 hover:bg-green-600 hover:text-white hover:rounded-xl flex items-center justify-center transition-all duration-200"
          >
            <Plus className="size-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" className="text-xs font-medium">
          Add a Group
        </TooltipContent>
      </Tooltip>

      {/* Server context menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }} />
          <div
            className="fixed z-[101] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => {
                setInviteServerId(contextMenu.serverId);
                setInviteServerName(contextMenu.serverName);
                setInviteDialogOpen(true);
                setContextMenu(null);
              }}
            >
              <Link className="size-3.5" /> Invite People
            </button>
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => {
                selectServer(contextMenu.serverId);
                setServerSettingsOpen(true);
                setContextMenu(null);
              }}
            >
              <Settings className="size-3.5" /> Server Settings
            </button>
            <div className="h-px bg-border my-1" />
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors text-destructive"
              onClick={() => {
                leaveServer(contextMenu.serverId);
                setContextMenu(null);
              }}
            >
              <LogOut className="size-3.5" /> Leave Group
            </button>
          </div>
        </>
      )}

      {/* Invite dialog from context menu */}
      <InviteCodeDialog
        open={inviteDialogOpen}
        onClose={() => setInviteDialogOpen(false)}
        serverId={inviteServerId}
        serverName={inviteServerName}
      />
    </div>
  );
});

export default GroupStrip;

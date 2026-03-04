import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, X, Users } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

const JoinGroupDialog: React.FC<Props> = ({ open, onClose }) => {
  const { loadServers, loadChannels, selectServer, selectChannel } = useApp();
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setInviteCode('');
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.joinServerByCode(inviteCode.trim());
      await loadServers();
      await loadChannels();

      // Select the newly joined server
      const serverId = result?.serverId;
      if (serverId) {
        selectServer(serverId);

        // Fetch server members for online status & auto-select first channel
        try {
          const members = await api.getServerMembers(serverId);
          // Online statuses will be picked up from member user objects
        } catch { /* ignore */ }

        try {
          const channels = await api.getMyChannels();
          const serverChannels = channels.filter((ch: any) => ch.serverId === serverId);
          if (serverChannels.length > 0) {
            await selectChannel(serverChannels[0].id);
          }
        } catch { /* ignore */ }
      }

      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to join group');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative w-full max-w-md mx-4 bg-card rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-base font-semibold">Join a Group</h3>
          <Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={handleClose}>
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleJoinByCode} className="px-6 py-4 space-y-4">
          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          <div className="text-center py-4">
            <div className="size-14 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Users className="size-7 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">
              Enter an invite code to join an existing group
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Invite Code</Label>
            <Input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="h-10 rounded-xl text-center font-mono tracking-wider"
              placeholder="abc123def"
              autoFocus
              required
            />
            <p className="text-[10px] text-muted-foreground text-center">
              Ask a group member for their invite code
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={loading || !inviteCode.trim()} className="min-w-[100px]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : 'Join Group'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JoinGroupDialog;

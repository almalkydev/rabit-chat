import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { X, Loader2, Copy, Check, Trash2, Clock, Users, Link } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  serverId: string;
  serverName: string;
}

const EXPIRY_OPTIONS = [
  { label: '30 minutes', value: 30 },
  { label: '1 hour', value: 60 },
  { label: '6 hours', value: 360 },
  { label: '12 hours', value: 720 },
  { label: '1 day', value: 1440 },
  { label: '7 days', value: 10080 },
  { label: 'Never', value: 0 },
];

const MAX_USES_OPTIONS = [
  { label: 'No limit', value: 0 },
  { label: '1 use', value: 1 },
  { label: '5 uses', value: 5 },
  { label: '10 uses', value: 10 },
  { label: '25 uses', value: 25 },
  { label: '50 uses', value: 50 },
  { label: '100 uses', value: 100 },
];

interface InviteData {
  id: string;
  code: string;
  expiresAt: string | null;
  maxUses: number;
  uses: number;
  isExpired: boolean;
  isExhausted: boolean;
  createdAt: string;
  createdBy?: { name: string };
}

const InviteCodeDialog: React.FC<Props> = ({ open, onClose, serverId, serverName }) => {
  const [expiresInMinutes, setExpiresInMinutes] = useState(1440); // 1 day
  const [maxUses, setMaxUses] = useState(0); // unlimited
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [invites, setInvites] = useState<InviteData[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);

  useEffect(() => {
    if (open) {
      setGeneratedCode(null);
      setError(null);
      setCopied(false);
      loadInvites();
    }
  }, [open, serverId]);

  const loadInvites = async () => {
    setLoadingInvites(true);
    try {
      const data = await api.getServerInvites(serverId);
      setInvites(data);
    } catch {
      // silent
    } finally {
      setLoadingInvites(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.createServerInvite(serverId, { expiresInMinutes, maxUses });
      setGeneratedCode(result.code);
      await loadInvites();
    } catch (err: any) {
      setError(err.message || 'Failed to create invite');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (generatedCode) {
      navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
  };

  const handleDelete = async (inviteId: string) => {
    try {
      await api.deleteServerInvite(serverId, inviteId);
      await loadInvites();
    } catch {
      // silent
    }
  };

  const formatExpiry = (expiresAt: string | null) => {
    if (!expiresAt) return 'Never';
    const date = new Date(expiresAt);
    const now = new Date();
    if (date < now) return 'Expired';
    const diff = date.getTime() - now.getTime();
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    if (hours > 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-md mx-4 bg-card rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 fade-in duration-200 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Link className="size-4 text-primary" />
            <h3 className="text-base font-semibold">Invite to {serverName}</h3>
          </div>
          <Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          {/* Generated code display */}
          {generatedCode && (
            <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Your invite code</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-lg font-mono font-bold tracking-widest text-primary">{generatedCode}</code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  onClick={handleCopy}
                >
                  {copied ? <Check className="size-4 text-green-500" /> : <Copy className="size-4" />}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Share this code with people you want to invite.
              </p>
            </div>
          )}

          {/* Settings */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Clock className="size-3" /> Expire after
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {EXPIRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setExpiresInMinutes(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs border transition-colors',
                      expiresInMinutes === opt.value
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border hover:bg-muted/50 text-muted-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Users className="size-3" /> Max number of uses
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {MAX_USES_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMaxUses(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs border transition-colors',
                      maxUses === opt.value
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border hover:bg-muted/50 text-muted-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full rounded-xl"
            size="sm"
          >
            {loading ? <Loader2 className="size-4 animate-spin mr-2" /> : <Link className="size-4 mr-2" />}
            Generate Invite Code
          </Button>

          {/* Existing invites */}
          {invites.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Active Invites ({invites.length})
              </p>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className={cn(
                      'flex items-center gap-2 p-2 rounded-lg border text-xs',
                      inv.isExpired || inv.isExhausted
                        ? 'border-border/50 opacity-50'
                        : 'border-border',
                    )}
                  >
                    <code className="font-mono font-bold tracking-wider flex-1 truncate">{inv.code}</code>
                    <div className="flex items-center gap-1.5 text-muted-foreground shrink-0">
                      {inv.maxUses > 0 && (
                        <span className="text-[10px]">{inv.uses}/{inv.maxUses}</span>
                      )}
                      <span className="text-[10px]">{formatExpiry(inv.expiresAt)}</span>
                      <button
                        onClick={() => handleCopyCode(inv.code)}
                        className="p-0.5 rounded hover:bg-muted transition-colors"
                        title="Copy code"
                      >
                        <Copy className="size-3" />
                      </button>
                      <button
                        onClick={() => handleDelete(inv.id)}
                        className="p-0.5 rounded hover:bg-destructive/10 hover:text-destructive transition-colors"
                        title="Delete invite"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loadingInvites && invites.length === 0 && (
            <div className="flex justify-center py-4">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InviteCodeDialog;

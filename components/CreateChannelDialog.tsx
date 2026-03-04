import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Hash, Lock, X, Loader2, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onClose: () => void;
  serverId?: string;
  categoryId?: string;
}

const CreateChannelDialog: React.FC<Props> = ({ open, onClose, serverId, categoryId }) => {
  const { createChannel, selectChannel } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'public' | 'private'>('public');
  const [kind, setKind] = useState<'text' | 'voice'>('text');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setDescription('');
    setType('public');
    setKind('text');
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const ch = await createChannel({ name: name.trim(), description: description.trim() || undefined, type, kind, ...(serverId ? { serverId } : {}), ...(categoryId ? { categoryId } : {}) });
      reset();
      onClose();
      // Don't navigate to voice channels — they're joined via the call system, not as text views
      if (kind !== 'voice') {
        await selectChannel(ch.id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create channel');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative w-full max-w-md mx-4 bg-card rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-base font-semibold">Create a channel</h3>
          <Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={handleClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Name</Label>
            <div className="relative">
              {kind === 'voice' ? (
                <Volume2 className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              ) : type === 'private' ? (
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              ) : (
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              )}
              <Input
                value={name}
                onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-'))}
                className="h-10 rounded-xl pl-9"
                placeholder="e.g. plan-budget"
                maxLength={80}
                autoFocus
                required
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Lowercase letters, numbers, and hyphens
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Description (optional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl min-h-[80px] resize-none"
              placeholder="What's this channel about?"
              maxLength={500}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Channel Type</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setKind('text')}
                className={cn(
                  'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                  kind === 'text'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-border hover:bg-muted/50',
                )}
              >
                <Hash className="size-4" />
                <div>
                  <p className="font-medium text-xs">Text</p>
                  <p className="text-[10px] text-muted-foreground">Send messages</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setKind('voice')}
                className={cn(
                  'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                  kind === 'voice'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-border hover:bg-muted/50',
                )}
              >
                <Volume2 className="size-4" />
                <div>
                  <p className="font-medium text-xs">Voice</p>
                  <p className="text-[10px] text-muted-foreground">Voice & video chat</p>
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Visibility</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setType('public')}
                className={cn(
                  'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                  type === 'public'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-border hover:bg-muted/50',
                )}
              >
                <Hash className="size-4" />
                <div>
                  <p className="font-medium text-xs">Public</p>
                  <p className="text-[10px] text-muted-foreground">Anyone can join</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setType('private')}
                className={cn(
                  'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                  type === 'private'
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-border hover:bg-muted/50',
                )}
              >
                <Lock className="size-4" />
                <div>
                  <p className="font-medium text-xs">Private</p>
                  <p className="text-[10px] text-muted-foreground">Invite only</p>
                </div>
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={loading || !name.trim()} className="min-w-[100px]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : 'Create'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateChannelDialog;

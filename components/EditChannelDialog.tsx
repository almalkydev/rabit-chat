import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Hash, Lock, X, Loader2, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Channel } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  channel: Channel | null;
}

const EditChannelDialog: React.FC<Props> = ({ open, onClose, channel }) => {
  const { loadChannels } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (channel && open) {
      setName(channel.name);
      setDescription(channel.description ?? '');
      setTopic(channel.topic ?? '');
      setError(null);
    }
  }, [channel, open]);

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channel || !name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.updateChannel(channel.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        topic: topic.trim() || undefined,
      });
      await loadChannels();
      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update channel');
    } finally {
      setLoading(false);
    }
  };

  if (!open || !channel) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative w-full max-w-md mx-4 bg-card rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Pencil className="size-4 text-muted-foreground" />
            <h3 className="text-base font-semibold">Edit channel</h3>
          </div>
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
              {channel.type === 'private' ? (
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
            <Label className="text-xs text-muted-foreground">Topic</Label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-10 rounded-xl"
              placeholder="What's being discussed right now?"
              maxLength={250}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-xl min-h-[80px] resize-none"
              placeholder="What's this channel about?"
              maxLength={500}
            />
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={loading || !name.trim()} className="min-w-[100px]">
              {loading ? <Loader2 className="size-4 animate-spin" /> : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditChannelDialog;

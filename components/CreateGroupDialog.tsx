import React, { useState, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, X, Globe, Lock, Users, Plus, Gamepad2, GraduationCap, Briefcase, Heart, ChevronLeft, Camera } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ══════════════════════════ Preset Definitions ══════════════════════════ */

interface PresetDef {
  key: string;
  label: string;
  icon: React.FC<any>;
  description: string;
  color: string;
  categories: { name: string; channels: { name: string; type: string }[] }[];
  roles: { name: string; color: string }[];
}

const PRESETS: PresetDef[] = [
  {
    key: 'gaming',
    label: 'Gaming',
    icon: Gamepad2,
    description: 'For gaming communities with voice & text channels',
    color: '#6366F1',
    categories: [
      { name: 'Text Channels', channels: [{ name: 'general', type: 'public' }, { name: 'game-chat', type: 'public' }, { name: 'looking-for-group', type: 'public' }, { name: 'clips-and-highlights', type: 'public' }] },
      { name: 'Info', channels: [{ name: 'announcements', type: 'public' }, { name: 'rules', type: 'public' }] },
      { name: 'Community', channels: [{ name: 'off-topic', type: 'public' }, { name: 'memes', type: 'public' }] },
    ],
    roles: [
      { name: 'Admin', color: '#EF4444' },
      { name: 'Moderator', color: '#F59E0B' },
      { name: 'VIP', color: '#8B5CF6' },
      { name: 'Member', color: '#6B7280' },
    ],
  },
  {
    key: 'friends',
    label: 'Friends',
    icon: Heart,
    description: 'A chill hangout space for you and your friends',
    color: '#EC4899',
    categories: [
      { name: 'Hangout', channels: [{ name: 'general', type: 'public' }, { name: 'random', type: 'public' }, { name: 'photos', type: 'public' }] },
      { name: 'Activities', channels: [{ name: 'movie-night', type: 'public' }, { name: 'music', type: 'public' }, { name: 'food', type: 'public' }] },
      { name: 'Private', channels: [{ name: 'admin-chat', type: 'private' }] },
    ],
    roles: [
      { name: 'Admin', color: '#EF4444' },
      { name: 'Close Friend', color: '#EC4899' },
      { name: 'Friend', color: '#6B7280' },
    ],
  },
  {
    key: 'school',
    label: 'School',
    icon: GraduationCap,
    description: 'Organize classes, study groups, and campus life',
    color: '#10B981',
    categories: [
      { name: 'General', channels: [{ name: 'general', type: 'public' }, { name: 'announcements', type: 'public' }, { name: 'introductions', type: 'public' }] },
      { name: 'Academics', channels: [{ name: 'homework-help', type: 'public' }, { name: 'study-groups', type: 'public' }, { name: 'resources', type: 'public' }] },
      { name: 'Campus Life', channels: [{ name: 'events', type: 'public' }, { name: 'clubs', type: 'public' }, { name: 'off-topic', type: 'public' }] },
    ],
    roles: [
      { name: 'Teacher', color: '#EF4444' },
      { name: 'TA', color: '#F59E0B' },
      { name: 'Class Rep', color: '#10B981' },
      { name: 'Student', color: '#6B7280' },
    ],
  },
  {
    key: 'work',
    label: 'Work',
    icon: Briefcase,
    description: 'Professional workspace with team collaboration',
    color: '#3B82F6',
    categories: [
      { name: 'General', channels: [{ name: 'general', type: 'public' }, { name: 'announcements', type: 'public' }] },
      { name: 'Teams', channels: [{ name: 'engineering', type: 'public' }, { name: 'design', type: 'public' }, { name: 'marketing', type: 'public' }, { name: 'sales', type: 'public' }] },
      { name: 'Management', channels: [{ name: 'leadership', type: 'private' }, { name: 'hr', type: 'private' }] },
      { name: 'Social', channels: [{ name: 'watercooler', type: 'public' }, { name: 'celebrations', type: 'public' }] },
    ],
    roles: [
      { name: 'Admin', color: '#EF4444' },
      { name: 'Manager', color: '#F59E0B' },
      { name: 'Team Lead', color: '#3B82F6' },
      { name: 'Employee', color: '#6B7280' },
    ],
  },
];

/* ══════════════════════════ Component ══════════════════════════ */

interface Props {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'create' | 'join';
}

const CreateGroupDialog: React.FC<Props> = ({ open, onClose, defaultTab = 'create' }) => {
  const { createServer, loadServers, loadChannels, selectServer, selectChannel } = useApp();
  const [tab, setTab] = useState<'create' | 'join'>(defaultTab);
  const [step, setStep] = useState<'preset' | 'details'>('preset');

  // Create state
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [iconUrl, setIconUrl] = useState('');
  const [iconUploading, setIconUploading] = useState(false);
  const iconInputRef = useRef<HTMLInputElement>(null);

  // Join state
  const [inviteCode, setInviteCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setIsPublic(true);
    setInviteCode('');
    setError(null);
    setSelectedPreset(null);
    setStep('preset');
    setIconUrl('');
  };

  const handleClose = () => {
    reset();
    setTab(defaultTab);
    onClose();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const server = await createServer({ name: name.trim(), isPublic, iconUrl: iconUrl || undefined });
      const serverId = server.id;

      // Apply preset if selected
      const preset = PRESETS.find((p) => p.key === selectedPreset);
      if (preset) {
        // Create roles
        for (const role of preset.roles) {
          try {
            await api.createRole(serverId, { name: role.name, color: role.color });
          } catch { /* role may already exist */ }
        }

        // Create categories and channels
        for (const cat of preset.categories) {
          try {
            const category = await api.createCategory(serverId, cat.name);
            for (const ch of cat.channels) {
              if (ch.name === 'general') continue; // already auto-created
              try {
                await api.createChannel({
                  name: ch.name,
                  type: ch.type,
                  serverId,
                  categoryId: category.id,
                });
              } catch { /* ignore */ }
            }
          } catch { /* ignore */ }
        }

        // Reload data after preset setup
        await loadServers();
        await loadChannels();
      }

      // Auto-select server and first channel
      await selectServer(serverId);
      try {
        const channels = await api.getMyChannels();
        const serverChannels = channels.filter((ch: any) => ch.serverId === serverId);
        if (serverChannels.length > 0) {
          await selectChannel(serverChannels[0].id);
        }
      } catch { /* ignore */ }

      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.joinServerByCode(inviteCode.trim());
      await loadServers();
      await loadChannels();

      const serverId = result?.serverId || result?.id;
      if (serverId) {
        await selectServer(serverId);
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

  const activePreset = PRESETS.find((p) => p.key === selectedPreset);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative w-full max-w-lg mx-4 bg-card rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            {tab === 'create' && step === 'details' && (
              <Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={() => setStep('preset')}>
                <ChevronLeft className="size-4" />
              </Button>
            )}
            <h3 className="text-base font-semibold">
              {tab === 'create' ? (step === 'preset' ? 'Choose a Template' : 'Create Group') : 'Join a Group'}
            </h3>
          </div>
          <Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={handleClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          <button
            type="button"
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors border-b-2',
              tab === 'create'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
            onClick={() => { setTab('create'); setError(null); setStep('preset'); }}
          >
            <Plus className="size-3.5" />
            Create
          </button>
          <button
            type="button"
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors border-b-2',
              tab === 'join'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
            onClick={() => { setTab('join'); setError(null); }}
          >
            <Users className="size-3.5" />
            Join
          </button>
        </div>

        {error && (
          <div className="px-6 pt-4">
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          </div>
        )}

        {tab === 'create' ? (
          step === 'preset' ? (
            /* ── Preset Selection Step ── */
            <div className="px-6 py-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                Pick a template to get started with preset channels, categories, and roles — or start from scratch.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  const selected = selectedPreset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => setSelectedPreset(selected ? null : preset.key)}
                      className={cn(
                        'flex flex-col items-start gap-2 p-3.5 rounded-xl border text-left transition-all duration-150',
                        selected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                          : 'border-border hover:bg-muted/50 hover:border-muted-foreground/20',
                      )}
                    >
                      <div
                        className="size-9 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${preset.color}15`, color: preset.color }}
                      >
                        <Icon className="size-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{preset.label}</p>
                        <p className="text-[10px] text-muted-foreground leading-relaxed mt-0.5">{preset.description}</p>
                      </div>
                      {selected && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {preset.categories.map((cat) => (
                            <span key={cat.name} className="text-[9px] bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">
                              {cat.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="min-w-[120px]"
                  onClick={() => setStep('details')}
                >
                  {selectedPreset ? 'Continue' : 'Start from Scratch'}
                </Button>
              </div>
            </div>
          ) : (
            /* ── Details Step ── */
            <form onSubmit={handleCreate} className="px-6 py-4 space-y-4">
              {activePreset && (
                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-muted/30 border border-border/50">
                  <div
                    className="size-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${activePreset.color}15`, color: activePreset.color }}
                  >
                    <activePreset.icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{activePreset.label} Template</p>
                    <p className="text-[10px] text-muted-foreground">
                      {activePreset.categories.reduce((n, c) => n + c.channels.length, 0)} channels · {activePreset.roles.length} roles
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Group name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 rounded-xl"
                  placeholder={activePreset ? `My ${activePreset.label} Server` : 'e.g. Marketing team'}
                  maxLength={80}
                  autoFocus
                  required
                />
              </div>

              {/* Group icon upload */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Group Icon (optional)</Label>
                <div className="flex items-center gap-3">
                  <div className="relative group">
                    {iconUrl ? (
                      <img src={iconUrl} alt="" className="size-14 rounded-full object-cover" />
                    ) : (
                      <div className="size-14 rounded-full bg-muted flex items-center justify-center text-lg font-bold text-muted-foreground">
                        {name ? name.charAt(0).toUpperCase() : '?'}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => iconInputRef.current?.click()}
                      disabled={iconUploading}
                      className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                    >
                      {iconUploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                    </button>
                    <input
                      ref={iconInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        e.target.value = '';
                        setIconUploading(true);
                        try {
                          const result = await api.uploadImage(f, 'servers');
                          setIconUrl(result.url);
                        } catch { /* ignore */ }
                        finally { setIconUploading(false); }
                      }}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => iconInputRef.current?.click()} disabled={iconUploading}>
                      {iconUploading ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                      Upload
                    </Button>
                    {iconUrl && (
                      <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setIconUrl('')}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Visibility</Label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPublic(true)}
                    className={cn(
                      'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                      isPublic
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-border hover:bg-muted/50',
                    )}
                  >
                    <Globe className="size-4" />
                    <div>
                      <p className="font-medium text-xs">Public</p>
                      <p className="text-[10px] text-muted-foreground">Anyone can find and join</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublic(false)}
                    className={cn(
                      'flex-1 flex items-center gap-2 p-3 rounded-xl border text-left transition-colors text-sm',
                      !isPublic
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-border hover:bg-muted/50',
                    )}
                  >
                    <Lock className="size-4" />
                    <div>
                      <p className="font-medium text-xs">Private</p>
                      <p className="text-[10px] text-muted-foreground">Invite code required</p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={handleClose} disabled={loading}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={loading || !name.trim()} className="min-w-[100px]">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : 'Create Group'}
                </Button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleJoin} className="px-6 py-4 space-y-4">
            <div className="text-center py-2">
              <div className="size-12 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Users className="size-6 text-muted-foreground" />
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
        )}
      </div>
    </div>
  );
};

export default CreateGroupDialog;

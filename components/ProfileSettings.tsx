import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { X, Loader2, Check, Camera, Image as ImageIcon, Trash2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';

const SOLID_COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#6366f1'];
const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
];

interface Props {
  open: boolean;
  onClose: () => void;
}

const ProfileSettings: React.FC<Props> = ({ open, onClose }) => {
  const { state, updateProfile } = useApp();
  const user = state.user;
  const [name, setName] = useState(user?.name ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [bannerColor, setBannerColor] = useState(user?.bannerColor ?? '#3b82f6');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl ?? '');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  // Reset form when user or open state changes
  useEffect(() => {
    if (open) {
      setName(user?.name ?? '');
      setUsername(user?.username ?? '');
      setPhone(user?.phone ?? '');
      setBio(user?.bio ?? '');
      setBannerColor(user?.bannerColor ?? '#3b82f6');
      setAvatarUrl(user?.avatarUrl ?? '');
      setBannerUrl(user?.bannerUrl ?? '');
      setError(null);
      setSaved(false);
    }
  }, [user, open]);

  // Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleImageUpload = async (file: File, type: 'avatar' | 'banner') => {
    setUploading(true);
    setError(null);
    try {
      const folder = type === 'avatar' ? 'avatars' : 'banners';
      const result = await api.uploadImage(file, folder);
      if (type === 'avatar') {
        setAvatarUrl(result.url);
      } else {
        setBannerUrl(result.url);
        setBannerColor(''); // Clear color when using image
      }
    } catch (e: any) {
      setError(e.message || `Failed to upload ${type}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const data: Record<string, unknown> = { name, username, phone, bio, bannerColor, avatarUrl: avatarUrl || '', bannerUrl: bannerUrl || '' };
      await updateProfile(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setLoading(false);
    }
  };

  const isDirty =
    name !== (user?.name ?? '') ||
    username !== (user?.username ?? '') ||
    phone !== (user?.phone ?? '') ||
    bio !== (user?.bio ?? '') ||
    bannerColor !== (user?.bannerColor ?? '#3b82f6') ||
    avatarUrl !== (user?.avatarUrl ?? '') ||
    bannerUrl !== (user?.bannerUrl ?? '');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <aside className="relative ml-auto w-full max-w-[400px] h-full bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-border shrink-0">
          <h3 className="text-base font-semibold text-foreground">Profile Settings</h3>
          <Button variant="ghost" size="icon" className="size-8 rounded-lg" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Body */}
        <ScrollArea className="flex-1">
          <div className="space-y-6">
            {/* Profile banner preview */}
            <div className="relative group/banner">
              <div className="h-24 w-full rounded-t-lg overflow-hidden" style={bannerUrl ? undefined : getBannerStyle(bannerColor)}>
                {bannerUrl && (
                  <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="absolute inset-0 h-24 flex items-center justify-center gap-2 opacity-0 group-hover/banner:opacity-100 bg-black/40 transition-opacity rounded-t-lg">
                <button
                  className="size-8 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center transition-colors"
                  onClick={() => bannerFileRef.current?.click()}
                  disabled={uploading}
                >
                  <ImageIcon className="size-3.5 text-white" />
                </button>
                {bannerUrl && (
                  <button
                    className="size-8 rounded-full bg-black/60 hover:bg-red-600/80 flex items-center justify-center transition-colors"
                    onClick={() => { setBannerUrl(''); setBannerColor(user?.bannerColor ?? '#3b82f6'); }}
                  >
                    <Trash2 className="size-3.5 text-white" />
                  </button>
                )}
              </div>
              <input
                ref={bannerFileRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageUpload(f, 'banner');
                  e.target.value = '';
                }}
              />
              <div className="absolute -bottom-7 left-6 group/avatar">
                <Avatar className="size-14 ring-4 ring-card">
                  {avatarUrl ? (
                    <AvatarImage src={avatarUrl} alt={user?.name} className="object-cover" />
                  ) : null}
                  <AvatarFallback
                    className="text-lg font-bold"
                    style={{ backgroundColor: user?.avatarColor, color: user?.textColor }}
                  >
                    {user?.avatarInitials}
                  </AvatarFallback>
                </Avatar>
                <button
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity"
                  onClick={() => avatarFileRef.current?.click()}
                  disabled={uploading}
                >
                  <Camera className="size-4 text-white" />
                </button>
                {avatarUrl && (
                  <button
                    className="absolute -top-1 -right-1 size-5 rounded-full bg-destructive flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity shadow"
                    onClick={() => setAvatarUrl('')}
                  >
                    <X className="size-3 text-white" />
                  </button>
                )}
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f, 'avatar');
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
            <div className="pt-6 px-6">
              <p className="text-sm font-semibold text-foreground">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.username?.startsWith('@') ? user.username : `@${user?.username}`}</p>
            </div>

            <div className="px-6 space-y-6">
            <Separator />

            {/* Error */}
            {error && (
              <Alert variant="destructive" className="rounded-xl">
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            {/* Form */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ps-name" className="text-xs text-muted-foreground">Full name</Label>
                <Input id="ps-name" value={name} onChange={(e) => setName(e.target.value)} className="h-10 rounded-xl" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ps-user" className="text-xs text-muted-foreground">Username</Label>
                <Input id="ps-user" value={username} onChange={(e) => setUsername(e.target.value)} className="h-10 rounded-xl" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ps-phone" className="text-xs text-muted-foreground">Phone</Label>
                <Input id="ps-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-10 rounded-xl" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ps-bio" className="text-xs text-muted-foreground">Bio</Label>
                <Textarea
                  id="ps-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="rounded-xl min-h-[100px] resize-none"
                  placeholder="Tell people about yourself…"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Profile Banner</Label>

                {/* Image upload option */}
                <div className="flex items-center gap-2 mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => bannerFileRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? <Loader2 className="size-3 animate-spin" /> : <ImageIcon className="size-3" />}
                    Upload Image / GIF
                  </Button>
                  {bannerUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-destructive gap-1"
                      onClick={() => { setBannerUrl(''); setBannerColor(user?.bannerColor ?? '#3b82f6'); }}
                    >
                      <Trash2 className="size-3" /> Remove Image
                    </Button>
                  )}
                </div>

                {!bannerUrl && (
                  <>
                    {/* Solid colors */}
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-3">Solid Colors</p>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={bannerColor.startsWith('#') ? bannerColor : '#3b82f6'}
                    onChange={(e) => setBannerColor(e.target.value)}
                    className="size-10 rounded-lg border border-border cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SOLID_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBannerColor(c)}
                        className={cn(
                          'size-7 rounded-lg border-2 transition-all',
                          bannerColor === c ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                
                {/* Gradient presets */}
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-3">Gradients</p>
                <div className="flex flex-wrap gap-1.5">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setBannerColor(g)}
                      className={cn(
                        'size-7 rounded-lg border-2 transition-all',
                        bannerColor === g ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                      )}
                      style={{ background: g }}
                    />
                  ))}
                </div>
                  </>
                )}
              </div>
            </div>
            </div>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-2 shrink-0 bg-card">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={loading || !isDirty}
            className={cn(
              'min-w-[120px] transition-all',
              saved && 'bg-green-600 hover:bg-green-600',
            )}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : saved ? (
              <span className="flex items-center gap-1.5">
                <Check className="size-4" /> Saved
              </span>
            ) : (
              'Save changes'
            )}
          </Button>
        </div>
      </aside>
    </div>
  );
};

export default ProfileSettings;

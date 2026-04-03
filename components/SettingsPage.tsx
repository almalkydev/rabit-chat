import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';
import type { Language } from '../contexts/I18nContext';
import { api } from '../services/api';
import type { ThemeMode } from '@/lib/themes';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';

const DocsPage = lazy(() => import('./DocsPage'));

/* shadcn components */
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { formatUsername } from '@/lib/utils';
import {
  User, Palette, Shield, LogOut, X, Loader2, Check, Camera, Trash2,
  Image as ImageIcon, Sun, Moon, Monitor, ChevronRight, Bell, Volume2,
  Keyboard, Globe, Eye, EyeOff, Bug, Languages, BookOpen, ChartColumn
} from 'lucide-react';

/* ── Color / gradient presets ── */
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

/* ── Sidebar nav items ── */
type SettingsTab = 'profile' | 'appearance' | 'language' | 'account' | 'docs' | 'debug' | 'analytics';

/* Debug enabled from env */
const DEBUG_ENV_ENABLED = (import.meta as any).env?.VITE_DEBUG_MODE === 'true';
const DEBUG_STORAGE_KEY = 'rabit-debug-mode';

function getDebugEnabled(): boolean {
  if (DEBUG_ENV_ENABLED) return true;
  try {
    return localStorage.getItem(DEBUG_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function isDebugMode(): boolean {
  return getDebugEnabled();
}

/* ═══════════════════════════════════════════════════════════
   SETTINGS PAGE – Full screen overlay
   ═══════════════════════════════════════════════════════════ */

interface Props {
  open: boolean;
  onClose: () => void;
}

const SettingsPage: React.FC<Props> = ({ open, onClose }) => {
  const { state } = useApp();
  const { t, dir } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  const sidebarNav: { key: SettingsTab; label: string; icon: React.ElementType; description: string }[] = [
    { key: 'profile', label: t('settings.profile'), icon: User, description: t('settings.profile.desc') },
    { key: 'appearance', label: t('settings.appearance'), icon: Palette, description: t('settings.appearance.desc') },
    { key: 'language', label: t('settings.language'), icon: Languages, description: t('settings.language.desc') },
    { key: 'account', label: t('settings.account'), icon: Shield, description: t('settings.account.desc') },
    { key: 'docs', label: t('docs.title'), icon: BookOpen, description: t('docs.subtitle') },
    ...(state.user?.isSystemAdmin
      ? [{ key: 'debug' as SettingsTab, label: t('settings.debug'), icon: Bug, description: t('settings.debug.desc') }]
      : []),
    ...(state.user?.isSystemAdmin
      ? [{
          key: 'analytics' as SettingsTab,
          label: 'Analytics',
          icon: ChartColumn,
          description: 'System user creation and growth metrics',
        }]
      : []),
  ];

  /* Enter animation */
  useEffect(() => {
    if (open) {
      setExiting(false);
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open]);

  /* Escape to close */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleClose = useCallback(() => {
    setExiting(true);
    setVisible(false);
    setTimeout(() => {
      setExiting(false);
      onClose();
    }, 250);
  }, [onClose]);

  useEffect(() => {
    if (activeTab === 'debug' && !state.user?.isSystemAdmin) {
      setActiveTab('profile');
    }
  }, [activeTab, state.user?.isSystemAdmin]);

  if (!open && !exiting) return null;

  return (
    <div
      dir={dir}
      className={cn(
        'fixed inset-0 z-[200] flex transition-all duration-300 ease-out',
        visible && !exiting ? 'opacity-100' : 'opacity-0',
      )}
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className={cn(
          'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300',
          visible && !exiting ? 'opacity-100' : 'opacity-0',
        )}
        onClick={handleClose}
      />

      {/* Settings container */}
      <div
        className={cn(
          'relative m-auto w-full max-w-[920px] h-[min(90vh,740px)] rounded-2xl bg-card border border-border shadow-2xl flex overflow-hidden transition-all duration-300 ease-out',
          visible && !exiting
            ? 'translate-y-0 scale-100'
            : 'translate-y-8 scale-95',
        )}
      >
        {/* ── Left sidebar nav ── */}
        <nav className="w-[220px] bg-sidebar border-r border-border flex flex-col shrink-0">
          <div className="px-4 pt-5 pb-3">
            <h2 className="text-sm font-bold text-sidebar-foreground tracking-wide uppercase">{t('settings.title')}</h2>
          </div>
          <div className="flex-1 px-2 space-y-0.5 overflow-y-auto">
            {sidebarNav.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200',
                  activeTab === key
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </button>
            ))}
          </div>

          {/* Logout at bottom */}
          <div className="p-2 border-t border-border">
            <LogoutButton onClose={handleClose} />
          </div>
        </nav>

        {/* ── Right content area ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="h-14 px-6 flex items-center justify-between border-b border-border shrink-0">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {sidebarNav.find(n => n.key === activeTab)?.label}
              </h3>
              <p className="text-xs text-muted-foreground -mt-0.5">
                {sidebarNav.find(n => n.key === activeTab)?.description}
              </p>
            </div>
            <Button variant="ghost" size="icon" className="size-8 rounded-lg" onClick={handleClose}>
              <X className="size-4" />
            </Button>
          </div>

          {/* Tab content with transition */}
          <div className="flex-1 min-h-0 relative overflow-hidden">
            <div
              key={activeTab}
              className="absolute inset-0 animate-[settings-fade-in_0.2s_ease-out]"
            >
              <ScrollArea className="h-full">
                <div className="px-6 py-5">
                  {activeTab === 'profile' && <ProfileTab />}
                  {activeTab === 'appearance' && <AppearanceTab />}
                  {activeTab === 'language' && <LanguageTab />}
                  {activeTab === 'account' && <AccountTab />}
                  {activeTab === 'docs' && <DocsTab />}
                  {activeTab === 'debug' && <DebugTab />}
                  {activeTab === 'analytics' && <AnalyticsTab />}
                </div>
              </ScrollArea>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   PROFILE TAB
   ═══════════════════════════════════════════════════════════ */

const ProfileTab: React.FC = () => {
  const { state, updateProfile } = useApp();
  const { t } = useI18n();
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

  useEffect(() => {
    setName(user?.name ?? '');
    setUsername(user?.username ?? '');
    setPhone(user?.phone ?? '');
    setBio(user?.bio ?? '');
    setBannerColor(user?.bannerColor ?? '#3b82f6');
    setAvatarUrl(user?.avatarUrl ?? '');
    setBannerUrl(user?.bannerUrl ?? '');
  }, [user]);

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
        setBannerColor('');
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
      const data: Record<string, unknown> = {
        phone,
        bio,
        bannerColor,
        avatarUrl: avatarUrl || '',
        bannerUrl: bannerUrl || '',
      };
      const normalizedName = name.trim();
      if (normalizedName) data.name = normalizedName;
      const normalizedUsername = username.trim();
      if (normalizedUsername) {
        data.username = normalizedUsername.startsWith('@') ? normalizedUsername : `@${normalizedUsername}`;
      } else {
        delete data.username;
      }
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

  return (
    <div className="space-y-6 max-w-xl">
      {/* ── Profile preview card ── */}
      <div className="rounded-2xl border border-border overflow-hidden bg-background shadow-sm">
        {/* Banner */}
        <div className="relative group/banner">
          <div className="h-28 w-full" style={bannerUrl ? undefined : getBannerStyle(bannerColor)}>
            {bannerUrl && (
              <img src={bannerUrl} alt="Banner" className="w-full h-full object-cover" />
            )}
          </div>
          <div className="absolute inset-0 h-28 flex items-center justify-center gap-2 opacity-0 group-hover/banner:opacity-100 bg-black/40 transition-opacity">
            <button
              className="size-9 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center transition-colors"
              onClick={() => bannerFileRef.current?.click()}
              disabled={uploading}
            >
              <ImageIcon className="size-4 text-white" />
            </button>
            {bannerUrl && (
              <button
                className="size-9 rounded-full bg-black/60 hover:bg-red-600/80 flex items-center justify-center transition-colors"
                onClick={() => { setBannerUrl(''); setBannerColor(user?.bannerColor ?? '#3b82f6'); }}
              >
                <Trash2 className="size-4 text-white" />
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

          {/* Avatar overlapping banner */}
          <div className="absolute -bottom-8 left-5 group/avatar">
            <Avatar className="size-16 ring-4 ring-background">
              {avatarUrl ? (
                <AvatarImage src={avatarUrl} alt={user?.name} className="object-cover" />
              ) : null}
              <AvatarFallback
                className="text-xl font-bold"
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
        <div className="pt-10 pb-4 px-5">
          <p className="text-sm font-semibold text-foreground">{name || user?.name}</p>
          <p className="text-xs text-muted-foreground">
            {formatUsername(username || user?.username, name || user?.name)}
          </p>
          {bio && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{bio}</p>}
        </div>
      </div>

      {/* ── Error alert ── */}
      {error && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/5 p-3">
          <p className="text-xs text-destructive font-medium">{error}</p>
        </div>
      )}

      {/* ── Form fields ── */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="settings-name" className="text-xs text-muted-foreground">{t('profile.displayName')}</Label>
            <Input
              id="settings-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-xl"
              placeholder={t('profile.placeholder.name')}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-username" className="text-xs text-muted-foreground">{t('profile.username')}</Label>
            <Input
              id="settings-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-10 rounded-xl"
              placeholder={t('profile.placeholder.username')}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settings-phone" className="text-xs text-muted-foreground">{t('profile.phone')}</Label>
          <Input
            id="settings-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 rounded-xl"
            placeholder={t('profile.placeholder.phone')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settings-bio" className="text-xs text-muted-foreground">{t('profile.bio')}</Label>
          <Textarea
            id="settings-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="rounded-xl min-h-[100px] resize-none"
            placeholder={t('profile.placeholder.bio')}
          />
        </div>
      </div>

      <Separator />

      {/* ── Banner customization ── */}
      <div className="space-y-3">
        <Label className="text-xs text-muted-foreground">{t('profile.banner')}</Label>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5 rounded-lg"
            onClick={() => bannerFileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <Loader2 className="size-3 animate-spin" /> : <ImageIcon className="size-3" />}
            {t('profile.uploadImage')}
          </Button>
          {bannerUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-destructive gap-1 rounded-lg"
              onClick={() => { setBannerUrl(''); setBannerColor(user?.bannerColor ?? '#3b82f6'); }}
            >
              <Trash2 className="size-3" /> {t('profile.removeImage')}
            </Button>
          )}
        </div>

        {!bannerUrl && (
          <>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-3">{t('profile.solidColors')}</p>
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
                      'size-7 rounded-lg border-2 transition-all hover:scale-105',
                      bannerColor === c ? 'border-foreground scale-110' : 'border-transparent',
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mt-3">{t('profile.gradients')}</p>
            <div className="flex flex-wrap gap-1.5">
              {GRADIENT_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setBannerColor(g)}
                  className={cn(
                    'size-7 rounded-lg border-2 transition-all hover:scale-105',
                    bannerColor === g ? 'border-foreground scale-110' : 'border-transparent',
                  )}
                  style={{ background: g }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Save bar ── */}
      {isDirty && (
        <div className="sticky bottom-0 -mx-6 px-6 py-3 bg-card/95 backdrop-blur-sm border-t border-border flex items-center justify-end gap-3 animate-[settings-fade-in_0.15s_ease-out]">
          <p className="text-xs text-muted-foreground mr-auto">{t('profile.unsavedChanges')}</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setName(user?.name ?? '');
              setUsername(user?.username ?? '');
              setPhone(user?.phone ?? '');
              setBio(user?.bio ?? '');
              setBannerColor(user?.bannerColor ?? '#3b82f6');
              setAvatarUrl(user?.avatarUrl ?? '');
              setBannerUrl(user?.bannerUrl ?? '');
            }}
            disabled={loading}
          >
            {t('app.reset')}
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={loading}
            className={cn(
              'min-w-[120px] rounded-lg transition-all',
              saved && 'bg-green-600 hover:bg-green-600',
            )}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : saved ? (
              <span className="flex items-center gap-1.5"><Check className="size-4" /> {t('profile.saved')}</span>
            ) : (
              t('profile.saveChanges')
            )}
          </Button>
        </div>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   APPEARANCE TAB
   ═══════════════════════════════════════════════════════════ */

const AppearanceTab: React.FC = () => {
  const { themeId, mode, setTheme, setMode, presets, resolvedDark } = useTheme();
  const { t } = useI18n();

  const modeOptionsLocal: { value: ThemeMode; label: string; icon: React.ElementType }[] = [
    { value: 'light', label: t('appearance.light'), icon: Sun },
    { value: 'dark', label: t('appearance.dark'), icon: Moon },
    { value: 'system', label: t('appearance.system'), icon: Monitor },
  ];

  return (
    <div className="space-y-6 max-w-xl">
      {/* ── Mode selector ── */}
      <div className="space-y-3">
        <div>
          <Label className="text-xs text-muted-foreground">{t('appearance.colorMode')}</Label>
          <p className="text-[11px] text-muted-foreground/60 mt-0.5">{t('appearance.colorMode.desc')}</p>
        </div>
        <div className="flex gap-2">
          {modeOptionsLocal.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => setMode(opt.value)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-medium transition-all duration-200',
                  active
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm scale-[1.02]'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground hover:scale-[1.01]',
                )}
              >
                <Icon className="size-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* ── Theme presets ── */}
      <div className="space-y-3">
        <div>
          <Label className="text-xs text-muted-foreground">{t('appearance.theme')}</Label>
          <p className="text-[11px] text-muted-foreground/60 mt-0.5">{t('appearance.theme.desc')}</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {presets.map((preset) => {
            const active = themeId === preset.id;
            const colors = resolvedDark ? preset.dark : preset.light;
            return (
              <Tooltip key={preset.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setTheme(preset.id)}
                    className={cn(
                      'relative flex flex-col rounded-xl border-2 overflow-hidden transition-all duration-200 hover:scale-[1.02]',
                      active
                        ? 'border-primary ring-2 ring-primary/30 shadow-md'
                        : 'border-border hover:border-muted-foreground/30',
                    )}
                  >
                    {/* Mini preview */}
                    <div
                      className="h-[72px] p-2 flex flex-col gap-1"
                      style={{ backgroundColor: colors.background }}
                    >
                      {/* Top bar */}
                      <div className="flex items-center gap-1.5">
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: colors.primary }}
                        />
                        <div
                          className="h-1.5 flex-1 rounded-full opacity-60"
                          style={{ backgroundColor: colors.foreground }}
                        />
                      </div>
                      {/* Content rows */}
                      <div className="flex gap-1 flex-1">
                        {/* Sidebar preview */}
                        <div
                          className="w-6 rounded-sm flex flex-col gap-0.5 p-0.5"
                          style={{ backgroundColor: colors.sidebar }}
                        >
                          <div className="h-1 rounded-full" style={{ backgroundColor: colors['sidebar-foreground'], opacity: 0.4 }} />
                          <div className="h-1 rounded-full" style={{ backgroundColor: colors.primary }} />
                          <div className="h-1 rounded-full" style={{ backgroundColor: colors['sidebar-foreground'], opacity: 0.2 }} />
                        </div>
                        {/* Main area */}
                        <div className="flex-1 flex flex-col gap-0.5">
                          <div className="h-3 rounded-sm" style={{ backgroundColor: colors.card }} />
                          <div className="flex-1 rounded-sm" style={{ backgroundColor: colors.muted }} />
                          <div className="flex gap-0.5">
                            <div className="h-2 flex-1 rounded-sm" style={{ backgroundColor: colors.primary }} />
                            <div className="h-2 w-4 rounded-sm" style={{ backgroundColor: colors.accent }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Label */}
                    <div
                      className="px-2.5 py-2 flex items-center justify-between"
                      style={{ backgroundColor: colors.card }}
                    >
                      <span className="text-xs font-medium truncate" style={{ color: colors.foreground }}>
                        {preset.label}
                      </span>
                      {active && (
                        <Check className="size-3.5 shrink-0" style={{ color: colors.primary }} />
                      )}
                    </div>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">{preset.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   ACCOUNT TAB
   ═══════════════════════════════════════════════════════════ */

const AccountTab: React.FC = () => {
  const { state } = useApp();
  const { t } = useI18n();
  const user = state.user;
  const [showEmail, setShowEmail] = useState(false);

  return (
    <div className="space-y-6 max-w-xl">
      {/* Account info */}
      <div className="rounded-xl border border-border p-4 space-y-4">
        <h4 className="text-sm font-semibold text-foreground">{t('account.info')}</h4>

        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-xs text-muted-foreground">{t('account.email')}</p>
            <p className="text-sm text-foreground">
              {showEmail ? user?.email : user?.email?.replace(/(.{2}).+(@.+)/, '$1***$2')}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => setShowEmail(!showEmail)}
          >
            {showEmail ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </Button>
        </div>
        <Separator />
        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-xs text-muted-foreground">{t('account.username')}</p>
            <p className="text-sm text-foreground">{user?.username}</p>
          </div>
          <Badge variant="secondary" className="text-[10px]">{t('account.unique')}</Badge>
        </div>
        <Separator />
        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-xs text-muted-foreground">{t('account.userId')}</p>
            <p className="text-xs text-muted-foreground font-mono">{user?.id}</p>
          </div>
        </div>
      </div>

      {/* Danger zone */}
      <div className="rounded-xl border border-destructive/30 p-4 space-y-3">
        <h4 className="text-sm font-semibold text-destructive">{t('account.dangerZone')}</h4>
        <p className="text-xs text-muted-foreground">
          {t('account.dangerZone.desc')}
        </p>
        <Button variant="destructive" size="sm" className="rounded-lg" disabled>
          {t('account.deleteAccount')}
        </Button>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   LANGUAGE TAB
   ═══════════════════════════════════════════════════════════ */

const LanguageTab: React.FC = () => {
  const { lang, setLang, t, dir } = useI18n();

  const languages: { code: Language; label: string; nativeLabel: string; flag: string }[] = [
    { code: 'en', label: 'English', nativeLabel: 'English', flag: '🇺🇸' },
    { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', flag: '🇴🇲' },
  ];

  return (
    <div className="space-y-6 max-w-xl">
      <div className="space-y-3">
        <div>
          <Label className="text-xs text-muted-foreground">{t('language.select')}</Label>
          <p className="text-[11px] text-muted-foreground/60 mt-0.5">{t('language.direction')}: {dir === 'rtl' ? t('language.rtl') : t('language.ltr')}</p>
        </div>
        <div className="space-y-2">
          {languages.map((l) => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                className={cn(
                  'w-full flex items-center gap-4 px-4 py-3.5 rounded-xl border text-left transition-all duration-200',
                  active
                    ? 'border-primary bg-primary/5 shadow-sm ring-2 ring-primary/20'
                    : 'border-border bg-background hover:bg-muted hover:border-muted-foreground/30',
                )}
              >
                <span className="text-2xl">{l.flag}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{l.label}</p>
                  <p className="text-xs text-muted-foreground">{l.nativeLabel}</p>
                </div>
                {active && (
                  <div className="size-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="size-3 text-primary-foreground" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Globe className="size-4 text-primary" />
          <h4 className="text-sm font-medium text-foreground">{t('language.current')}</h4>
        </div>
        <p className="text-xs text-muted-foreground">
          {lang === 'ar'
            ? 'التطبيق يستخدم العربية (اللهجة الخليجية). كل النصوص والواجهة تعرض من اليمين لليسار.'
            : 'The app is using English. All text and interface elements are displayed left-to-right.'
          }
        </p>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   DEBUG TAB
   ═══════════════════════════════════════════════════════════ */

const DebugTab: React.FC = () => {
  const { t, lang } = useI18n();
  const [debugEnabled, setDebugEnabled] = useState(getDebugEnabled);

  const toggleDebug = (enabled: boolean) => {
    setDebugEnabled(enabled);
    try {
      localStorage.setItem(DEBUG_STORAGE_KEY, String(enabled));
    } catch {}
    /* Dispatch a custom event so DebugPanel can react */
    window.dispatchEvent(new CustomEvent('rabit-debug-toggle', { detail: { enabled } }));
  };

  return (
    <div className="space-y-6 max-w-xl">
      {/* Toggle */}
      <div className="rounded-xl border border-border p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn(
              'size-8 rounded-lg flex items-center justify-center',
              debugEnabled ? 'bg-green-500/10' : 'bg-muted',
            )}>
              <Bug className={cn('size-4', debugEnabled ? 'text-green-500' : 'text-muted-foreground')} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-foreground">{t('settings.debug.enable')}</h4>
              <p className="text-xs text-muted-foreground">{t('settings.debug.enable.desc')}</p>
            </div>
          </div>
          <button
            onClick={() => toggleDebug(!debugEnabled)}
            className={cn(
              'relative w-11 h-6 rounded-full transition-colors duration-200',
              debugEnabled ? 'bg-green-500' : 'bg-muted-foreground/30',
            )}
          >
            <div
              className={cn(
                'absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                debugEnabled ? 'translate-x-[22px]' : 'translate-x-0.5',
              )}
            />
          </button>
        </div>

        <Separator />

        <div className="flex items-center gap-2">
          <div className={cn(
            'size-2 rounded-full',
            debugEnabled ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30',
          )} />
          <span className="text-xs text-muted-foreground">
            {debugEnabled ? t('settings.debug.status.on') : t('settings.debug.status.off')}
          </span>
        </div>

        {DEBUG_ENV_ENABLED && (
          <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 px-3 py-2">
            <p className="text-[11px] text-amber-600">
              {lang === 'ar'
                ? 'وضع التطوير مفعّل من ملف .env (VITE_DEBUG_MODE=true). المفتاح يتحكم فقط بعرض اللوحة.'
                : 'Debug mode is enabled via .env (VITE_DEBUG_MODE=true). The toggle only controls panel visibility.'
              }
            </p>
          </div>
        )}
      </div>

      {/* What debug mode includes */}
      <div className="rounded-xl border border-border p-4 space-y-3">
        <h4 className="text-sm font-semibold text-foreground">
          {lang === 'ar' ? 'يتضمن وضع التطوير' : 'Debug Mode Includes'}
        </h4>
        <div className="space-y-2">
          {[
            { icon: '🔧', en: 'Quick account switching for testing', ar: 'تبديل سريع بين الحسابات للاختبار' },
            { icon: '📊', en: 'Real-time performance metrics (FPS, memory, network)', ar: 'مقاييس أداء فورية (FPS، ذاكرة، شبكة)' },
            { icon: '🔍', en: 'App state inspector', ar: 'متفحص حالة التطبيق' },
            { icon: '📋', en: 'Console log capture', ar: 'التقاط سجل الكونسول' },
            { icon: '📈', en: 'FPS overlay widget', ar: 'أداة عرض FPS' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-muted/50 transition-colors">
              <span className="text-base">{item.icon}</span>
              <span className="text-xs text-muted-foreground">{lang === 'ar' ? item.ar : item.en}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   ADMIN ANALYTICS TAB
   ═══════════════════════════════════════════════════════════ */

const AnalyticsTab: React.FC = () => {
  const { state } = useApp();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<{
    totalUsers: number;
    usersCreatedLast7Days: number;
    usersCreatedLast30Days: number;
    recentUsers: Array<{
      id: string;
      name: string;
      email: string;
      username: string;
      createdAt: string;
    }>;
  } | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!state.user?.isSystemAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminAnalytics();
      setAnalytics(data);
    } catch (e: any) {
      setError(e.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [state.user?.isSystemAdmin]);

  useEffect(() => {
    if (!state.user?.isSystemAdmin) {
      setLoading(false);
      return;
    }

    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await api.getAdminAnalytics();
        if (mounted) setAnalytics(data);
      } catch (e: any) {
        if (mounted) setError(e.message || 'Failed to load analytics');
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [state.user?.isSystemAdmin]);

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!window.confirm(`Delete ${userName}? This will remove the account.`)) return;

    setDeletingId(userId);
    setError(null);
    try {
      await api.deleteUser(userId);
      await loadAnalytics();
    } catch (e: any) {
      setError(e.message || 'Failed to delete user');
    } finally {
      setDeletingId(null);
    }
  };

  if (!state.user?.isSystemAdmin) {
    return (
      <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        Analytics is only available for system admin accounts.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border p-5 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Loading analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-xl">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border p-4 bg-muted/20">
          <p className="text-xs text-muted-foreground">Total Users</p>
          <p className="text-2xl font-bold text-foreground">{analytics?.totalUsers ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border p-4 bg-muted/20">
          <p className="text-xs text-muted-foreground">New in 7 Days</p>
          <p className="text-2xl font-bold text-foreground">{analytics?.usersCreatedLast7Days ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border p-4 bg-muted/20">
          <p className="text-xs text-muted-foreground">New in 30 Days</p>
          <p className="text-2xl font-bold text-foreground">{analytics?.usersCreatedLast30Days ?? 0}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border p-4">
        <h4 className="text-sm font-semibold text-foreground mb-3">Recently Created Users</h4>
        <div className="space-y-2">
          {(analytics?.recentUsers ?? []).map((u) => (
            <div key={u.id} className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-muted/30">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{u.name}</p>
                <p className="text-xs text-muted-foreground truncate">{u.email}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0 pl-3">
                <div className="text-right">
                  <p className="text-xs text-foreground">{u.username}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => handleDeleteUser(u.id, u.name)}
                  disabled={deletingId === u.id}
                  title="Delete user"
                >
                  {deletingId === u.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>
          ))}

          {(analytics?.recentUsers?.length ?? 0) === 0 && (
            <p className="text-xs text-muted-foreground">No users found yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   DOCS TAB – Opens DocsPage as overlay
   ═══════════════════════════════════════════════════════════ */

const DocsTab: React.FC = () => {
  const { t, lang } = useI18n();
  const [docsOpen, setDocsOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-xl">
      <div className="rounded-xl border border-border p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <BookOpen className="size-5 text-primary" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">{t('docs.title')}</h3>
            <p className="text-xs text-muted-foreground">{t('docs.subtitle')}</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed">
          {lang === 'ar'
            ? 'اطلع على التوثيق الكامل للتطبيق بما في ذلك دليل الإعداد والمميزات والأسئلة الشائعة واختصارات لوحة المفاتيح.'
            : 'Access the complete application documentation including setup guide, features, FAQ, and keyboard shortcuts.'
          }
        </p>

        <Button
          onClick={() => setDocsOpen(true)}
          className="w-full h-11 rounded-xl gap-2 text-sm font-semibold"
        >
          <BookOpen className="size-4" />
          {lang === 'ar' ? 'فتح التوثيق الكامل' : 'Open Full Documentation'}
          <ChevronRight className="size-4 ml-auto" />
        </Button>
      </div>

      {/* Quick links */}
      <div className="rounded-xl border border-border p-4 space-y-3">
        <h4 className="text-sm font-semibold text-foreground">
          {lang === 'ar' ? 'روابط سريعة' : 'Quick Links'}
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: lang === 'ar' ? 'البدء السريع' : 'Getting Started', icon: '🚀' },
            { label: lang === 'ar' ? 'الإعداد' : 'Setup Guide', icon: '⚙️' },
            { label: lang === 'ar' ? 'المميزات' : 'Features', icon: '✨' },
            { label: lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ', icon: '❓' },
          ].map((link, i) => (
            <button
              key={i}
              onClick={() => setDocsOpen(true)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border hover:bg-muted/50 transition-colors text-left"
            >
              <span className="text-base">{link.icon}</span>
              <span className="text-xs font-medium text-foreground">{link.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Docs overlay */}
      <Suspense fallback={null}>
        <DocsPage open={docsOpen} onClose={() => setDocsOpen(false)} />
      </Suspense>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   LOGOUT BUTTON
   ═══════════════════════════════════════════════════════════ */

const LogoutButton: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { logout } = useApp();
  const { t } = useI18n();

  const handleLogout = () => {
    onClose();
    logout();
  };

  return (
    <button
      onClick={handleLogout}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-destructive/80 hover:bg-destructive/10 hover:text-destructive transition-all duration-200"
    >
      <LogOut className="size-4 shrink-0" />
      {t('auth.logout')}
    </button>
  );
};

export default SettingsPage;

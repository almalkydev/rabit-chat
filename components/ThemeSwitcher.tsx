import React from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import { ThemeMode } from '@/lib/themes';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const modeOptions: { value: ThemeMode; label: string; icon: React.ElementType }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

const ThemeSwitcher: React.FC<Props> = ({ open, onClose }) => {
  const { themeId, mode, setTheme, setMode, presets, resolvedDark } = useTheme();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <aside className="relative ml-auto w-full max-w-[420px] h-full bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-border shrink-0">
          <h3 className="text-base font-semibold text-foreground">Appearance</h3>
          <Button variant="ghost" size="icon" className="size-8 rounded-lg" onClick={onClose}>
            <span className="sr-only">Close</span>
            <svg xmlns="http://www.w3.org/2000/svg" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="px-6 py-5 space-y-6">
            {/* Mode selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mode</p>
              <div className="flex gap-2">
                {modeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setMode(opt.value)}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-sm font-medium transition-all',
                        active
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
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

            {/* Theme presets grid */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Theme</p>
              <div className="grid grid-cols-2 gap-3">
                {presets.map((preset) => {
                  const active = themeId === preset.id;
                  const colors = resolvedDark ? preset.dark : preset.light;
                  return (
                    <Tooltip key={preset.id}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => setTheme(preset.id)}
                          className={cn(
                            'relative flex flex-col rounded-xl border-2 overflow-hidden transition-all hover:scale-[1.02]',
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
                                <div
                                  className="h-3 rounded-sm"
                                  style={{ backgroundColor: colors.card }}
                                />
                                <div
                                  className="flex-1 rounded-sm"
                                  style={{ backgroundColor: colors.muted }}
                                />
                                <div className="flex gap-0.5">
                                  <div
                                    className="h-2 flex-1 rounded-sm"
                                    style={{ backgroundColor: colors.primary }}
                                  />
                                  <div
                                    className="h-2 w-4 rounded-sm"
                                    style={{ backgroundColor: colors.accent }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Label */}
                          <div
                            className="px-2.5 py-2 flex items-center justify-between"
                            style={{ backgroundColor: colors.card }}
                          >
                            <span
                              className="text-xs font-medium truncate"
                              style={{ color: colors.foreground }}
                            >
                              {preset.label}
                            </span>
                            {active && (
                              <Check className="size-3.5 shrink-0" style={{ color: colors.primary }} />
                            )}
                          </div>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-xs">
                        {preset.label}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          </div>
        </ScrollArea>
      </aside>
    </div>
  );
};

export default ThemeSwitcher;

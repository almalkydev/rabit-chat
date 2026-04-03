import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Bug, X, Loader2, ArrowRight, AlertCircle,
  Wifi, Clock, Activity, Gauge, Trash2, RotateCcw,
  Eye, EyeOff, Zap, Layers, Monitor, Globe, HardDrive, Cpu,
} from 'lucide-react';

interface DebugAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  username: string;
  avatarInitials: string;
  avatarColor: string;
  textColor: string;
}

/* ── FPS counter hook ── */
const useFPS = (enabled: boolean) => {
  const [fps, setFps] = useState(0);
  const frameRef = useRef(0);
  const lastTimeRef = useRef(performance.now());

  useEffect(() => {
    if (!enabled) return;
    let af: number;
    const tick = () => {
      frameRef.current++;
      const now = performance.now();
      if (now - lastTimeRef.current >= 1000) {
        setFps(frameRef.current);
        frameRef.current = 0;
        lastTimeRef.current = now;
      }
      af = requestAnimationFrame(tick);
    };
    af = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(af);
  }, [enabled]);

  return fps;
};

/* ── Network monitor hook ── */
const useNetworkMonitor = (enabled: boolean) => {
  const [stats, setStats] = useState({ requests: 0, latency: 0, downlink: 0, effectiveType: '' });

  useEffect(() => {
    if (!enabled) return;
    const nav = navigator as any;
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

    const update = () => {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const recentEntries = entries.filter(e => e.startTime > performance.now() - 60000);
      const avgLatency = recentEntries.length > 0
        ? recentEntries.reduce((sum, e) => sum + (e.responseStart - e.requestStart), 0) / recentEntries.length
        : 0;
      setStats({
        requests: entries.length,
        latency: Math.round(avgLatency),
        downlink: conn?.downlink || 0,
        effectiveType: conn?.effectiveType || 'unknown',
      });
    };

    update();
    const interval = setInterval(update, 2000);
    return () => clearInterval(interval);
  }, [enabled]);

  return stats;
};

/* ── Mini sparkline chart ── */
const Sparkline: React.FC<{ data: number[]; color?: string; height?: number }> = React.memo(({ data, color = 'currentColor', height = 24 }) => {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const w = 80;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - ((v - min) / range) * height}`).join(' ');
  return (
    <svg width={w} height={height} className="shrink-0">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
    </svg>
  );
});
Sparkline.displayName = 'Sparkline';

/* ── Metric Card ── */
const MetricCard: React.FC<{ icon: React.FC<any>; label: string; value: string; color: string }> = React.memo(({ icon: Icon, label, value, color }) => (
  <div className="rounded-lg border border-border/50 bg-muted/20 p-2.5">
    <div className="flex items-center gap-1.5 mb-1">
      <Icon className={cn('size-3', color)} />
      <span className="text-[10px] text-muted-foreground">{label}</span>
    </div>
    <span className="text-sm font-bold tabular-nums text-foreground">{value}</span>
  </div>
));
MetricCard.displayName = 'MetricCard';

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
};
const getFpsColor = (fps: number) => fps >= 55 ? 'text-green-500' : fps >= 30 ? 'text-amber-500' : 'text-red-500';
const getMemColor = (pct: number) => pct < 50 ? 'text-green-500' : pct < 80 ? 'text-amber-500' : 'text-red-500';

const DebugPanel: React.FC = () => {
  const { state, login, logout } = useApp();
  const [accounts, setAccounts] = useState<DebugAccount[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isSwitching, setSwitching] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('accounts');
  const [showOverlay, setShowOverlay] = useState(false);

  /* Performance data */
  const fps = useFPS(isOpen);
  const networkStats = useNetworkMonitor(isOpen);
  const [fpsHistory, setFpsHistory] = useState<number[]>([]);
  const [memHistory, setMemHistory] = useState<number[]>([]);
  const renderCountRef = useRef(0);
  const [memState, setMemState] = useState<{ used: number; total: number; limit: number } | null>(null);
  const [domNodes, setDomNodes] = useState(0);
  const [pageLoadTime, setPageLoadTime] = useState(0);
  const [componentsEst, setComponentsEst] = useState(0);
  const [jsHeapPct, setJsHeapPct] = useState(0);

  /* Console log capture */
  const [consoleLogs, setConsoleLogs] = useState<{ type: string; msg: string; time: string }[]>([]);

  useEffect(() => {
    const origLog = console.log;
    const origWarn = console.warn;
    const origError = console.error;
    const addLog = (type: string, args: any[]) => {
      const msg = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 0)?.slice(0, 200) : String(a)).join(' ');
      const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setConsoleLogs(prev => [...prev.slice(-99), { type, msg, time }]);
    };
    console.log = (...args) => { origLog(...args); addLog('log', args); };
    console.warn = (...args) => { origWarn(...args); addLog('warn', args); };
    console.error = (...args) => { origError(...args); addLog('error', args); };
    return () => { console.log = origLog; console.warn = origWarn; console.error = origError; };
  }, []);

  /* Collect metrics */
  useEffect(() => {
    if (!isOpen) return;
    renderCountRef.current++;
    const interval = setInterval(() => {
      const perf = performance as any;
      const memory = perf.memory ? { used: perf.memory.usedJSHeapSize, total: perf.memory.totalJSHeapSize, limit: perf.memory.jsHeapSizeLimit } : null;
      const nodes = document.querySelectorAll('*').length;
      const navTiming = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const plt = navTiming ? Math.round(navTiming.loadEventEnd - navTiming.startTime) : 0;

      setMemState(memory);
      setDomNodes(nodes);
      setPageLoadTime(plt);
      setComponentsEst(document.querySelectorAll('[class]').length);
      setJsHeapPct(memory ? (memory.used / memory.limit) * 100 : 0);
      setFpsHistory(prev => [...prev.slice(-29), fps]);
      if (memory) setMemHistory(prev => [...prev.slice(-29), Math.round(memory.used / 1048576)]);
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, fps]);

  /* ── Seed ── */
  const handleSeed = useCallback(async () => {
    if (seeded) return;
    setIsSeeding(true);
    setError(null);
    try {
      const token = api.getToken();
      const res = await fetch('/api/debug/seed', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Seed failed (${res.status})`);
      const data = await res.json();
      setAccounts(data.accounts);
      setSeeded(true);
    } catch (e: any) { setError(e.message || 'Failed to seed accounts'); }
    finally { setIsSeeding(false); }
  }, [seeded]);

  useEffect(() => { if (isOpen && !seeded && activeTab === 'accounts') handleSeed(); }, [isOpen, seeded, handleSeed, activeTab]);

  /* ── Quick switch ── */
  const switchTo = async (acct: DebugAccount) => {
    if (state.user?.id === acct.id) return;
    setSwitching(acct.id);
    setError(null);
    try { logout(); await new Promise(r => setTimeout(r, 100)); await login(acct.email, acct.password); }
    catch (e: any) { setError(e.message || 'Switch failed'); }
    finally { setSwitching(null); }
  };

  const currentId = state.user?.id;

  const stateOverview = useMemo(() => ({
    authenticated: state.isAuthenticated,
    userId: state.user?.id ?? null,
    userName: state.user?.name ?? null,
    servers: state.servers.length,
    channels: state.myChannels.length,
    conversations: state.conversations.length,
    messages: state.messages.length,
    friends: state.friends.length,
    notifications: state.notifications.length,
    onlineUsers: state.onlineUsers.length,
    selectedServer: state.selectedServerId ?? null,
    activeView: state.activeView,
    unreadKeys: Object.keys(state.unreadMap).length,
    typingUsers: Object.keys(state.typingUsers).length,
  }), [state]);

  return (
    <>
      {/* FPS Overlay */}
      {showOverlay && (
        <div className="fixed top-2 right-2 z-[9998] bg-black/80 text-white text-[10px] font-mono px-2.5 py-1.5 rounded-lg pointer-events-none space-y-0.5 backdrop-blur-sm">
          <div className={cn('font-bold', getFpsColor(fps))}>FPS: {fps}</div>
          {memState && <div className={getMemColor(jsHeapPct)}>MEM: {formatBytes(memState.used)} / {formatBytes(memState.limit)}</div>}
          <div>DOM: {domNodes}</div>
          <div>NET: {networkStats.effectiveType} ({networkStats.downlink}Mbps)</div>
        </div>
      )}

      {/* Toggle button */}
      <Button
        onClick={() => setIsOpen(o => !o)}
        size="sm"
        className={cn(
          'fixed bottom-4 right-4 z-50 rounded-full shadow-lg gap-2',
          isOpen ? 'bg-foreground text-background hover:bg-foreground/90' : 'bg-primary text-primary-foreground hover:bg-primary/90',
        )}
        title="Debug Panel"
      >
        <Bug className="size-4" />
        Debug
      </Button>

      {/* Panel */}
      {isOpen && (
        <div className="fixed bottom-14 right-4 z-50 w-[380px] max-h-[80vh] rounded-xl shadow-2xl border border-border bg-card overflow-hidden flex flex-col animate-scale-in">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-primary shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-primary-foreground text-sm font-semibold tracking-wide">Debug Console</span>
              <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-4 bg-primary-foreground/20 text-primary-foreground border-0">v2</Badge>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="size-6 text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10" onClick={() => setShowOverlay(o => !o)} title={showOverlay ? 'Hide FPS Overlay' : 'Show FPS Overlay'}>
                {showOverlay ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </Button>
              <Button variant="ghost" size="icon" className="size-6 text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10" onClick={() => setIsOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* Current user */}
          {state.user && (
            <div className="px-4 py-2 bg-primary/5 border-b border-primary/10 flex items-center gap-2 text-xs shrink-0">
              <span className="text-primary font-medium">Logged in:</span>
              <span className="font-semibold text-foreground truncate">{state.user.name}</span>
              <span className="text-muted-foreground truncate">({state.user.email})</span>
            </div>
          )}

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
            <TabsList className="w-full h-9 grid grid-cols-4 rounded-none border-b border-border bg-muted/30 shrink-0">
              <TabsTrigger value="accounts" className="text-[10px] data-[state=active]:bg-background rounded-none">Accounts</TabsTrigger>
              <TabsTrigger value="perf" className="text-[10px] data-[state=active]:bg-background rounded-none">Performance</TabsTrigger>
              <TabsTrigger value="state" className="text-[10px] data-[state=active]:bg-background rounded-none">State</TabsTrigger>
              <TabsTrigger value="console" className="text-[10px] data-[state=active]:bg-background rounded-none">Console</TabsTrigger>
            </TabsList>

            {/* Accounts Tab */}
            <TabsContent value="accounts" className="flex-1 m-0 min-h-0">
              <ScrollArea className="h-[350px]">
                {error && (
                  <div className="px-4 py-3 text-xs text-destructive bg-destructive/5 border-b border-destructive/10 flex items-center gap-2">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span className="flex-1">{error}</span>
                    <button onClick={() => { setSeeded(false); setError(null); }} className="underline font-medium">Retry</button>
                  </div>
                )}
                {isSeeding && <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Seeding accounts…</div>}
                {!isSeeding && accounts.map((acct) => {
                  const isActive = currentId === acct.id;
                  const isLoading = isSwitching === acct.id;
                  return (
                    <button key={acct.id} onClick={() => switchTo(acct)} disabled={isActive || !!isSwitching}
                      className={cn('w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors border-b border-border last:border-0', isActive ? 'bg-primary/5' : 'hover:bg-muted/50 disabled:opacity-50')}>
                      <Avatar className="size-9 shrink-0"><AvatarFallback className="text-xs font-bold" style={{ backgroundColor: acct.avatarColor, color: acct.textColor }}>{acct.avatarInitials}</AvatarFallback></Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">{acct.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{acct.email}</div>
                      </div>
                      {isActive && <Badge variant="secondary" className="text-[10px] uppercase tracking-wider font-bold text-primary">Active</Badge>}
                      {isLoading && <Loader2 className="size-4 animate-spin text-primary" />}
                      {!isActive && !isLoading && <ArrowRight className="size-4 text-muted-foreground/30" />}
                    </button>
                  );
                })}
              </ScrollArea>
              {seeded && (
                <div className="px-4 py-2 bg-muted/50 border-t border-border text-[10px] text-muted-foreground text-center">
                  All accounts use password: <code className="font-mono bg-muted px-1 rounded">Password1</code>
                </div>
              )}
            </TabsContent>

            {/* Performance Tab */}
            <TabsContent value="perf" className="flex-1 m-0 min-h-0">
              <ScrollArea className="h-[350px]">
                <div className="p-4 space-y-4">
                  {/* FPS */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-medium"><Gauge className="size-3.5 text-blue-500" />Frames Per Second</div>
                      <span className={cn('text-lg font-bold tabular-nums', getFpsColor(fps))}>{fps}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Sparkline data={fpsHistory} color="rgb(59,130,246)" />
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div className={cn('h-full rounded-full transition-all duration-500', fps >= 55 ? 'bg-green-500' : fps >= 30 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${Math.min(fps / 60 * 100, 100)}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Memory */}
                  {memState && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-medium"><Cpu className="size-3.5 text-violet-500" />JS Heap Memory</div>
                        <span className={cn('text-sm font-bold tabular-nums', getMemColor(jsHeapPct))}>{formatBytes(memState.used)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Sparkline data={memHistory} color="rgb(139,92,246)" />
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div className={cn('h-full rounded-full transition-all duration-500', jsHeapPct < 50 ? 'bg-green-500' : jsHeapPct < 80 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${jsHeapPct}%` }} />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[10px] text-muted-foreground">
                        <div>Used: <span className="font-medium text-foreground">{formatBytes(memState.used)}</span></div>
                        <div>Total: <span className="font-medium text-foreground">{formatBytes(memState.total)}</span></div>
                        <div>Limit: <span className="font-medium text-foreground">{formatBytes(memState.limit)}</span></div>
                      </div>
                    </div>
                  )}

                  {/* DOM & Rendering */}
                  <div className="grid grid-cols-2 gap-3">
                    <MetricCard icon={Layers} label="DOM Nodes" value={domNodes.toLocaleString()} color="text-emerald-500" />
                    <MetricCard icon={Activity} label="Re-renders" value={renderCountRef.current.toString()} color="text-orange-500" />
                    <MetricCard icon={Clock} label="Page Load" value={`${pageLoadTime}ms`} color="text-cyan-500" />
                    <MetricCard icon={Monitor} label="Elements" value={`~${componentsEst}`} color="text-pink-500" />
                  </div>

                  {/* Network */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium"><Wifi className="size-3.5 text-teal-500" />Network</div>
                    <div className="grid grid-cols-2 gap-3">
                      <MetricCard icon={Globe} label="Requests" value={networkStats.requests.toString()} color="text-blue-500" />
                      <MetricCard icon={Zap} label="Avg Latency" value={`${networkStats.latency}ms`} color="text-amber-500" />
                      <MetricCard icon={HardDrive} label="Downlink" value={`${networkStats.downlink}Mbps`} color="text-green-500" />
                      <MetricCard icon={Wifi} label="Connection" value={networkStats.effectiveType} color="text-violet-500" />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" size="sm" className="text-xs flex-1 gap-1.5" onClick={() => performance.clearResourceTimings()}>
                      <Trash2 className="size-3" /> Clear Timings
                    </Button>
                    <Button variant="outline" size="sm" className="text-xs flex-1 gap-1.5" onClick={() => window.location.reload()}>
                      <RotateCcw className="size-3" /> Reload
                    </Button>
                  </div>
                </div>
              </ScrollArea>
            </TabsContent>

            {/* State Tab */}
            <TabsContent value="state" className="flex-1 m-0 min-h-0">
              <ScrollArea className="h-[350px]">
                <div className="p-3 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">App State Overview</p>
                  {Object.entries(stateOverview).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-muted/50 text-xs">
                      <span className="text-muted-foreground font-mono">{key}</span>
                      <span className={cn('font-medium font-mono', value === null ? 'text-muted-foreground/50' : typeof value === 'boolean' ? (value ? 'text-green-500' : 'text-red-500') : 'text-foreground')}>
                        {value === null ? 'null' : typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </span>
                    </div>
                  ))}
                  <div className="h-px bg-border my-3" />
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">Unread Map</p>
                  {Object.entries(state.unreadMap).length === 0 ? <p className="text-xs text-muted-foreground/50 pl-2">No unread items</p> : (
                    Object.entries(state.unreadMap).map(([key, count]) => (
                      <div key={key} className="flex items-center justify-between px-2 py-1 rounded-md hover:bg-muted/50 text-xs">
                        <span className="text-muted-foreground font-mono truncate max-w-[200px]">{key}</span>
                        <Badge variant="secondary" className="text-[9px] h-4 px-1.5">{count}</Badge>
                      </div>
                    ))
                  )}
                  <div className="h-px bg-border my-3" />
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">Online Users ({state.onlineUsers.length})</p>
                  <div className="flex flex-wrap gap-1 px-2">
                    {state.onlineUsers.map(uid => <Badge key={uid} variant="outline" className="text-[9px] px-1.5 py-0 h-5 font-mono">{uid.slice(0, 8)}…</Badge>)}
                    {state.onlineUsers.length === 0 && <span className="text-xs text-muted-foreground/50">None</span>}
                  </div>
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Console Tab */}
            <TabsContent value="console" className="flex-1 m-0 min-h-0">
              <div className="flex items-center justify-between px-3 py-1.5 bg-muted/30 border-b border-border">
                <span className="text-[10px] text-muted-foreground">{consoleLogs.length} entries</span>
                <Button variant="ghost" size="sm" className="h-5 text-[10px] px-2" onClick={() => setConsoleLogs([])}>Clear</Button>
              </div>
              <ScrollArea className="h-[330px]">
                <div className="font-mono text-[10px] leading-relaxed">
                  {consoleLogs.length === 0 && <p className="text-center text-muted-foreground py-8">No console output captured</p>}
                  {consoleLogs.map((log, i) => (
                    <div key={i} className={cn(
                      'flex gap-2 px-3 py-0.5 border-b border-border/30 hover:bg-muted/30',
                      log.type === 'error' && 'bg-destructive/5 text-destructive',
                      log.type === 'warn' && 'bg-amber-500/5 text-amber-600',
                    )}>
                      <span className="text-muted-foreground shrink-0 w-16">{log.time}</span>
                      <span className={cn('shrink-0 w-10 uppercase font-bold', log.type === 'error' ? 'text-destructive' : log.type === 'warn' ? 'text-amber-500' : 'text-muted-foreground')}>{log.type}</span>
                      <span className="break-all text-foreground">{log.msg}</span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </>
  );
};

export default DebugPanel;

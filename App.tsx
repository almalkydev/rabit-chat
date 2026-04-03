import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { StreamVideoProvider } from './contexts/StreamContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider } from './contexts/I18nContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ToastProvider } from './components/ToastNotification';
import GroupStrip from './components/GroupStrip';
import WorkspaceSidebar from './components/WorkspaceSidebar';
import ChatArea from './components/ChatArea';
import { Loader2 } from 'lucide-react';
import rabitFullLogo from './components/logo/rabitfulllogo.png';

// Lazy load secondary components for better initial load performance
const ChannelDetailsPanel = lazy(() => import('./components/ChannelDetailsPanel'));
const ThreadPanel = lazy(() => import('./components/ThreadPanel'));
const AuthScreen = lazy(() => import('./components/AuthScreen'));
const DebugPanel = lazy(() => import('./components/DebugPanel'));
const CreateGroupDialog = lazy(() => import('./components/CreateGroupDialog'));
const LandingPage = lazy(() => import('./components/LandingPage'));
const VoiceCallUI = lazy(() => import('./components/VoiceCallUI'));

/* ── Debug mode from env / localStorage ── */
function isDebugActive(): boolean {
  if ((import.meta as any).env?.VITE_DEBUG_MODE === 'true') return true;
  try { return localStorage.getItem('rabit-debug-mode') === 'true'; } catch { return false; }
}

/* ═══════════════════════ Rabit Splash Screen ═══════════════════════ */
const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [phase, setPhase] = useState<'enter' | 'logo' | 'fadeout'>('enter');

  useEffect(() => {
    const t0 = setTimeout(() => setPhase('logo'), 50);
    const t1 = setTimeout(() => setPhase('fadeout'), 800);
    const t2 = setTimeout(onDone, 1100);
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  const isDark = document.documentElement.classList.contains('dark');

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-300"
      style={{
        opacity: phase === 'fadeout' ? 0 : 1,
        background: isDark
          ? 'radial-gradient(ellipse at 50% 40%, oklch(0.22 0.01 280) 0%, oklch(0.12 0.005 260) 60%, oklch(0.08 0 0) 100%)'
          : 'radial-gradient(ellipse at 50% 40%, oklch(0.97 0.01 260) 0%, oklch(0.94 0.005 260) 60%, oklch(0.90 0 0) 100%)',
      }}
    >
      {/* Logo container */}
      <div className="relative flex flex-col items-center">

        {/* Rabbit full logo image */}
        <div
          className="relative transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          style={{
            transform: phase === 'enter' ? 'scale(0.5)' : phase === 'fadeout' ? 'scale(1.05)' : 'scale(1)',
            opacity: phase === 'enter' ? 0 : phase === 'fadeout' ? 0 : 1,
          }}
        >
          <img
            src={rabitFullLogo}
            alt="Rabit"
            className="h-28 w-auto object-contain"
            style={{
              filter: isDark ? 'brightness(1.1)' : 'none',
              animation: phase === 'logo' ? 'splash-pulse 0.6s ease-in-out' : 'none',
            }}
          />
        </div>
      </div>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { state } = useApp();
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [debugActive, setDebugActive] = useState(isDebugActive);
  const isAdminUser = Boolean(state.user?.isSystemAdmin);
  const showDebugPanel = state.isAuthenticated && isAdminUser && debugActive;

  /* Listen for debug toggle from settings */
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setDebugActive(detail?.enabled ?? false);
    };
    window.addEventListener('rabit-debug-toggle', handler);
    return () => window.removeEventListener('rabit-debug-toggle', handler);
  }, []);

  useEffect(() => {
    if (!isAdminUser && debugActive) {
      setDebugActive(false);
    }
  }, [isAdminUser, debugActive]);

  const loadingFallback = (
    <div className="flex items-center justify-center h-full w-full">
      <Loader2 className="size-6 animate-spin text-primary" />
    </div>
  );

  /* Show splash only when authenticated & data is loading */
  if (state.isAuthenticated && state.isLoading && !splashDone) {
    return <SplashScreen onDone={() => setSplashDone(true)} />;
  }

  if (!state.isAuthenticated) {
    if (!showAuth) {
      return (
        <>
          <Suspense fallback={loadingFallback}>
            <LandingPage onGetStarted={() => setShowAuth(true)} />
          </Suspense>
        </>
      );
    }
    return (
      <>
        <Suspense fallback={loadingFallback}>
          <AuthScreen />
        </Suspense>
      </>
    );
  }

  if (state.isLoading) {
    return <SplashScreen onDone={() => setSplashDone(true)} />;
  }

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <GroupStrip
        onCreateGroup={() => setGroupDialogOpen(true)}
      />
      <WorkspaceSidebar />
      <ChatArea />
      <Suspense fallback={null}>
        <VoiceCallUI />
      </Suspense>
      {state.detailsPanelOpen && (
        <Suspense fallback={loadingFallback}>
          <ChannelDetailsPanel />
        </Suspense>
      )}
      {state.threadParentId && (
        <Suspense fallback={loadingFallback}>
          <ThreadPanel />
        </Suspense>
      )}
      {showDebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <CreateGroupDialog open={groupDialogOpen} onClose={() => setGroupDialogOpen(false)} />
      </Suspense>
    </div>
  );
};

const App: React.FC = () => (
  <I18nProvider>
    <ThemeProvider>
      <ToastProvider>
        <AppProvider>
          <StreamVideoProvider>
            <TooltipProvider>
              <AppContent />
            </TooltipProvider>
          </StreamVideoProvider>
        </AppProvider>
      </ToastProvider>
    </ThemeProvider>
  </I18nProvider>
);

export default App;
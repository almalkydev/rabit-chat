import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
  useInView,
} from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  MessageSquare,
  Users,
  Shield,
  Zap,
  Hash,
  Bell,
  Smile,
  Search,
  Pin,
  Reply,
  Pencil,
  Paperclip,
  UserPlus,
  Settings,
  Lock,
  Globe,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Layers,
  Monitor,
  Smartphone,
  Star,
  Play,
  Sun,
  Moon,
  Command,
  BookOpen,
} from 'lucide-react';
import rabbitLogo from './logo/rabbitlogo.png';
import rabitFullLogo from './logo/rabitfulllogo.png';

const DocsPage = lazy(() => import('./DocsPage'));

/* ═══════════════════════ Feature data (Monochrome SaaS) ═══════════════════════ */
const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Real-time Messaging',
    description: 'Instant messaging with typing indicators, read receipts, and markdown support.',
  },
  {
    icon: Users,
    title: 'Servers & Groups',
    description: 'Create and manage servers with channels, categories, roles, and permissions.',
  },
  {
    icon: Hash,
    title: 'Channels & Categories',
    description: 'Organize conversations with public/private channels and custom categories.',
  },
  {
    icon: Reply,
    title: 'Threads & Replies',
    description: 'Keep discussions organized with threaded conversations and inline replies.',
  },
  {
    icon: UserPlus,
    title: 'Friends System',
    description: 'Send friend requests, manage your friend list, block users, and track online status.',
  },
  {
    icon: Shield,
    title: 'Roles & Permissions',
    description: 'Granular role-based access control with custom permissions and admin tools.',
  },
  {
    icon: Smile,
    title: 'Emoji Reactions',
    description: 'React to messages with native emoji support and real-time reaction updates.',
  },
  {
    icon: Paperclip,
    title: 'File Sharing',
    description: 'Share files and images with drag-and-drop, preview thumbnails, and downloads.',
  },
  {
    icon: Search,
    title: 'Message Search',
    description: 'Powerful full-text search across all your conversations and channels.',
  },
  {
    icon: Pin,
    title: 'Pinned Messages',
    description: 'Pin important messages for quick reference and team-wide visibility.',
  },
  {
    icon: Bell,
    title: 'Smart Notifications',
    description: 'Mention notifications, unread badges, do-not-disturb mode, and inbox management.',
  },
  {
    icon: Pencil,
    title: 'Rich Text Editor',
    description: 'Format messages with bold, italic, code blocks, lists, links, and markdown.',
  },
  {
    icon: Lock,
    title: 'Secure Authentication',
    description: 'JWT-based auth with secure registration, login, and session management.',
  },
  {
    icon: Settings,
    title: 'Profile Customization',
    description: 'Custom avatars, banners, bios, status messages, and presence settings.',
  },
  {
    icon: Globe,
    title: 'Invite System',
    description: 'Generate invite codes and links to grow your community effortlessly.',
  },
  {
    icon: Zap,
    title: 'WebSocket Powered',
    description: 'Real-time events via Socket.IO for instant updates across all connected clients.',
  },
];

const STATS = [
  { value: 16, suffix: '+', label: 'Core Features' },
  { value: 50, prefix: '<', suffix: 'ms', label: 'Message Latency' },
  { value: 100, suffix: '%', label: 'Real-time' },
  { value: 0, text: 'Open', label: 'Source' },
];

/* ═══════════════════════ Floating Particles (Monochrome) ═══════════════════════ */
interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

const FloatingParticles: React.FC<{ count?: number }> = React.memo(({ count = 40 }) => {
  const particles = useMemo<Particle[]>(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 3 + 1,
      duration: Math.random() * 20 + 15,
      delay: Math.random() * -20,
      opacity: Math.random() * 0.15 + 0.02,
    })), [count]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-foreground"
          style={{
            width: p.size,
            height: p.size,
            left: `${p.x}%`,
            top: `${p.y}%`,
            opacity: p.opacity,
          }}
          animate={{
            y: [0, -30, 0, 30, 0],
            x: [0, 15, -15, 10, 0],
            scale: [1, 1.2, 0.8, 1.1, 1],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
});

/* ═══════════════════════ Animated Gradient Orbs (Monochrome) ═══════════════════════ */
const GradientOrbs: React.FC = React.memo(() => {
  const isDark = document.documentElement.classList.contains('dark');
  const orbColor = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
  
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute w-[800px] h-[800px] rounded-full blur-[180px]"
        style={{
          background: `radial-gradient(circle, ${orbColor} 0%, transparent 70%)`,
          top: '-20%',
          left: '-10%',
        }}
        animate={{
          x: [0, 100, 50, 0],
          y: [0, 50, -30, 0],
          scale: [1, 1.1, 0.95, 1],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute w-[600px] h-[600px] rounded-full blur-[150px]"
        style={{
          background: `radial-gradient(circle, ${orbColor} 0%, transparent 70%)`,
          top: '30%',
          right: '-5%',
        }}
        animate={{
          x: [0, -80, -40, 0],
          y: [0, -60, 40, 0],
          scale: [1, 0.9, 1.1, 1],
        }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
});

/* ═══════════════════════ Magnetic Button (SaaS Black/White) ═══════════════════════ */
const MagneticButton: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  variant?: 'default' | 'outline' | 'ghost' | 'primary';
  size?: 'default' | 'sm' | 'lg';
}> = ({ children, className = '', onClick, variant = 'default', size = 'default' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 300, damping: 20 });
  const springY = useSpring(y, { stiffness: 300, damping: 20 });

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    x.set((e.clientX - centerX) * 0.15);
    y.set((e.clientY - centerY) * 0.15);
  }, [x, y]);

  const handleMouseLeave = useCallback(() => {
    x.set(0);
    y.set(0);
  }, [x, y]);

  // SaaS Primary Button Styling (Black in light mode, White in dark mode)
  const primaryClasses = variant === 'primary' 
    ? 'bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xl shadow-zinc-900/20 dark:shadow-zinc-50/20 border border-zinc-800 dark:border-zinc-200'
    : '';

  return (
    <motion.div
      ref={ref}
      style={{ x: springX, y: springY }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="inline-block"
    >
      <Button 
        variant={variant === 'primary' ? 'default' : variant} 
        size={size} 
        onClick={onClick} 
        className={`${primaryClasses} ${className} transition-all duration-300`}
      >
        {children}
      </Button>
    </motion.div>
  );
};

/* ═══════════════════════ 3D Tilt Card (Monochrome) ═══════════════════════ */
const TiltCard3D: React.FC<{
  children: React.ReactNode;
  className?: string;
  index?: number;
}> = ({ children, className, index = 0 }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const cardScale = useMotionValue(1);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const springRotateX = useSpring(rotateX, { stiffness: 300, damping: 30 });
  const springRotateY = useSpring(rotateY, { stiffness: 300, damping: 30 });
  const springScale = useSpring(cardScale, { stiffness: 300, damping: 30 });

  const glareBackground = useTransform(
    [glareX, glareY, glareOpacity],
    ([gx, gy, go]: number[]) =>
      `radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,${go}), transparent 60%)`
  );

  const isDark = document.documentElement.classList.contains('dark');
  const glowColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
  const bottomGlowOpacity = useTransform(cardScale, [1, 1.05], [0, 0.5]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const xPos = (e.clientX - rect.left) / rect.width;
    const yPos = (e.clientY - rect.top) / rect.height;
    rotateX.set((yPos - 0.5) * -15);
    rotateY.set((xPos - 0.5) * 15);
    cardScale.set(1.05);
    glareX.set(xPos * 100);
    glareY.set(yPos * 100);
    glareOpacity.set(isDark ? 0.15 : 0.3);
  }, [rotateX, rotateY, cardScale, glareX, glareY, glareOpacity, isDark]);

  const handleMouseLeave = useCallback(() => {
    rotateX.set(0);
    rotateY.set(0);
    cardScale.set(1);
    glareOpacity.set(0);
  }, [rotateX, rotateY, cardScale, glareOpacity]);

  const viewRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(viewRef, { once: true, margin: '-50px' });

  return (
    <motion.div
      ref={viewRef}
      initial={{ opacity: 0, y: 40, rotateX: 10 }}
      animate={isInView ? { opacity: 1, y: 0, rotateX: 0 } : {}}
      transition={{
        duration: 0.6,
        delay: index * 0.05,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      style={{ perspective: '1000px' }}
    >
      <motion.div
        ref={cardRef}
        className={className}
        style={{
          rotateX: springRotateX,
          rotateY: springRotateY,
          scale: springScale,
          transformStyle: 'preserve-3d',
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        whileTap={{ scale: 0.98 }}
      >
        {children}
        {/* Glare overlay */}
        <motion.div
          className="absolute inset-0 rounded-xl pointer-events-none z-10"
          style={{ background: glareBackground }}
        />
        {/* Bottom glow */}
        <motion.div
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-8 rounded-full blur-xl pointer-events-none -z-10"
          style={{
            background: glowColor,
            opacity: bottomGlowOpacity,
          }}
        />
      </motion.div>
    </motion.div>
  );
};

/* ═══════════════════════ Animated Counter ═══════════════════════ */
const AnimatedCounter: React.FC<{
  value: number;
  prefix?: string;
  suffix?: string;
  text?: string;
  label: string;
  delay?: number;
}> = ({ value, prefix = '', suffix = '', text, label, delay = 0 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView || text) return;
    const duration = 2000;
    const steps = 60;
    const increment = value / steps;
    let current = 0;
    const timer = setTimeout(() => {
      const interval = setInterval(() => {
        current += increment;
        if (current >= value) {
          setCount(value);
          clearInterval(interval);
        } else {
          setCount(Math.floor(current));
        }
      }, duration / steps);
    }, delay * 1000);
    return () => clearTimeout(timer);
  }, [isInView, value, text, delay]);

  return (
    <motion.div
      ref={ref}
      className="text-center"
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{
        duration: 0.7,
        delay,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
    >
      <motion.div
        className="text-4xl md:text-5xl font-black tracking-tight text-foreground"
        animate={isInView ? { scale: [1, 1.05, 1] } : {}}
        transition={{ duration: 0.5, delay: delay + 0.3 }}
      >
        {text || `${prefix}${count}${suffix}`}
      </motion.div>
      <motion.div
        className="text-sm text-muted-foreground mt-2 font-medium"
        initial={{ opacity: 0 }}
        animate={isInView ? { opacity: 1 } : {}}
        transition={{ delay: delay + 0.4 }}
      >
        {label}
      </motion.div>
    </motion.div>
  );
};

/* ═══════════════════════ Text Reveal Animation ═══════════════════════ */
const TextReveal: React.FC<{
  children: string;
  className?: string;
  delay?: number;
  as?: 'h1' | 'h2' | 'p' | 'span';
}> = ({ children, className, delay = 0, as: Tag = 'span' }) => {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });
  const words = children.split(' ');

  return (
    <Tag className={className} ref={ref as React.Ref<any>}>
      {words.map((word, i) => (
        <span key={i} className="inline-block overflow-hidden py-[0.18em] mr-[0.25em] align-top">
          <motion.span
            className="inline-block leading-none"
            initial={{ y: '100%', opacity: 0 }}
            animate={isInView ? { y: '0%', opacity: 1 } : {}}
            transition={{
              duration: 0.6,
              delay: delay + i * 0.04,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
};

/* ═══════════════════════ Scroll Progress Bar ═══════════════════════ */
const ScrollProgress: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });

  return (
    <motion.div
      className="fixed top-0 left-0 right-0 h-[2px] bg-foreground origin-left z-[60]"
      style={{ scaleX }}
    />
  );
};

/* ═══════════════════════ Floating 3D Shape ═══════════════════════ */
const Float3DShape: React.FC<{
  className?: string;
  delay?: number;
  duration?: number;
  rotateRange?: number;
}> = ({ className = '', delay = 0, duration = 6, rotateRange = 20 }) => (
  <motion.div
    className={`absolute pointer-events-none ${className}`}
    animate={{
      y: [0, -15, 0, 15, 0],
      rotateX: [0, rotateRange, 0, -rotateRange, 0],
      rotateY: [0, -rotateRange, 0, rotateRange, 0],
      rotateZ: [0, 5, 0, -5, 0],
    }}
    transition={{
      duration,
      delay,
      repeat: Infinity,
      ease: 'easeInOut',
    }}
    style={{ perspective: '500px', transformStyle: 'preserve-3d' }}
  />
);

/* ═══════════════════════ Section Divider ═══════════════════════ */
const AnimatedDivider: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });

  return (
    <div ref={ref} className="flex items-center justify-center py-4">
      <motion.div
        className="h-px bg-gradient-to-r from-transparent via-border to-transparent"
        initial={{ width: 0 }}
        animate={isInView ? { width: '80%' } : {}}
        transition={{ duration: 1.2, ease: 'easeInOut' }}
      />
    </div>
  );
};

/* ═══════════════════════ Landing Page ═══════════════════════ */
interface LandingPageProps {
  onGetStarted: () => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted }) => {
  const { scrollY } = useScroll();
  const { resolvedDark: isDark, mode, setMode } = useTheme();
  const [loaded, setLoaded] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const toggleTheme = useCallback(() => {
    setMode(isDark ? 'light' : 'dark');
  }, [isDark, setMode]);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 100);
    return () => clearTimeout(t);
  }, []);

  const heroContentOpacity = useTransform(heroScrollProgress, [0, 0.74, 0.93, 1], [1, 1, 0.28, 0]);
  const heroPreviewOpacity = useTransform(heroScrollProgress, [0, 0.82, 0.98, 1], [1, 1, 0.08, 0]);
  const heroPreviewScale = useTransform(heroScrollProgress, [0, 0.86, 1], [1, 1, 0.92]);
  const navBgOpacity = useTransform(scrollY, [0, 100], [0, 1]);

  // Nav computed styles
  const navBg = useTransform(navBgOpacity, (v) =>
    isDark
      ? `rgba(9,9,11,${v * 0.85})`
      : `rgba(255,255,255,${v * 0.85})`
  );
  const navBlur = useTransform(navBgOpacity, (v) => `blur(${v * 20}px)`);
  const navBorder = useTransform(navBgOpacity, (v) =>
    isDark
      ? `rgba(255,255,255,${v * 0.08})`
      : `rgba(0,0,0,${v * 0.06})`
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden selection:bg-foreground selection:text-background">
      <ScrollProgress />

      {/* ─────── Navigation ─────── */}
      <motion.nav
        className="fixed top-0 left-0 right-0 z-50 border-b"
        style={{
          backgroundColor: navBg,
          backdropFilter: navBlur,
          borderColor: navBorder,
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <motion.div
            className="flex items-center gap-3"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
          >
            <motion.img
              src={rabbitLogo}
              alt="Rabit"
              className="h-8 w-auto"
              style={{ filter: isDark ? 'invert(1) brightness(2)' : 'none' }}
              whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
              transition={{ duration: 0.4 }}
            />
            <span className="text-lg font-bold tracking-tight">Rabit</span>
          </motion.div>

          <motion.div
            className="flex items-center gap-3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            {/* Theme toggle */}
            <motion.button
              onClick={toggleTheme}
              className="size-9 rounded-full border border-border/50 bg-card/60 backdrop-blur-sm flex items-center justify-center hover:bg-muted transition-colors"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <motion.div
                key={isDark ? 'moon' : 'sun'}
                initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
                transition={{ duration: 0.3 }}
              >
                {isDark ? <Sun className="size-4 text-yellow-400" /> : <Moon className="size-4 text-foreground" />}
              </motion.div>
            </motion.button>

            <MagneticButton variant="ghost" size="sm" onClick={onGetStarted}>
              Sign in
            </MagneticButton>
            <MagneticButton
              variant="primary"
              size="sm"
              onClick={onGetStarted}
              className="rounded-full px-5 gap-1.5"
            >
              Get Started <ArrowRight className="size-3.5" />
            </MagneticButton>
            <MagneticButton
              variant="ghost"
              size="sm"
              onClick={() => setDocsOpen(true)}
              className="rounded-full px-4 gap-1.5 border border-border/50"
            >
              <BookOpen className="size-3.5" /> Docs
            </MagneticButton>
          </motion.div>
        </div>
      </motion.nav>

      {/* ─────── Hero Section ─────── */}
      <section ref={heroRef} className="relative px-6 overflow-x-hidden min-h-[220vh]">
        {/* Animated background layers */}
        <GradientOrbs />
        <FloatingParticles count={15} />

        {/* SaaS Grid Pattern */}
        <motion.div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)'
              : 'linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)',
            backgroundSize: '4rem 4rem',
            maskImage: 'radial-gradient(circle at center, black, transparent 80%)',
            WebkitMaskImage: 'radial-gradient(circle at center, black, transparent 80%)',
          }}
        />

        <div className="sticky top-16 flex min-h-[calc(100vh-4rem)] items-center justify-center py-16">
          <div className="relative w-full max-w-5xl mx-auto text-center z-10">
            {/* Floating 3D decorative shapes (Monochrome) */}
            <Float3DShape className="top-[15%] left-[8%] size-16 rounded-2xl border border-foreground/10 bg-foreground/5 backdrop-blur-sm" delay={0} duration={8} />
            <Float3DShape className="top-[25%] right-[10%] size-12 rounded-full border border-foreground/10 bg-foreground/5 backdrop-blur-sm" delay={1} duration={7} />
            <Float3DShape className="bottom-[30%] left-[12%] size-10 rounded-xl border border-foreground/10 bg-foreground/5 backdrop-blur-sm" delay={2} duration={9} />
            <Float3DShape className="bottom-[20%] right-[15%] size-14 rounded-2xl border border-foreground/10 bg-foreground/5 backdrop-blur-sm" delay={0.5} duration={6} rotateRange={25} />
            <Float3DShape className="top-[50%] left-[5%] size-8 rounded-lg border border-foreground/10 bg-foreground/5 backdrop-blur-sm" delay={1.5} duration={10} />

        <motion.div className="relative" style={{ opacity: heroContentOpacity }}>
          {/* Sparkle badge */}
          <motion.div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-border/60 bg-background/50 backdrop-blur-md mb-8 shadow-sm"
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={loaded ? { opacity: 1, y: 0, scale: 1 } : {}}
            transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <motion.div
              animate={{ rotate: [0, 180, 360] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
            >
              <Command className="size-3.5 text-foreground" />
            </motion.div>
            <span className="text-xs font-medium text-foreground">The new standard for communication</span>
            <motion.div
              className="size-1.5 rounded-full bg-foreground"
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </motion.div>

          {/* Logo with 3D hover */}
          <motion.div
            className="flex justify-center mb-8"
            initial={{ opacity: 0, y: 50, rotateX: 25, scale: 0.8 }}
            animate={loaded ? { opacity: 1, y: 0, rotateX: 0, scale: 1 } : {}}
            transition={{ duration: 1, delay: 0.15, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ perspective: '1000px' }}
          >
            <motion.img
              src={rabitFullLogo}
              alt="Rabit"
              className="h-24 md:h-36 w-auto drop-shadow-2xl"
              style={{ filter: isDark ? 'invert(1) brightness(2)' : 'none' }}
              whileHover={{
                scale: 1.05,
                rotateY: [0, -5, 5, 0],
                filter: isDark ? 'invert(1) brightness(2) drop-shadow(0 0 40px rgba(255,255,255,0.1))' : 'drop-shadow(0 0 40px rgba(0,0,0,0.1))',
              }}
              transition={{ duration: 0.6 }}
            />
          </motion.div>

          {/* Headline with text reveal */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={loaded ? { opacity: 1 } : {}}
            transition={{ duration: 0.3, delay: 0.3 }}
          >
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight leading-[1.15] pb-3 mb-6 overflow-visible">
              <TextReveal delay={0.3}>Communication</TextReveal>
              <br />
              <motion.span
                className="inline-block"
                initial={{ opacity: 0, y: 40, rotateX: 40 }}
                animate={loaded ? { opacity: 1, y: 0, rotateX: 0 } : {}}
                transition={{ duration: 0.8, delay: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
              >
                <motion.span
                  className="inline-block bg-clip-text text-transparent"
                  animate={{
                    backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
                  }}
                  style={{
                    backgroundImage: isDark 
                      ? 'linear-gradient(90deg, #fff, #a1a1aa, #fff)' 
                      : 'linear-gradient(90deg, #000, #52525b, #000)',
                    backgroundSize: '200% 100%',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
                >
                  Reimagined
                </motion.span>
              </motion.span>
            </h1>
          </motion.div>

          {/* Subtitle */}
          <motion.p
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed"
            initial={{ opacity: 0, y: 30 }}
            animate={loaded ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.7 }}
          >
            A modern, real-time chat application with servers, channels, threads,
            reactions, file sharing, and everything you need to connect.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            className="flex items-center justify-center gap-4 flex-wrap"
            initial={{ opacity: 0, y: 30 }}
            animate={loaded ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.85 }}
          >
            <MagneticButton
              variant="primary"
              size="lg"
              onClick={onGetStarted}
              className="rounded-full px-8 h-[3.25rem] text-base font-semibold gap-2"
            >
              <motion.span className="flex items-center gap-2">
                Start Chatting
                <motion.span
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <ArrowRight className="size-4" />
                </motion.span>
              </motion.span>
            </MagneticButton>
            <MagneticButton
              size="lg"
              variant="outline"
              onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded-full px-8 h-[3.25rem] text-base font-semibold group border-border hover:bg-muted"
            >
              <motion.span className="flex items-center gap-2">
                <Play className="size-4 group-hover:scale-110 transition-transform" />
                Explore Features
              </motion.span>
            </MagneticButton>
          </motion.div>

          {/* ── 3D App Preview Mockup ── */}
          <motion.div
            className="mt-20 max-w-5xl mx-auto"
            style={{
              opacity: heroPreviewOpacity,
              scale: heroPreviewScale,
              perspective: '1500px',
              transformStyle: 'preserve-3d',
            }}
            initial={{
              opacity: 0,
              y: 80,
              rotateX: 25,
              scale: 0.85,
            }}
            animate={loaded ? {
              opacity: 1,
              y: 0,
              rotateX: 5,
              scale: 1,
            } : {}}
            transition={{ duration: 1.2, delay: 1, ease: [0.25, 0.46, 0.45, 0.94] }}
            whileHover={{ rotateX: 0, scale: 1.02, y: -5 }}
          >
            <div className="relative rounded-2xl border border-border/60 bg-card/90 backdrop-blur-md shadow-[0_24px_80px_rgba(0,0,0,0.18)] overflow-hidden ring-1 ring-foreground/5">
              {/* Animated border glow (Monochrome) */}
              <motion.div
                className="absolute -inset-px rounded-2xl pointer-events-none z-20"
                style={{
                  background: isDark 
                    ? 'linear-gradient(90deg, rgba(255,255,255,0.1), rgba(255,255,255,0.3), rgba(255,255,255,0.1))'
                    : 'linear-gradient(90deg, rgba(0,0,0,0.05), rgba(0,0,0,0.15), rgba(0,0,0,0.05))',
                  backgroundSize: '200% 100%',
                  opacity: 0.75,
                  mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  maskComposite: 'exclude',
                  padding: '1px',
                  borderRadius: '1rem',
                }}
                animate={{
                  backgroundPosition: ['0% 50%', '200% 50%'],
                }}
                transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
              />

              {/* Mock titlebar */}
              <div className="h-11 bg-muted/35 border-b border-border/50 flex items-center px-4 gap-2">
                <div className="flex gap-1.5">
                  <motion.div className="size-3 rounded-full bg-zinc-300 dark:bg-zinc-700" whileHover={{ scale: 1.3 }} />
                  <motion.div className="size-3 rounded-full bg-zinc-300 dark:bg-zinc-700" whileHover={{ scale: 1.3 }} />
                  <motion.div className="size-3 rounded-full bg-zinc-300 dark:bg-zinc-700" whileHover={{ scale: 1.3 }} />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="h-5 w-48 rounded-md bg-muted/55" />
                </div>
              </div>

              {/* Mock layout */}
              <div className="flex h-[340px] md:h-[430px]">
                {/* Sidebar mock */}
                <div className="w-[4.5rem] bg-muted/20 border-r border-border/30 p-2.5 space-y-2.5">
                  <motion.div
                    className="size-11 rounded-xl bg-foreground/5 mx-auto flex items-center justify-center border border-border/40"
                    animate={{ rotate: [0, 0, 360] }}
                    transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                  >
                    <img src={rabbitLogo} alt="" className="size-6 opacity-75 grayscale" style={{ filter: isDark ? 'invert(1) brightness(2)' : 'none' }} />
                  </motion.div>
                  <div className="w-6 h-px bg-border/30 mx-auto" />
                  {[...Array(4)].map((_, i) => (
                    <motion.div
                      key={i}
                      className="size-10 rounded-xl bg-muted/40 mx-auto"
                      initial={{ opacity: 0, scale: 0 }}
                      animate={loaded ? { opacity: 1, scale: 1 } : {}}
                      transition={{ delay: 1.5 + i * 0.1, duration: 0.4, type: 'spring' }}
                    />
                  ))}
                </div>

                {/* Channel list mock */}
                  <div className="w-48 bg-muted/10 border-r border-border/30 p-3.5 space-y-1.5">
                    <div className="h-5 w-32 rounded bg-muted/45 mb-3" />
                  <div className="h-3 w-16 rounded bg-muted/30 mt-2" />
                  {[...Array(5)].map((_, i) => (
                    <motion.div
                      key={i}
                        className={`h-7 rounded-md ${i === 1 ? 'bg-foreground/10 ring-1 ring-foreground/10' : 'bg-muted/20'} px-2.5 flex items-center gap-1.5`}
                      initial={{ opacity: 0, x: -20 }}
                      animate={loaded ? { opacity: 1, x: 0 } : {}}
                      transition={{ delay: 1.8 + i * 0.08, duration: 0.4 }}
                    >
                      <div className="size-3 rounded-sm bg-muted-foreground/20" />
                        <div className={`h-2.5 ${i === 0 ? 'w-16' : i === 1 ? 'w-20' : i === 2 ? 'w-14' : 'w-[4.5rem]'} rounded bg-muted-foreground/20`} />
                    </motion.div>
                  ))}
                </div>

                {/* Chat area mock */}
                <div className="flex-1 flex flex-col">
                    <div className="h-11 border-b border-border/30 px-4 flex items-center gap-2 bg-background/20">
                    <div className="size-3 rounded-sm bg-muted-foreground/25" />
                    <div className="h-3 w-20 rounded bg-muted-foreground/20" />
                  </div>
                    <div className="flex-1 p-5 space-y-4 bg-gradient-to-b from-background/5 to-transparent">
                    {[
                      { w: '60%', d: 2.0 },
                      { w: '45%', d: 2.2 },
                      { w: '70%', d: 2.4 },
                    ].map((msg, i) => (
                      <motion.div
                        key={i}
                        className="flex items-start gap-2"
                        initial={{ opacity: 0, y: 15 }}
                        animate={loaded ? { opacity: 1, y: 0 } : {}}
                        transition={{ delay: msg.d, duration: 0.5 }}
                      >
                        <div className="size-8 rounded-full bg-muted/45 shrink-0 border border-border/30" />
                        <div className="space-y-1">
                          <div className="h-2.5 w-16 rounded bg-muted-foreground/15" />
                          <div className="h-3 rounded bg-muted/35" style={{ width: msg.w }} />
                        </div>
                      </motion.div>
                    ))}
                    {/* Typing indicator animation */}
                    <motion.div
                      className="flex items-center gap-1 pl-10"
                      initial={{ opacity: 0 }}
                      animate={loaded ? { opacity: [0, 1, 1, 0] } : {}}
                      transition={{ delay: 3, duration: 3, repeat: Infinity, repeatDelay: 2 }}
                    >
                      {[0, 1, 2].map((dot) => (
                        <motion.div
                          key={dot}
                          className="size-1.5 rounded-full bg-muted-foreground/30"
                          animate={{ y: [0, -3, 0] }}
                          transition={{
                            duration: 0.6,
                            delay: dot * 0.15,
                            repeat: Infinity,
                            repeatDelay: 0.3,
                          }}
                        />
                      ))}
                    </motion.div>
                  </div>
                  <div className="h-[3.25rem] border-t border-border/30 px-4 flex items-center bg-background/25">
                    <motion.div
                      className="flex-1 h-8 rounded-lg bg-muted/30"
                      animate={{ opacity: [0.3, 0.6, 0.3] }}
                      transition={{ duration: 3, repeat: Infinity }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Reflection */}
            <motion.div
              className="h-24 mt-2 rounded-2xl bg-gradient-to-b from-foreground/[0.06] to-transparent blur-md"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 4, repeat: Infinity }}
            />
          </motion.div>
        </motion.div>
          </div>
        </div>
      </section>

      {/* ─────── Built With / Open Source Banner ─────── */}
      <section className="py-16 border-y border-border/30 bg-muted/10 overflow-hidden relative">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="space-y-6"
          >
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {[
                { icon: Zap, label: 'Blazing Fast', color: isDark ? 'text-yellow-400' : 'text-yellow-600' },
                { icon: Shield, label: 'Secure by Default', color: isDark ? 'text-green-400' : 'text-green-600' },
                { icon: Globe, label: 'Multilingual', color: isDark ? 'text-blue-400' : 'text-blue-600' },
                { icon: Smartphone, label: 'Responsive', color: isDark ? 'text-purple-400' : 'text-purple-600' },
              ].map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 + i * 0.1, type: 'spring', stiffness: 200 }}
                  whileHover={{ scale: 1.05, y: -2 }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-border/50 bg-card/60 backdrop-blur-sm shadow-sm"
                >
                  <item.icon className={cn('size-4', item.color)} />
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                </motion.div>
              ))}
            </div>
            <motion.p
              className="text-sm text-muted-foreground max-w-lg mx-auto"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
            >
              Open-source, self-hostable, and built with the tools developers love.
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* ─────── Stats ─────── */}
      <section className="py-20 px-6 relative">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          {STATS.map((stat, i) => (
            <AnimatedCounter
              key={stat.label}
              value={stat.value}
              prefix={stat.prefix}
              suffix={stat.suffix}
              text={stat.text}
              label={stat.label}
              delay={i * 0.15}
            />
          ))}
        </div>
      </section>

      {/* ─────── Features Grid ─────── */}
      <section id="features" className="py-24 px-6 relative">
        <FloatingParticles count={10} />

        <div className="max-w-7xl mx-auto relative z-10">
          {/* Section header */}
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: '-100px' }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <Badge variant="outline" className="mb-4 rounded-full px-4 py-1.5 backdrop-blur-sm border-foreground/20">
                <motion.div
                  animate={{ rotate: [0, 360] }}
                  transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                  className="mr-1.5"
                >
                  <Layers className="size-3" />
                </motion.div>
                Features
              </Badge>
            </motion.div>

            <TextReveal
              as="h2"
              className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight mb-4"
              delay={0.1}
            >
              Everything you need
            </TextReveal>

            <motion.p
              className="text-lg text-muted-foreground max-w-2xl mx-auto"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              From real-time messaging to server management — every feature built with
              performance and usability in mind.
            </motion.p>
          </motion.div>

          {/* Feature cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((feature, i) => (
              <TiltCard3D
                key={feature.title}
                className="relative group cursor-default"
                index={i}
              >
                <Card className="h-full border-border/50 bg-card/50 backdrop-blur-sm hover:border-foreground/20 transition-colors duration-300 overflow-hidden">
                  <CardContent className="p-5 relative">
                    {/* Hover glow background */}
                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                      style={{
                        background: isDark 
                          ? 'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.05), transparent 70%)'
                          : 'radial-gradient(circle at 50% 0%, rgba(0,0,0,0.03), transparent 70%)',
                      }}
                    />

                    <motion.div
                      className="inline-flex items-center justify-center size-11 rounded-xl bg-foreground/5 mb-3 relative border border-foreground/10"
                      whileHover={{ scale: 1.1, rotate: [0, -5, 5, 0] }}
                      transition={{ duration: 0.4 }}
                    >
                      <feature.icon className="size-5 text-foreground" />
                    </motion.div>

                    <h3 className="text-sm font-bold mb-1.5 relative">{feature.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed relative">{feature.description}</p>
                  </CardContent>
                </Card>
              </TiltCard3D>
            ))}
          </div>
        </div>
      </section>

      {/* ─────── Platform / Tech Stack ─────── */}
      <section className="py-24 px-6 bg-muted/20 relative overflow-hidden border-y border-border/30">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)'
              : 'radial-gradient(circle at 1px 1px, rgba(0,0,0,0.05) 1px, transparent 0)',
            backgroundSize: '32px 32px',
          }}
        />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <TextReveal
            as="h2"
            className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight mb-4"
          >
            Modern tech stack
          </TextReveal>

          <motion.p
            className="text-lg text-muted-foreground max-w-2xl mx-auto mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            Built with React, NestJS, Socket.IO, and shadcn/ui for a professional, maintainable architecture.
          </motion.p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: Monitor,
                title: 'React Frontend',
                desc: 'TypeScript, Tailwind CSS, shadcn/ui, Vite for blazing-fast builds.',
              },
              {
                icon: Layers,
                title: 'NestJS Backend',
                desc: 'Modular architecture with JWT auth, WebSockets, and REST APIs.',
              },
              {
                icon: Smartphone,
                title: 'Real-time Engine',
                desc: 'Socket.IO for instant messaging, typing indicators, and live presence.',
              },
            ].map((item, i) => (
              <TiltCard3D
                key={item.title}
                className="relative"
                index={i}
              >
                <Card className="h-full border-border/50 bg-card/80 backdrop-blur-sm overflow-hidden">
                  <CardContent className="p-8 text-center relative">
                    <motion.div
                      className="inline-flex items-center justify-center size-16 rounded-2xl bg-foreground/5 border border-foreground/10 mb-5"
                      whileHover={{
                        scale: 1.1,
                        rotateY: 180,
                      }}
                      transition={{ duration: 0.6, type: 'spring' }}
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                      <item.icon className="size-8 text-foreground" />
                    </motion.div>

                    <h3 className="text-lg font-bold mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </CardContent>
                </Card>
              </TiltCard3D>
            ))}
          </div>
        </div>
      </section>

      {/* ─────── Social Proof ─────── */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="max-w-4xl mx-auto relative z-10">
          <motion.div
            className="text-center"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <motion.div
              className="inline-flex items-center gap-1 mb-8"
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              {[...Array(5)].map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10, rotate: -20 }}
                  whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 200 }}
                >
                  <Star className="size-6 text-foreground fill-foreground" />
                </motion.div>
              ))}
            </motion.div>

            <motion.blockquote
              className="text-2xl md:text-3xl font-bold leading-relaxed mb-8 text-foreground/90"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3, duration: 0.8 }}
            >
              &ldquo;An open-source chat platform that rivals the best.
              <br />
              <span className="text-muted-foreground">
                Fast, beautiful, and feature-complete.
              </span>
              &rdquo;
            </motion.blockquote>

            <motion.div
              className="flex items-center justify-center gap-3"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
            >
              <div className="size-10 rounded-full bg-foreground flex items-center justify-center text-background font-bold text-sm">
                A
              </div>
              <div className="text-left">
                <div className="text-sm font-semibold">Ahmed Almalki</div>
                <div className="text-xs text-muted-foreground">Developer</div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ─────── CTA Section ─────── */}
      <section className="py-32 px-6 relative overflow-hidden">
        {/* Animated mesh gradient background */}
        <motion.div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isDark
              ? 'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.05) 0%, transparent 70%)'
              : 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.03) 0%, transparent 70%)',
          }}
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.5, 1, 0.5],
          }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Floating decorative rings */}
        <Float3DShape className="top-[20%] left-[15%] size-24 rounded-full border-2 border-foreground/10" delay={0} duration={10} rotateRange={30} />
        <Float3DShape className="bottom-[20%] right-[15%] size-20 rounded-full border-2 border-foreground/10" delay={1} duration={8} rotateRange={25} />

        <motion.div
          className="max-w-3xl mx-auto text-center relative z-10"
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <motion.div
            whileHover={{ scale: 1.1, rotate: [0, -5, 5, 0] }}
            transition={{ duration: 0.5 }}
            className="inline-block"
          >
            <img src={rabbitLogo} alt="" className="h-16 w-auto mx-auto mb-8 opacity-70 grayscale" style={{ filter: isDark ? 'invert(1) brightness(2)' : 'none' }} />
          </motion.div>

          <TextReveal
            as="h2"
            className="text-4xl md:text-6xl font-black tracking-tight mb-5"
          >
            Ready to start?
          </TextReveal>

          <motion.p
            className="text-lg md:text-xl text-muted-foreground mb-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            Join and experience the next generation of team communication.
          </motion.p>

          {/* Animated CTA button with glow */}
          <motion.div
            className="relative inline-block"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {/* Pulsing glow behind button */}
            <motion.div
              className="absolute -inset-1 rounded-full blur-lg"
              style={{
                background: isDark 
                  ? 'linear-gradient(90deg, rgba(255,255,255,0.2), rgba(255,255,255,0.4), rgba(255,255,255,0.2))'
                  : 'linear-gradient(90deg, rgba(0,0,0,0.1), rgba(0,0,0,0.2), rgba(0,0,0,0.1))',
                backgroundSize: '200% 100%',
              }}
              animate={{
                backgroundPosition: ['0% 50%', '200% 50%'],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{
                backgroundPosition: { duration: 3, repeat: Infinity, ease: 'linear' },
                opacity: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
              }}
            />
            <MagneticButton
              variant="primary"
              size="lg"
              onClick={onGetStarted}
              className="relative rounded-full px-12 h-14 text-lg font-bold gap-2"
            >
              Launch Rabit
              <motion.span
                animate={{ x: [0, 4, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <ChevronRight className="size-5" />
              </motion.span>
            </MagneticButton>
          </motion.div>
        </motion.div>
      </section>

      {/* ─────── Footer ─────── */}
      <motion.footer
        className="py-8 px-6 border-t border-border/30"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-muted-foreground">
          <motion.div
            className="flex items-center gap-2"
            whileHover={{ scale: 1.02 }}
          >
            <img src={rabbitLogo} alt="" className="h-4 w-auto opacity-40 grayscale" style={{ filter: isDark ? 'invert(1) brightness(2)' : 'none' }} />
            <span>Rabit Chat</span>
          </motion.div>
          <span>Built with React, NestJS &amp; shadcn/ui by Ahmed Almalki</span>
        </div>
      </motion.footer>

      {/* Docs overlay */}
      <Suspense fallback={null}>
        <DocsPage open={docsOpen} onClose={() => setDocsOpen(false)} />
      </Suspense>
    </div>
  );
};

export default LandingPage;

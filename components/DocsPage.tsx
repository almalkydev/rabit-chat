import React, { useState, useCallback, useEffect } from 'react';
import { useI18n } from '../contexts/I18nContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  X, BookOpen, Rocket, Layers, Code2, HelpCircle, Keyboard,
  MessageSquare, Users, Hash, Reply, Mail, UserPlus, Shield,
  Phone, Palette, Bell, Search as SearchIcon, FileText, Smile,
  Paperclip, Globe, ChevronRight, ChevronDown, Terminal, Server,
  Monitor, Cpu, Zap, ExternalLink, Copy, Check,
} from 'lucide-react';

/* ═══════════════════════════════════════════════════════════
   DOCS PAGE – Full screen overlay
   ═══════════════════════════════════════════════════════════ */

type DocsSection = 'getting-started' | 'setup' | 'features' | 'tech-stack' | 'shortcuts' | 'faq';

const sectionIcons: Record<DocsSection, React.ElementType> = {
  'getting-started': Rocket,
  'setup': Terminal,
  'features': Layers,
  'tech-stack': Cpu,
  'shortcuts': Keyboard,
  'faq': HelpCircle,
};

interface Props {
  open: boolean;
  onClose: () => void;
}

const DocsPage: React.FC<Props> = ({ open, onClose }) => {
  const { t, dir } = useI18n();
  const [activeSection, setActiveSection] = useState<DocsSection>('getting-started');
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (open) {
      setExiting(false);
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open]);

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

  if (!open && !exiting) return null;

  const sections: { key: DocsSection; label: string }[] = [
    { key: 'getting-started', label: t('docs.gettingStarted') },
    { key: 'setup', label: t('docs.setup') },
    { key: 'features', label: t('docs.features') },
    { key: 'tech-stack', label: t('docs.techStack') },
    { key: 'shortcuts', label: t('docs.shortcuts') },
    { key: 'faq', label: t('docs.faq') },
  ];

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

      {/* Container */}
      <div
        className={cn(
          'relative m-auto w-full max-w-[1000px] h-[min(92vh,800px)] rounded-2xl bg-card border border-border shadow-2xl flex overflow-hidden transition-all duration-300 ease-out',
          visible && !exiting ? 'translate-y-0 scale-100' : 'translate-y-8 scale-95',
        )}
      >
        {/* Left sidebar */}
        <nav className="w-[220px] bg-sidebar border-r border-border flex flex-col shrink-0">
          <div className="px-4 pt-5 pb-3 flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-sidebar-foreground tracking-wide uppercase">
              {t('docs.title')}
            </h2>
          </div>
          <div className="flex-1 px-2 space-y-0.5 overflow-y-auto">
            {sections.map(({ key, label }) => {
              const Icon = sectionIcons[key];
              return (
                <button
                  key={key}
                  onClick={() => setActiveSection(key)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200',
                    activeSection === key
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="h-14 px-6 flex items-center justify-between border-b border-border shrink-0">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {sections.find(s => s.key === activeSection)?.label}
              </h3>
              <p className="text-xs text-muted-foreground -mt-0.5">
                {t('docs.subtitle')}
              </p>
            </div>
            <Button variant="ghost" size="icon" className="size-8 rounded-lg" onClick={handleClose}>
              <X className="size-4" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 relative overflow-hidden">
            <div
              key={activeSection}
              className="absolute inset-0 animate-[settings-fade-in_0.2s_ease-out]"
            >
              <ScrollArea className="h-full">
                <div className="px-6 py-5">
                  {activeSection === 'getting-started' && <GettingStartedSection />}
                  {activeSection === 'setup' && <SetupSection />}
                  {activeSection === 'features' && <FeaturesSection />}
                  {activeSection === 'tech-stack' && <TechStackSection />}
                  {activeSection === 'shortcuts' && <ShortcutsSection />}
                  {activeSection === 'faq' && <FAQSection />}
                </div>
              </ScrollArea>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─── Code Block with Copy ─── */
const CodeBlock: React.FC<{ code: string; lang?: string }> = ({ code, lang = 'bash' }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="relative group rounded-lg bg-muted/60 border border-border overflow-hidden my-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-muted/80 border-b border-border">
        <span className="text-[10px] text-muted-foreground font-mono uppercase">{lang}</span>
        <button
          onClick={handleCopy}
          className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="px-3 py-2.5 text-xs font-mono text-foreground overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );
};

/* ─── Section Card ─── */
const SectionCard: React.FC<{
  icon: React.ElementType;
  title: string;
  description: string;
  iconColor?: string;
  children?: React.ReactNode;
}> = ({ icon: Icon, title, description, iconColor = 'text-primary', children }) => (
  <div className="rounded-xl border border-border bg-background p-4 space-y-3">
    <div className="flex items-start gap-3">
      <div className={cn('size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0', iconColor)}>
        <Icon className="size-4" />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
      </div>
    </div>
    {children}
  </div>
);

/* ═══════ Getting Started ═══════ */
const GettingStartedSection: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-5 max-w-2xl">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Rocket className="size-5 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">{t('docs.gettingStarted')}</h3>
            <p className="text-sm text-muted-foreground">{t('docs.gettingStarted.desc')}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm text-foreground leading-relaxed">
          {t('lang') === 'ar'
            ? 'رابت هو تطبيق محادثات فوري كامل المميزات مبني بأحدث تقنيات الويب. يوفر لك تجربة تواصل سلسة مع أصدقائك وفريقك مع دعم كامل للعربية والإنجليزية.'
            : 'Rabit is a full-featured real-time chat application built with modern web technologies. It provides a seamless communication experience with your friends and team, with full Arabic and English support.'
          }
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SectionCard
          icon={MessageSquare}
          title={t('docs.feature.messaging.title')}
          description={t('docs.feature.messaging.desc').slice(0, 80) + '…'}
          iconColor="text-blue-500"
        />
        <SectionCard
          icon={Users}
          title={t('docs.feature.servers.title')}
          description={t('docs.feature.servers.desc').slice(0, 80) + '…'}
          iconColor="text-violet-500"
        />
        <SectionCard
          icon={Phone}
          title={t('docs.feature.voice.title')}
          description={t('docs.feature.voice.desc').slice(0, 80) + '…'}
          iconColor="text-green-500"
        />
        <SectionCard
          icon={Globe}
          title={t('docs.feature.i18n.title')}
          description={t('docs.feature.i18n.desc').slice(0, 80) + '…'}
          iconColor="text-orange-500"
        />
      </div>
    </div>
  );
};

/* ═══════ Setup ═══════ */
const SetupSection: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-5 max-w-2xl">
      <h3 className="text-lg font-bold text-foreground">{t('docs.setup')}</h3>

      <div className="space-y-4">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] px-1.5 h-5">1</Badge>
            {t('docs.setup.step1')}
          </h4>
          <p className="text-xs text-muted-foreground">{t('docs.setup.step1.desc')}</p>
          <CodeBlock code="git clone https://github.com/your-repo/rabit.git\ncd rabit" />
        </div>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] px-1.5 h-5">2</Badge>
            {t('docs.setup.step2')}
          </h4>
          <p className="text-xs text-muted-foreground">{t('docs.setup.step2.desc')}</p>
          <CodeBlock code="# Install client dependencies\nnpm install\n\n# Install server dependencies\ncd server\nnpm install" />
        </div>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] px-1.5 h-5">3</Badge>
            {t('docs.setup.step3')}
          </h4>
          <p className="text-xs text-muted-foreground">{t('docs.setup.step3.desc')}</p>
          <CodeBlock code={'# .env (root directory)\nVITE_DEBUG_MODE=true\n\n# server/.env\nDATABASE_URL=your_database_url\nJWT_SECRET=your_jwt_secret\nSTREAM_API_KEY=your_stream_key\nSTREAM_API_SECRET=your_stream_secret'} />
        </div>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] px-1.5 h-5">4</Badge>
            {t('docs.setup.step4')}
          </h4>
          <p className="text-xs text-muted-foreground">{t('docs.setup.step4.desc')}</p>
          <CodeBlock code="cd server\nnpm run start:dev" />
        </div>

        <Separator />

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] px-1.5 h-5">5</Badge>
            {t('docs.setup.step5')}
          </h4>
          <p className="text-xs text-muted-foreground">{t('docs.setup.step5.desc')}</p>
          <CodeBlock code="# From root directory\nnpm run dev" />
        </div>
      </div>
    </div>
  );
};

/* ═══════ Features ═══════ */
const featureEntries: { key: string; icon: React.ElementType; color: string }[] = [
  { key: 'messaging', icon: MessageSquare, color: 'text-blue-500' },
  { key: 'servers', icon: Users, color: 'text-violet-500' },
  { key: 'channels', icon: Hash, color: 'text-teal-500' },
  { key: 'threads', icon: Reply, color: 'text-orange-500' },
  { key: 'dms', icon: Mail, color: 'text-pink-500' },
  { key: 'friends', icon: UserPlus, color: 'text-emerald-500' },
  { key: 'roles', icon: Shield, color: 'text-red-500' },
  { key: 'voice', icon: Phone, color: 'text-green-500' },
  { key: 'themes', icon: Palette, color: 'text-purple-500' },
  { key: 'notifications', icon: Bell, color: 'text-amber-500' },
  { key: 'search', icon: SearchIcon, color: 'text-cyan-500' },
  { key: 'markdown', icon: FileText, color: 'text-indigo-500' },
  { key: 'emoji', icon: Smile, color: 'text-yellow-500' },
  { key: 'files', icon: Paperclip, color: 'text-gray-500' },
  { key: 'i18n', icon: Globe, color: 'text-rose-500' },
];

const FeaturesSection: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t('docs.features')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('docs.features.desc')}</p>
      </div>
      <div className="space-y-3">
        {featureEntries.map(({ key, icon, color }) => (
          <SectionCard
            key={key}
            icon={icon}
            title={t(`docs.feature.${key}.title`)}
            description={t(`docs.feature.${key}.desc`)}
            iconColor={color}
          />
        ))}
      </div>
    </div>
  );
};

/* ═══════ Tech Stack ═══════ */
const TechStackSection: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t('docs.techStack')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('docs.techStack.desc')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="rounded-xl border border-border bg-background p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Monitor className="size-4 text-blue-500" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">{t('docs.techStack.frontend')}</h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {['React 19', 'TypeScript', 'Vite', 'Tailwind CSS 4', 'Framer Motion', 'Radix UI', 'Socket.IO Client', 'Lucide Icons'].map((tech) => (
              <Badge key={tech} variant="secondary" className="text-xs px-2.5 py-1">
                {tech}
              </Badge>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-green-500/10 flex items-center justify-center">
              <Server className="size-4 text-green-500" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">{t('docs.techStack.backend')}</h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {['NestJS', 'TypeScript', 'Socket.IO', 'Stream Video SDK', 'JWT Auth', 'REST API'].map((tech) => (
              <Badge key={tech} variant="secondary" className="text-xs px-2.5 py-1">
                {tech}
              </Badge>
            ))}
          </div>
        </div>

        {/* Architecture diagram */}
        <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            Architecture
          </h4>
          <div className="flex items-center justify-center gap-3 py-4 text-xs">
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 text-center min-w-[100px]">
              <Monitor className="size-4 text-blue-500 mx-auto mb-1" />
              <span className="text-blue-500 font-medium">React Client</span>
              <p className="text-[10px] text-muted-foreground mt-0.5">Port 3000</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ChevronRight className="size-4 text-muted-foreground" />
              <span className="text-[9px] text-muted-foreground">HTTP / WS</span>
            </div>
            <div className="rounded-lg border border-green-500/30 bg-green-500/5 p-3 text-center min-w-[100px]">
              <Server className="size-4 text-green-500 mx-auto mb-1" />
              <span className="text-green-500 font-medium">NestJS API</span>
              <p className="text-[10px] text-muted-foreground mt-0.5">Port 3001</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ChevronRight className="size-4 text-muted-foreground" />
              <span className="text-[9px] text-muted-foreground">SDK</span>
            </div>
            <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-3 text-center min-w-[100px]">
              <Zap className="size-4 text-violet-500 mx-auto mb-1" />
              <span className="text-violet-500 font-medium">Stream</span>
              <p className="text-[10px] text-muted-foreground mt-0.5">Video / Audio</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ═══════ Shortcuts ═══════ */
const ShortcutsSection: React.FC = () => {
  const { t } = useI18n();
  const shortcuts = [
    { keys: ['Esc'], desc: t('docs.shortcut.escape') },
    { keys: ['Ctrl', 'K'], desc: t('docs.shortcut.search') },
  ];

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t('docs.shortcuts')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('docs.shortcuts.desc')}</p>
      </div>
      <div className="rounded-xl border border-border overflow-hidden">
        {shortcuts.map((s, i) => (
          <div
            key={i}
            className={cn(
              'flex items-center justify-between px-4 py-3',
              i > 0 && 'border-t border-border',
            )}
          >
            <span className="text-sm text-foreground">{s.desc}</span>
            <div className="flex items-center gap-1">
              {s.keys.map((k) => (
                <kbd
                  key={k}
                  className="h-6 min-w-[24px] px-1.5 flex items-center justify-center rounded-md bg-muted border border-border text-[11px] font-mono text-muted-foreground"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ═══════ FAQ ═══════ */
const FAQSection: React.FC = () => {
  const { t } = useI18n();
  const [openItem, setOpenItem] = useState<number | null>(null);

  const faqs = [
    { q: t('docs.faq.q1'), a: t('docs.faq.a1') },
    { q: t('docs.faq.q2'), a: t('docs.faq.a2') },
    { q: t('docs.faq.q3'), a: t('docs.faq.a3') },
    { q: t('docs.faq.q4'), a: t('docs.faq.a4') },
    { q: t('docs.faq.q5'), a: t('docs.faq.a5') },
  ];

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t('docs.faq')}</h3>
      </div>
      <div className="rounded-xl border border-border overflow-hidden">
        {faqs.map((faq, i) => (
          <div key={i} className={cn(i > 0 && 'border-t border-border')}>
            <button
              onClick={() => setOpenItem(openItem === i ? null : i)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
            >
              <span className="text-sm font-medium text-foreground">{faq.q}</span>
              {openItem === i ? (
                <ChevronDown className="size-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              )}
            </button>
            {openItem === i && (
              <div className="px-4 pb-3 animate-[settings-fade-in_0.15s_ease-out]">
                <p className="text-xs text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default DocsPage;

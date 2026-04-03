import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import type { Message, Reaction, User, Role } from '../types';
import { socketService } from '../services/socket';
import { api } from '../services/api';
import { cn } from '@/lib/utils';
import { getBannerStyle } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import FullProfilePanel from './FullProfilePanel';
import { BlockButton } from './BlockButton';

/* Allow list elements and other common markdown HTML through sanitization */
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    'ul', 'ol', 'li', 'p', 'br', 'em', 'strong', 'del', 'code', 'pre',
    'a', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'img',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'input',
  ],
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href || []), 'mention'],
  },
  attributes: {
    ...defaultSchema.attributes,
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title'],
    code: ['className'],
    input: ['type', 'checked', 'disabled'],
    '*': ['className'],
  },
};
import {
  Hash,
  Lock,
  Send,
  Paperclip,
  Smile,
  MoreHorizontal,
  MessageSquare,
  Pencil,
  Trash2,
  Copy,
  Bold,
  Italic,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Link2,
  AtSign,
  FileIcon,
  Download,
  X,
  Check,
  Users,
  Search,
  Phone,
  Video,
  Info,
  Reply,
  CornerUpRight,
  Inbox,
  Pin,
  UserPlus,
  Ban,
  ChevronDown,
  ChevronRight,
  Plus,
  Crown,
  Shield,
  UserMinus,
  Clock,
  ShieldOff,
  Volume2,
} from 'lucide-react';
import { Emoji, EmojiText } from '@/components/ui/Emoji';
import { preloadEmojis } from '@/lib/emoji';
import { useStream } from '../contexts/StreamContext';

/* ── Emoji quick-pick ── */
const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥', '👀', '✅', '🚀'];



const mentionMarkdown = (text: string) =>
  text.replace(/(^|\s)@([a-zA-Z0-9_.-]{2,32})/g, (_m, prefix, username) => {
    return `${prefix}[@${username}](mention://${username})`;
  });

/* ── Render string children with iOS emoji images ── */
const processChildrenWithEmoji = (children: React.ReactNode): React.ReactNode => {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string') {
      return <EmojiText text={child} emojiSize={18} />;
    }
    return child;
  });
};

/* ── Scroll to and highlight a message element ── */
const scrollToMessage = (messageId: string) => {
  const el = document.getElementById(`message-${messageId}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('bg-primary/10');
    setTimeout(() => el.classList.remove('bg-primary/10'), 2000);
  }
};

/* ── Extracted FriendRow (React.memo for stable re-renders) ── */
const FriendRow: React.FC<{
  friend: User;
  status?: string;
  onMessage: (userId: string) => void;
  onContextMenu: (x: number, y: number, user: User) => void;
  onRemoveFriend: (userId: string) => void;
}> = React.memo(({ friend, status, onMessage, onContextMenu, onRemoveFriend }) => {
  const statusColor = status === 'online' ? 'bg-green-500' : status === 'idle' ? 'bg-yellow-500' : 'bg-muted-foreground/30';
  return (
    <button
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors text-left group ${status === 'offline' ? 'opacity-60' : status === 'idle' ? 'opacity-80' : ''}`}
      onClick={() => onMessage(friend.id)}
      onContextMenu={(e) => { e.preventDefault(); onContextMenu(e.clientX, e.clientY, friend); }}
    >
      <div className="relative">
        <Avatar className="size-9">
          <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: friend.avatarColor, color: friend.textColor }}>
            {friend.avatarInitials}
          </AvatarFallback>
        </Avatar>
        <span className={`absolute bottom-0 right-0 size-2.5 rounded-full ${statusColor} ring-2 ring-background`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{friend.name}</p>
        <p className="text-xs text-muted-foreground truncate">
          {friend.statusMessage || (status === 'online' ? 'Online' : status === 'idle' ? 'Idle' : 'Offline')}
        </p>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          className="size-7 rounded-md hover:bg-muted flex items-center justify-center"
          onClick={(e) => { e.stopPropagation(); onMessage(friend.id); }}
          title="Message"
        >
          <MessageSquare className="size-3.5 text-muted-foreground" />
        </button>
        <button
          className="size-7 rounded-md hover:bg-muted flex items-center justify-center"
          onClick={(e) => { e.stopPropagation(); onRemoveFriend(friend.id); }}
          title="Remove Friend"
        >
          <UserMinus className="size-3.5 text-muted-foreground" />
        </button>
      </div>
    </button>
  );
});

const ChatArea: React.FC = () => {
  const {
    state,
    sendMessage,
    sendFileMessage,
    editMessage,
    deleteMessage,
    pinMessage,
    unpinMessage,
    openThread,
    addReaction,
    removeReaction,
    getOtherParticipant,
    toggleDetailsPanel,
    selectChannel,
    selectDm,
    markScopeRead,
    startNewChat,
    selectFriends,
    selectMentions,
    loadNotifications,
    loadServers,
    loadFriends,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    blockUser,
    unblockUser,
  } = useApp();

  const {
    startDmCall,
    callMode,
    dmConversationId,
    callType,
    inCall,
  } = useStream();

  const { activeView, messages, myChannels, conversations, user, typingUsers, messagesLoading } = state;

  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showPinnedBanner, setShowPinnedBanner] = useState(true);
  const [friendCtxMenu, setFriendCtxMenu] = useState<{ x: number; y: number; user: any } | null>(null);
  const [viewProfileUser, setViewProfileUser] = useState<User | null>(null);
  const [viewProfilePos, setViewProfilePos] = useState({ x: 0, y: 0 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isAtBottomRef = useRef(true);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  // 'i_blocked' = I blocked them | 'they_blocked' = they blocked me | 'none' = normal
  const [dmBlockStatus, setDmBlockStatus] = useState<'none' | 'i_blocked' | 'they_blocked'>('none');

  /* ── Call system messages (local-only) ── */
  interface CallSystemMsg { id: string; text: string; timestamp: string; convId: string }
  const [callSystemMsgs, setCallSystemMsgs] = useState<CallSystemMsg[]>([]);
  const prevCallModeRef = useRef(callMode);
  const callStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const prev = prevCallModeRef.current;
    prevCallModeRef.current = callMode;
    if (prev === 'idle' && callMode === 'dm' && dmConversationId) {
      callStartTimeRef.current = Date.now();
      setCallSystemMsgs(msgs => [...msgs, {
        id: `call-start-${Date.now()}`,
        text: `📞 ${callType === 'video' ? 'Video' : 'Voice'} call started`,
        timestamp: new Date().toISOString(),
        convId: dmConversationId,
      }]);
    }
    if (prev === 'dm' && callMode === 'idle' && callStartTimeRef.current) {
      const elapsed = Math.floor((Date.now() - callStartTimeRef.current) / 1000);
      const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const ss = String(elapsed % 60).padStart(2, '0');
      const convId = dmConversationId || '';
      if (convId) {
        setCallSystemMsgs(msgs => [...msgs, {
          id: `call-end-${Date.now()}`,
          text: `📞 Call ended — ${mm}:${ss}`,
          timestamp: new Date().toISOString(),
          convId,
        }]);
      }
      callStartTimeRef.current = null;
    }
  }, [callMode, dmConversationId, callType]);

  /* ── Formatting helpers ── */
  const applyFormat = (type: string) => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = draft.slice(start, end);
    let before = draft.slice(0, start);
    let after = draft.slice(end);
    let newDraft = draft;
    let cursorPos = start;

    switch (type) {
      case 'bold': {
        const wrapped = `**${selected || 'bold text'}**`;
        newDraft = before + wrapped + after;
        cursorPos = selected ? start + wrapped.length : start + 2;
        break;
      }
      case 'italic': {
        const wrapped = `_${selected || 'italic text'}_`;
        newDraft = before + wrapped + after;
        cursorPos = selected ? start + wrapped.length : start + 1;
        break;
      }
      case 'strikethrough': {
        const wrapped = `~~${selected || 'strikethrough'}~~`;
        newDraft = before + wrapped + after;
        cursorPos = selected ? start + wrapped.length : start + 2;
        break;
      }
      case 'code': {
        if (selected.includes('\n')) {
          const wrapped = `\`\`\`\n${selected}\n\`\`\``;
          newDraft = before + wrapped + after;
          cursorPos = start + wrapped.length;
        } else {
          const wrapped = `\`${selected || 'code'}\``;
          newDraft = before + wrapped + after;
          cursorPos = selected ? start + wrapped.length : start + 1;
        }
        break;
      }
      case 'bullet': {
        // Ensure a blank line before the list so markdown parses it correctly
        const needsBlank = before.length > 0 && !before.endsWith('\n\n');
        const prefix = needsBlank ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
        const lines = selected ? selected.split('\n').map((l) => `- ${l}`) : ['- '];
        const inserted = prefix + lines.join('\n') + '\n';
        newDraft = before + inserted + after;
        cursorPos = before.length + inserted.length - 1;
        break;
      }
      case 'numbered': {
        const needsBlank = before.length > 0 && !before.endsWith('\n\n');
        const prefix = needsBlank ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
        const lines = selected
          ? selected.split('\n').map((l, i) => `${i + 1}. ${l}`)
          : ['1. '];
        const inserted = prefix + lines.join('\n') + '\n';
        newDraft = before + inserted + after;
        cursorPos = before.length + inserted.length - 1;
        break;
      }
      case 'link': {
        if (selected) {
          const wrapped = `[${selected}](url)`;
          newDraft = before + wrapped + after;
          cursorPos = start + selected.length + 3; // position at "url"
        } else {
          const wrapped = '[link text](url)';
          newDraft = before + wrapped + after;
          cursorPos = start + 1; // position at "link text"
        }
        break;
      }
      case 'mention': {
        const prefix = before.length === 0 || before.endsWith(' ') || before.endsWith('\n') ? '' : ' ';
        const inserted = prefix + '@';
        newDraft = before + inserted + after;
        cursorPos = start + inserted.length;
        break;
      }
      default:
        return;
    }

    setDraft(newDraft);
    // Focus and set cursor position after React re-render
    requestAnimationFrame(() => {
      el.focus();
      if (type === 'bold' && !selected) {
        el.setSelectionRange(start + 2, start + 2 + 'bold text'.length);
      } else if (type === 'italic' && !selected) {
        el.setSelectionRange(start + 1, start + 1 + 'italic text'.length);
      } else if (type === 'strikethrough' && !selected) {
        el.setSelectionRange(start + 2, start + 2 + 'strikethrough'.length);
      } else if (type === 'code' && !selected && !draft.includes('\n')) {
        el.setSelectionRange(start + 1, start + 1 + 'code'.length);
      } else if (type === 'link' && !selected) {
        el.setSelectionRange(start + 1, start + 1 + 'link text'.length);
      } else {
        el.setSelectionRange(cursorPos, cursorPos);
      }
    });
  };

  /* ── Computed header info ── */
  const headerInfo = useMemo(() => {
    if (!activeView || activeView.type === 'unreads') return null;
    if (activeView.type === 'channel') {
      const ch = myChannels.find((c) => c.id === activeView.id);
      return ch
        ? {
            name: ch.name,
            icon: ch.kind === 'voice' ? 'volume' : ch.type === 'private' ? 'lock' : 'hash',
            description: ch.topic || ch.description,
            memberCount: ch.members?.length ?? 0,
            isVoice: ch.kind === 'voice',
          }
        : null;
    }
    if (activeView.type !== 'dm') return null;
    const conv = conversations.find((c) => c.id === activeView.id);
    if (!conv || !user) return null;
    const other = conv.participants.find((p) => p.id !== user.id) ?? conv.participants[0];
    return { name: other?.name ?? 'Unknown', icon: 'dm', user: other, memberCount: 0, description: undefined as string | undefined };
  }, [activeView, myChannels, conversations, user]);

  /* ── Typing key ── */
  const typingKey = (activeView && 'id' in activeView ? activeView.id : '') ?? '';
  const typingText = typingUsers[typingKey];

  /* ── Auto-scroll ── */
  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  /* ── Send ── */
  const handleSearch = useCallback(async (query: string) => {
    if (!query.trim()) { setSearchResults([]); return; }
    setSearchLoading(true);
    try {
      const channelId = (activeView && activeView.type === 'channel') ? activeView.id : undefined;
      const results = await api.searchMessages(query, channelId);
      setSearchResults(results);
    } catch { setSearchResults([]); }
    finally { setSearchLoading(false); }
  }, [activeView]);

  /* ── Debounced search ── */
  useEffect(() => {
    if (!searchTerm.trim()) { setSearchResults([]); return; }
    const timer = setTimeout(() => {
      handleSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, handleSearch]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendStable();
    }
    // Shift+Enter list continuation
    if (e.key === 'Enter' && e.shiftKey) {
      const ta = inputRef.current;
      if (ta) {
        const pos = ta.selectionStart ?? 0;
        const text = ta.value;
        // Find the start of the current line
        const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
        const line = text.substring(lineStart, pos);
        // Check for unordered list: - or *
        const unorderedMatch = line.match(/^(\s*)([-*])\s/);
        // Check for ordered list: 1. 2. etc
        const orderedMatch = line.match(/^(\s*)(\d+)\.\s/);
        if (unorderedMatch || orderedMatch) {
          e.preventDefault();
          let prefix = '';
          if (unorderedMatch) {
            prefix = `${unorderedMatch[1]}${unorderedMatch[2]} `;
          } else if (orderedMatch) {
            const nextNum = parseInt(orderedMatch[2], 10) + 1;
            prefix = `${orderedMatch[1]}${nextNum}. `;
          }
          // If the current line is empty (just the prefix), remove the prefix instead
          const lineContent = line.replace(/^\s*([-*]|\d+\.)\s*$/, '');
          if (lineContent.trim() === '' && line.trim() !== '') {
            // Remove the list prefix from current line and just add newline
            const newText = text.substring(0, lineStart) + '\n' + text.substring(pos);
            setDraft(newText);
            requestAnimationFrame(() => {
              ta.selectionStart = ta.selectionEnd = lineStart + 1;
            });
          } else {
            const newText = text.substring(0, pos) + '\n' + prefix + text.substring(pos);
            setDraft(newText);
            requestAnimationFrame(() => {
              ta.selectionStart = ta.selectionEnd = pos + 1 + prefix.length;
            });
          }
        }
      }
    }
    // Keyboard shortcuts for formatting
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
      e.preventDefault();
      applyFormat('bold');
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
      e.preventDefault();
      applyFormat('italic');
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'x') {
      e.preventDefault();
      applyFormat('strikethrough');
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
      e.preventDefault();
      applyFormat('code');
    }
  };

  /* ── Edit ── */
  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  const confirmEdit = async () => {
    if (!editingId || !editText.trim()) return;
    await editMessage(editingId, editText.trim());
    cancelEdit();
  };

  /* ── Grouping messages by date ── */
  const groupedMessages = useMemo(() => {
    const groups: { date: string; msgs: Message[] }[] = [];
    let lastDate = '';
    for (const msg of messages) {
      const d = new Date(msg.createdAt).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
      if (d !== lastDate) {
        groups.push({ date: d, msgs: [] });
        lastDate = d;
      }
      groups[groups.length - 1].msgs.push(msg);
    }
    return groups;
  }, [messages]);

  /* ── Pinned messages from current view ── */
  const pinnedMessages = useMemo(() =>
    messages.filter(m => m.isPinned).sort((a, b) =>
      new Date(b.pinnedAt || b.createdAt).getTime() - new Date(a.pinnedAt || a.createdAt).getTime()
    ),
    [messages],
  );

  /* Reset pinned banner when view changes */
  useEffect(() => { setShowPinnedBanner(true); }, [activeView]);

  /* ── Pre-compute server member data (avoids repeated .find() in message loop) ── */
  const selectedServerData = useMemo(() => {
    if (!state.selectedServerId) return null;
    const srv = state.servers.find(s => s.id === state.selectedServerId);
    if (!srv) return null;
    const memberMap = new Map<string, { id: string; roles: { id: string; name: string; color: string; position: number; isDefault?: boolean }[] }>();
    for (const m of (srv.members || [])) {
      memberMap.set(m.userId, {
        id: m.id,
        roles: m.roles?.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position ?? 0, isDefault: r.isDefault })) || [],
      });
    }
    return {
      server: srv,
      ownerId: srv.ownerId,
      roles: srv.roles,
      memberMap,
      isCurrentUserOwner: srv.ownerId === user?.id,
    };
  }, [state.selectedServerId, state.servers, user?.id]);

  /* ── Stabilized callbacks for MessageBubble ── */
  const handleStartEdit = useCallback((msg: Message) => {
    setEditingId(msg.id);
    setEditText(msg.text ?? '');
  }, []);

  const handleDeleteMessage = useCallback((msgId: string) => {
    deleteMessage(msgId);
  }, [deleteMessage]);

  const handlePinMessage = useCallback((msg: Message) => {
    msg.isPinned ? unpinMessage(msg.id) : pinMessage(msg.id);
  }, [pinMessage, unpinMessage]);

  const handleStartDmFromMessage = useCallback((userId: string) => {
    startNewChat(userId);
  }, [startNewChat]);

  const handleOpenThread = useCallback((msgId: string) => {
    openThread(msgId);
  }, [openThread]);

  const handleReplyToMessage = useCallback((msg: Message) => {
    setReplyTo(msg);
    inputRef.current?.focus();
  }, []);

  const handleAddReaction = useCallback((msgId: string, emoji: string) => {
    addReaction(msgId, emoji);
  }, [addReaction]);

  const handleRemoveReaction = useCallback((msgId: string, emoji: string) => {
    removeReaction(msgId, emoji);
  }, [removeReaction]);

  const handleRoleToggle = useCallback(() => {
    loadServers();
  }, [loadServers]);

  const handleSendFriendRequestCb = useCallback((userId: string) => {
    sendFriendRequest(userId);
  }, [sendFriendRequest]);

  /* ── Stabilized handlers ── */
  const handleScrollStable = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;

    // Suppress hover during fast scroll to prevent ghosting
    setIsScrolling(true);
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 150);
  }, []);

  const emitTypingStable = useCallback(() => {
    if (!activeView || !('id' in activeView)) return;
    const payload =
      activeView.type === 'channel'
        ? { channelId: activeView.id }
        : { conversationId: activeView.id };
    socketService.emit('typing', payload);
    clearTimeout(typingTimerRef.current!);
    typingTimerRef.current = setTimeout(() => {
      socketService.emit('stopTyping', payload);
    }, 2000);
  }, [activeView]);

  const handleSendStable = useCallback(async () => {
    if (!draft.trim()) return;
    await sendMessage(draft, replyTo?.id);
    setDraft('');
    setShowEmojiPicker(false);
    setReplyTo(null);
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    inputRef.current?.focus();
  }, [draft, replyTo, sendMessage]);

  /* Detect block status when viewing a DM */
  useEffect(() => {
    if (activeView?.type !== 'dm' || !user) {
      setDmBlockStatus('none');
      return;
    }
    const conv = conversations.find(c => c.id === (activeView as any).id);
    const other = conv?.participants.find((p: any) => p.id !== user.id);
    if (!other) { setDmBlockStatus('none'); return; }

    // If I have blocked them — check local state immediately (no API round-trip needed)
    if (state.blockedUsers.some((b: any) => b.addresseeId === other.id)) {
      setDmBlockStatus('i_blocked');
      return;
    }

    // Otherwise, ask the server if they blocked me (we can't know this from local state)
    let cancelled = false;
    api.getFriendStatus(other.id)
      .then(res => {
        if (!cancelled) {
          setDmBlockStatus(res.status === 'blocked_by_them' ? 'they_blocked' : 'none');
        }
      })
      .catch(() => {
        if (!cancelled) setDmBlockStatus('none');
      });
    return () => { cancelled = true; };
  }, [activeView, state.blockedUsers, conversations, user]);

  const handleFileChangeStable = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) sendFileMessage(file);
    e.target.value = '';
  }, [sendFileMessage]);

  /* ── Friends derived from real friends data ── */
  const [friendsTab, setFriendsTab] = useState<'all' | 'online' | 'pending' | 'blocked' | 'add'>('online');
  const [inboxTab, setInboxTab] = useState<'all' | 'unreads' | 'mentions'>('all');
  const [addFriendSearch, setAddFriendSearch] = useState('');
  const [addFriendResults, setAddFriendResults] = useState<User[]>([]);
  const [addFriendLoading, setAddFriendLoading] = useState(false);

  const friendsList = useMemo(() => {
    if (!user) return { online: [], idle: [], offline: [], all: [] };
    const online: User[] = [];
    const idle: User[] = [];
    const offline: User[] = [];
    for (const f of state.friends) {
      const other = f.requesterId === user.id ? f.addressee : f.requester;
      if (!other) continue;
      const userStatus = state.userStatuses[other.id] ?? other.status as string;
      const isOnline = state.onlineUsers.includes(other.id);
      if (userStatus === 'idle') {
        idle.push(other);
      } else if (isOnline || userStatus === 'online') {
        online.push(other);
      } else {
        offline.push(other);
      }
    }
    return { online, idle, offline, all: [...online, ...idle, ...offline] };
  }, [state.friends, user, state.onlineUsers, state.userStatuses]);

  /* ── Empty state ── */
  if (!activeView) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="text-center space-y-3 max-w-sm">
          <div className="size-16 bg-muted rounded-2xl flex items-center justify-center mx-auto">
            <MessageSquare className="size-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold">Welcome!</h3>
          <p className="text-sm text-muted-foreground">
            Select a channel or conversation from the sidebar to start chatting.
          </p>
        </div>
      </div>
    );
  }

  /* ── Combined Inbox view (Unreads + Mentions + Reactions) ── */
  if (activeView.type === 'unreads' || activeView.type === 'mentions') {
    const unreadEntries = Object.entries(state.unreadMap).filter(([, count]) => count > 0);
    const unreadChannels = unreadEntries
      .filter(([key]) => key.startsWith('channel:'))
      .map(([key, count]) => {
        const id = key.replace('channel:', '');
        const ch = myChannels.find((c) => c.id === id);
        return ch ? { id, name: ch.name, count, type: 'channel' as const } : null;
      })
      .filter(Boolean) as { id: string; name: string; count: number; type: 'channel' }[];
    const unreadDms = unreadEntries
      .filter(([key]) => key.startsWith('conversation:'))
      .map(([key, count]) => {
        const id = key.replace('conversation:', '');
        const conv = conversations.find((c) => c.id === id);
        if (!conv) return null;
        const other = getOtherParticipant(conv);
        return { id, name: other?.name || other?.username || 'DM', count, type: 'dm' as const, user: other };
      })
      .filter(Boolean) as { id: string; name: string; count: number; type: 'dm'; user: User | null }[];
    const allUnreads = [...unreadChannels, ...unreadDms];

    const mentionNotifs = state.notifications.filter(n => n.type === 'mention');
    const reactionNotifs = state.notifications.filter(n => n.type !== 'mention');
    const unreadNotifCount = state.notifications.filter(n => !n.read).length;
    const totalUnreadMsgCount = allUnreads.reduce((a, b) => a + b.count, 0);

    const inboxTabs: { key: typeof inboxTab; label: string; count?: number }[] = [
      { key: 'all', label: 'Everything', count: totalUnreadMsgCount + unreadNotifCount },
      { key: 'unreads', label: 'Unreads', count: totalUnreadMsgCount },
      { key: 'mentions', label: 'Mentions', count: mentionNotifs.filter(n => !n.read).length },
    ];

    const handleMarkAllRead = async () => {
      try {
        await api.markAllRead();
        for (const item of allUnreads) {
          const scopeType = item.type === 'dm' ? 'conversation' as const : 'channel' as const;
          await markScopeRead(scopeType, item.id);
        }
        await loadNotifications();
      } catch { /* ignore */ }
    };

    const showUnreads = inboxTab === 'all' || inboxTab === 'unreads';
    const showMentions = inboxTab === 'all' || inboxTab === 'mentions';
    const hasAny = (showUnreads && allUnreads.length > 0) || (showMentions && (mentionNotifs.length > 0 || reactionNotifs.length > 0));

    return (
      <div className="flex-1 flex flex-col bg-background min-w-0">
        {/* Header */}
        <div className="h-[49px] px-4 flex items-center gap-3 border-b border-border shrink-0">
          <Inbox className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-bold">Inbox</h2>
          {(totalUnreadMsgCount + unreadNotifCount) > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto h-7 text-xs text-muted-foreground hover:text-foreground"
              onClick={handleMarkAllRead}
            >
              <Check className="size-3 mr-1" />
              Mark all as read
            </Button>
          )}
        </div>

        {/* Filter tabs */}
        <div className="px-4 pt-3 pb-1 flex items-center gap-1 border-b border-border">
          {inboxTabs.map(tab => (
            <button
              key={tab.key}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
                inboxTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setInboxTab(tab.key)}
            >
              {tab.label}
              {(tab.count ?? 0) > 0 && (
                <span className={cn(
                  'ml-1.5 text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[16px] inline-block text-center',
                  inboxTab === tab.key
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-destructive text-destructive-foreground'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <ScrollArea className="flex-1">
          {!hasAny ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="size-16 bg-muted rounded-2xl flex items-center justify-center mb-4">
                <Inbox className="size-8 text-muted-foreground" />
              </div>
              <h3 className="text-base font-semibold mb-1">You're all caught up!</h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                {inboxTab === 'mentions' ? 'No mentions yet. When someone mentions you, it\'ll show up here.' :
                 inboxTab === 'unreads' ? 'No unread messages. Take a break or start a new conversation.' :
                 'Nothing new here. You\'re all caught up!'}
              </p>
            </div>
          ) : (
            <div className="py-2">
              {/* Unread channels */}
              {showUnreads && unreadChannels.length > 0 && (
                <div className="px-4 mb-3">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Channels</h3>
                  <div className="space-y-0.5">
                    {unreadChannels.map((item) => (
                      <button
                        key={item.id}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/50 transition-colors text-left group"
                        onClick={() => selectChannel(item.id)}
                      >
                        <Hash className="size-4 text-muted-foreground shrink-0" />
                        <span className="text-sm font-medium flex-1 truncate">{item.name}</span>
                        <span className="text-xs font-bold bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                          {item.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Unread DMs */}
              {showUnreads && unreadDms.length > 0 && (
                <div className="px-4 mb-3">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Direct Messages</h3>
                  <div className="space-y-0.5">
                    {unreadDms.map((item) => (
                      <button
                        key={item.id}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/50 transition-colors text-left group"
                        onClick={() => selectDm(item.id)}
                      >
                        <Avatar className="size-6 shrink-0">
                          <AvatarFallback
                            className="text-[9px] font-bold"
                            style={{
                              backgroundColor: item.user?.avatarColor || '#666',
                              color: item.user?.textColor || '#fff',
                            }}
                          >
                            {item.user?.avatarInitials || '?'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium flex-1 truncate">{item.name}</span>
                        <span className="text-xs font-bold bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                          {item.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mentions */}
              {showMentions && mentionNotifs.length > 0 && (
                <div className="px-4 mb-3">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Mentions</h3>
                  <div className="space-y-1">
                    {mentionNotifs.map((notif) => (
                      <div
                        key={notif.id}
                        className={cn(
                          'flex items-start gap-3 px-3 py-2.5 rounded-lg transition-colors cursor-pointer hover:bg-accent/50',
                          notif.read ? 'opacity-60' : 'bg-accent/20',
                        )}
                        onClick={async () => {
                          if (!notif.read) {
                            try {
                              if (notif.channelId) await markScopeRead('channel', notif.channelId);
                              else if (notif.conversationId) await markScopeRead('conversation', notif.conversationId);
                            } catch {}
                            loadNotifications();
                          }
                          if (notif.channelId) selectChannel(notif.channelId);
                          else if (notif.conversationId) selectDm(notif.conversationId);
                        }}
                      >
                        <div className="size-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: notif.read ? 'transparent' : 'hsl(var(--primary))' }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">
                            <AtSign className="size-3 inline mr-0.5 -mt-0.5" />
                            You were mentioned
                          </p>
                          {notif.preview && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.preview}</p>
                          )}
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {new Date(notif.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Other activity / reactions */}
              {showMentions && reactionNotifs.length > 0 && (
                <div className="px-4 mb-3">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Activity</h3>
                  <div className="space-y-1">
                    {reactionNotifs.map((notif) => (
                      <div
                        key={notif.id}
                        className={cn(
                          'flex items-start gap-3 px-3 py-2.5 rounded-lg transition-colors cursor-pointer hover:bg-accent/50',
                          notif.read ? 'opacity-60' : 'bg-accent/20',
                        )}
                        onClick={async () => {
                          if (!notif.read) {
                            try {
                              if (notif.channelId) await markScopeRead('channel', notif.channelId);
                              else if (notif.conversationId) await markScopeRead('conversation', notif.conversationId);
                            } catch {}
                            loadNotifications();
                          }
                          if (notif.channelId) selectChannel(notif.channelId);
                          else if (notif.conversationId) selectDm(notif.conversationId);
                        }}
                      >
                        <div className="size-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: notif.read ? 'transparent' : 'hsl(var(--primary))' }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">New activity</p>
                          {notif.preview && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.preview}</p>
                          )}
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {new Date(notif.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>
    );
  }

  /* ── Friends view ── */
  if (activeView.type === 'friends') {
    const { online, idle, offline, all } = friendsList;

    const handleAddFriendSearch = async () => {
      if (!addFriendSearch.trim()) return;
      setAddFriendLoading(true);
      try {
        const results = await api.searchUsers(addFriendSearch.trim());
        setAddFriendResults(results.filter((u: User) => u.id !== user?.id));
      } catch { setAddFriendResults([]); }
      setAddFriendLoading(false);
    };

    const getFriendRelation = (targetId: string) => {
      if (state.friends.some(f => (f.requesterId === targetId || f.addresseeId === targetId) && (f.requesterId === user?.id || f.addresseeId === user?.id)))
        return 'friends';
      const inc = state.incomingRequests.find(r => r.requesterId === targetId);
      if (inc) return 'pending_incoming';
      if (state.outgoingRequests.some(r => r.addresseeId === targetId))
        return 'pending_outgoing';
      if (state.blockedUsers.some(b => b.addresseeId === targetId))
        return 'blocked_by_me';
      return 'none';
    };

    const FriendRowItem = ({ friend, status }: { friend: User; status?: string }) => (
      <FriendRow
        friend={friend}
        status={status}
        onMessage={startNewChat}
        onContextMenu={(x, y, u) => setFriendCtxMenu({ x, y, user: u })}
        onRemoveFriend={removeFriend}
      />
    );

    return (
      <div className="flex-1 flex flex-col bg-background min-w-0">
        {/* Header with tabs */}
        <div className="h-[49px] px-4 flex items-center gap-3 border-b border-border shrink-0">
          <Users className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-bold">Friends</h2>
          <div className="h-4 w-px bg-border mx-1" />
          {(['online', 'all', 'pending', 'blocked', 'add'] as const).map((tab) => (
            <button
              key={tab}
              className={`text-xs px-2.5 py-1 rounded-md transition-colors ${
                friendsTab === tab
                  ? tab === 'add' ? 'bg-green-500/20 text-green-500 font-semibold' : 'bg-accent text-foreground font-semibold'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
              }`}
              onClick={() => setFriendsTab(tab)}
            >
              {tab === 'online' ? 'Online' : tab === 'all' ? 'All' : tab === 'pending' ? `Pending${state.incomingRequests.length > 0 ? ` (${state.incomingRequests.length})` : ''}` : tab === 'blocked' ? 'Blocked' : 'Add Friend'}
            </button>
          ))}
        </div>

        <ScrollArea className="flex-1">
          {/* Online tab */}
          {friendsTab === 'online' && (
            <div className="py-2">
              {online.length === 0 && idle.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Users className="size-12 text-muted-foreground/30 mb-3" />
                  <h3 className="text-sm font-semibold mb-1">No friends online</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">When your friends come online, they'll appear here.</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-1.5"><span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Online — {online.length + idle.length}</span></div>
                  {online.map(f => <div key={f.id} className="px-2"><FriendRowItem friend={f} status="online" /></div>)}
                  {idle.map(f => <div key={f.id} className="px-2"><FriendRowItem friend={f} status="idle" /></div>)}
                </>
              )}
            </div>
          )}

          {/* All tab */}
          {friendsTab === 'all' && (
            <div className="py-2">
              {all.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Users className="size-12 text-muted-foreground/30 mb-3" />
                  <h3 className="text-sm font-semibold mb-1">No friends yet</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">Click "Add Friend" to send a friend request!</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-1.5"><span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">All Friends — {all.length}</span></div>
                  {online.map(f => <div key={f.id} className="px-2"><FriendRowItem friend={f} status="online" /></div>)}
                  {idle.map(f => <div key={f.id} className="px-2"><FriendRowItem friend={f} status="idle" /></div>)}
                  {offline.map(f => <div key={f.id} className="px-2"><FriendRowItem friend={f} status="offline" /></div>)}
                </>
              )}
            </div>
          )}

          {/* Pending tab */}
          {friendsTab === 'pending' && (
            <div className="py-2">
              {state.incomingRequests.length === 0 && state.outgoingRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Clock className="size-12 text-muted-foreground/30 mb-3" />
                  <h3 className="text-sm font-semibold mb-1">No pending requests</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">Friend requests you send or receive will show up here.</p>
                </div>
              ) : (
                <>
                  {state.incomingRequests.length > 0 && (
                    <>
                      <div className="px-4 py-1.5"><span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Incoming — {state.incomingRequests.length}</span></div>
                      {state.incomingRequests.map(req => {
                        const other = req.requester;
                        return (
                          <div key={req.id} className="px-2">
                            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors">
                              <Avatar className="size-9">
                                <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: other?.avatarColor, color: other?.textColor }}>
                                  {other?.avatarInitials}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{other?.name}</p>
                                <p className="text-xs text-muted-foreground">Incoming Friend Request</p>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  className="size-8 rounded-full bg-green-500/10 hover:bg-green-500/20 flex items-center justify-center transition-colors"
                                  onClick={() => acceptFriendRequest(req.id)}
                                  title="Accept"
                                >
                                  <Check className="size-4 text-green-500" />
                                </button>
                                <button
                                  className="size-8 rounded-full bg-destructive/10 hover:bg-destructive/20 flex items-center justify-center transition-colors"
                                  onClick={() => rejectFriendRequest(req.id)}
                                  title="Reject"
                                >
                                  <X className="size-4 text-destructive" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                  {state.outgoingRequests.length > 0 && (
                    <>
                      <div className="px-4 py-1.5 mt-2"><span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Outgoing — {state.outgoingRequests.length}</span></div>
                      {state.outgoingRequests.map(req => {
                        const other = req.addressee;
                        return (
                          <div key={req.id} className="px-2">
                            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors">
                              <Avatar className="size-9">
                                <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: other?.avatarColor, color: other?.textColor }}>
                                  {other?.avatarInitials}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{other?.name}</p>
                                <p className="text-xs text-muted-foreground">Outgoing Friend Request</p>
                              </div>
                              <button
                                className="size-8 rounded-full bg-destructive/10 hover:bg-destructive/20 flex items-center justify-center transition-colors"
                                onClick={() => rejectFriendRequest(req.id)}
                                title="Cancel"
                              >
                                <X className="size-4 text-destructive" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Blocked tab */}
          {friendsTab === 'blocked' && (
            <div className="py-2">
              {state.blockedUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Ban className="size-12 text-muted-foreground/30 mb-3" />
                  <h3 className="text-sm font-semibold mb-1">No blocked users</h3>
                  <p className="text-xs text-muted-foreground max-w-xs">Users you block won't be able to message you or send friend requests.</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-1.5"><span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Blocked — {state.blockedUsers.length}</span></div>
                  {state.blockedUsers.map(b => {
                    const other = b.addressee;
                    return (
                      <div key={b.id} className="px-2">
                        <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors">
                          <Avatar className="size-9">
                            <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: other?.avatarColor, color: other?.textColor }}>
                              {other?.avatarInitials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{other?.name}</p>
                            <p className="text-xs text-muted-foreground">{other?.username?.startsWith('@') ? other.username : `@${other?.username}`}</p>
                          </div>
                          <BlockButton
                            userId={other?.id!}
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            showText={true}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Add Friend tab */}
          {friendsTab === 'add' && (
            <div className="p-4">
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-1">Add Friend</h3>
                <p className="text-xs text-muted-foreground mb-3">Search by username or name to send a friend request.</p>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      className="pl-9 h-9"
                      placeholder="Enter a username or name..."
                      value={addFriendSearch}
                      onChange={(e) => setAddFriendSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddFriendSearch()}
                    />
                  </div>
                  <Button
                    size="sm"
                    className="h-9"
                    onClick={handleAddFriendSearch}
                    disabled={!addFriendSearch.trim() || addFriendLoading}
                  >
                    {addFriendLoading ? '...' : 'Search'}
                  </Button>
                </div>
              </div>

              {addFriendResults.length > 0 && (
                <div className="space-y-1">
                  {addFriendResults.map(u => {
                    const rel = getFriendRelation(u.id);
                    return (
                      <div key={u.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs font-bold" style={{ backgroundColor: u.avatarColor, color: u.textColor }}>
                            {u.avatarInitials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{u.name}</p>
                          <p className="text-xs text-muted-foreground">{u.username?.startsWith('@') ? u.username : `@${u.username}`}</p>
                        </div>
                        {rel === 'none' && (
                          <Button
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={async () => { await sendFriendRequest(u.id); await loadFriends(); }}
                          >
                            <UserPlus className="size-3" /> Send Request
                          </Button>
                        )}
                        {rel === 'friends' && (
                          <span className="text-xs text-green-500 font-medium flex items-center gap-1"><Check className="size-3" /> Friends</span>
                        )}
                        {rel === 'pending_outgoing' && (
                          <span className="text-xs text-muted-foreground font-medium flex items-center gap-1"><Clock className="size-3" /> Request Sent</span>
                        )}
                        {rel === 'pending_incoming' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => {
                              const req = state.incomingRequests.find(r => r.requesterId === u.id);
                              if (req) acceptFriendRequest(req.id);
                            }}
                          >
                            <Check className="size-3" /> Accept Request
                          </Button>
                        )}
                        {rel === 'blocked_by_me' && (
                          <span className="text-xs text-destructive font-medium">Blocked</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {/* Friend right-click context menu */}
        {friendCtxMenu && (
          <>
            <div className="fixed inset-0 z-[70]" onClick={() => setFriendCtxMenu(null)} onContextMenu={(e) => { e.preventDefault(); setFriendCtxMenu(null); }} />
            <div
              className="fixed z-[71] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
              style={{
                left: Math.min(friendCtxMenu.x, typeof window !== 'undefined' ? window.innerWidth - 208 : 400),
                top: (() => {
                  const menuH = friendCtxMenu.user.id !== user?.id ? 200 : 80;
                  const y = friendCtxMenu.y;
                  return typeof window !== 'undefined' && y + menuH > window.innerHeight
                    ? Math.max(y - menuH, 8) : y;
                })(),
              }}
            >
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                onClick={() => {
                  setViewProfilePos({ x: friendCtxMenu.x, y: friendCtxMenu.y });
                  setViewProfileUser(friendCtxMenu.user);
                  setFriendCtxMenu(null);
                }}
              >
                <Info className="size-3.5" /> View Profile
              </button>
              {friendCtxMenu.user.id !== user?.id && (
                <>
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { startNewChat(friendCtxMenu.user.id); setFriendCtxMenu(null); }}
                  >
                    <MessageSquare className="size-3.5" /> Message
                  </button>
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { const uname = friendCtxMenu.user.username || friendCtxMenu.user.name; navigator.clipboard.writeText(uname?.startsWith('@') ? uname : `@${uname}`); setFriendCtxMenu(null); }}
                  >
                    <Copy className="size-3.5" /> Copy Username
                  </button>
                  <div className="border-t border-border my-1" />
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                    onClick={() => { removeFriend(friendCtxMenu.user.id); setFriendCtxMenu(null); }}
                  >
                    <UserMinus className="size-3.5" /> Remove Friend
                  </button>
                  <BlockButton
                    userId={friendCtxMenu.user.id}
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-xs"
                    showText={true}
                    onSuccess={() => setFriendCtxMenu(null)}
                  />
                </>
              )}
            </div>
          </>
        )}

        {/* View profile panel (friends) */}
        {viewProfileUser && (
          <FullProfilePanel
            user={viewProfileUser}
            onClose={() => setViewProfileUser(null)}
            onSendMessage={() => {
              startNewChat(viewProfileUser.id);
              setViewProfileUser(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-background min-w-0">
      {/* ── Header ── */}
      <div className="h-[49px] px-4 flex items-center gap-3 border-b border-border shrink-0">
        {headerInfo && (
          <>
            {headerInfo.icon === 'hash' && <Hash className="size-4 text-muted-foreground shrink-0" />}
            {headerInfo.icon === 'lock' && <Lock className="size-4 text-muted-foreground shrink-0" />}
            {headerInfo.icon === 'volume' && <Volume2 className="size-4 text-muted-foreground shrink-0" />}
            {headerInfo.icon === 'dm' && headerInfo.user && (
              <Avatar className="size-6 shrink-0">
                <AvatarFallback
                  className="text-[9px] font-bold"
                  style={{ backgroundColor: headerInfo.user.avatarColor, color: headerInfo.user.textColor }}
                >
                  {headerInfo.user.avatarInitials}
                </AvatarFallback>
              </Avatar>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold truncate">{headerInfo.name}</h2>
                {headerInfo.memberCount > 0 && (
                  <div className="flex items-center gap-1 text-muted-foreground shrink-0">
                    <Users className="size-3" />
                    <span className="text-[11px]">{headerInfo.memberCount}</span>
                  </div>
                )}
                {headerInfo.description && (
                  <>
                    <div className="w-px h-3.5 bg-border shrink-0" />
                    <p className="text-[11px] text-muted-foreground truncate">{headerInfo.description}</p>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              {/* Invite to Server (DM only) */}
              {activeView?.type === 'dm' && state.servers.length > 0 && (
                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground">
                          <UserPlus className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">Invite to Server</TooltipContent>
                  </Tooltip>
                  <DropdownMenuContent align="end" className="w-56 rounded-xl">
                    <p className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Invite to Server</p>
                    <DropdownMenuSeparator />
                    {state.servers.map((srv) => (
                      <DropdownMenuItem
                        key={srv.id}
                        className="gap-2 cursor-pointer text-xs"
                        onClick={async () => {
                          try {
                            const invite = await api.createServerInvite(srv.id, { expiresInMinutes: 1440 });
                            const inviteLink = `${window.location.origin}/invite/${invite.code}`;
                            await sendMessage(`Hey! Join my server **${srv.name}** using this invite: ${inviteLink}\n\nInvite code: \`${invite.code}\``);
                          } catch {
                            /* silent */
                          }
                        }}
                      >
                        <div
                          className="size-6 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0"
                          style={{
                            backgroundColor: (srv as any).avatarColor || '#5865F2',
                            color: (srv as any).textColor || '#fff',
                          }}
                        >
                          {srv.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <span className="truncate">{srv.name}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn('size-7', searchOpen ? 'text-foreground bg-muted' : 'text-muted-foreground hover:text-foreground')}
                    onClick={() => { setSearchOpen(!searchOpen); if (searchOpen) { setSearchTerm(''); setSearchResults([]); } }}
                  >
                    <Search className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">Search</TooltipContent>
              </Tooltip>
              {activeView?.type === 'dm' && (
                <>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-foreground"
                        disabled={inCall}
                        onClick={() => {
                          if (activeView.id && headerInfo?.user) {
                            startDmCall(`dm-${activeView.id}-${Date.now()}`, headerInfo.user.id, 'audio', activeView.id);
                          }
                        }}
                      >
                        <Phone className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">Voice Call</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-foreground"
                        disabled={inCall}
                        onClick={() => {
                          if (activeView.id && headerInfo?.user) {
                            startDmCall(`dm-${activeView.id}-${Date.now()}`, headerInfo.user.id, 'video', activeView.id);
                          }
                        }}
                      >
                        <Video className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">Video Call</TooltipContent>
                  </Tooltip>
                </>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn('size-7', state.detailsPanelOpen ? 'text-foreground bg-muted' : 'text-muted-foreground hover:text-foreground')}
                    onClick={() => toggleDetailsPanel()}
                  >
                    <Info className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">Details</TooltipContent>
              </Tooltip>
            </div>
          </>
        )}
      </div>

      {/* ── Search Panel ── */}
      {searchOpen && (
        <div className="border-b border-border px-4 py-2 space-y-2 bg-muted/30">
          <div className="flex items-center gap-2">
            <Search className="size-4 text-muted-foreground shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(searchTerm); if (e.key === 'Escape') { setSearchOpen(false); setSearchTerm(''); setSearchResults([]); } }}
              placeholder="Search messages…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
              autoFocus
            />
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => handleSearch(searchTerm)} disabled={searchLoading}>
              {searchLoading ? 'Searching…' : 'Search'}
            </Button>
            <Button variant="ghost" size="icon" className="size-6" onClick={() => { setSearchOpen(false); setSearchTerm(''); setSearchResults([]); }}>
              <X className="size-3.5" />
            </Button>
          </div>
          {searchResults.length > 0 && (
            <div className="max-h-[300px] overflow-y-auto space-y-1">
              <p className="text-[10px] text-muted-foreground font-medium">{searchResults.length} result{searchResults.length !== 1 ? 's' : ''}</p>
              {searchResults.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => {
                    // Jump to the message if it's in the current message list
                    const msgEl = document.getElementById(`message-${msg.id}`);
                    if (msgEl) {
                      msgEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      // Highlight briefly
                      msgEl.classList.add('bg-primary/10');
                      setTimeout(() => msgEl.classList.remove('bg-primary/10'), 2000);
                    } else {
                      // Switch context if needed
                      if (msg.channelId && activeView?.type !== 'channel') {
                        selectChannel(msg.channelId);
                      } else if (msg.conversationId && activeView?.type !== 'dm') {
                        selectDm(msg.conversationId);
                      }
                    }
                  }}
                >
                  <Avatar className="size-6 shrink-0 mt-0.5">
                    <AvatarFallback className="text-[8px] font-bold" style={{ backgroundColor: msg.sender?.avatarColor, color: msg.sender?.textColor }}>
                      {msg.sender?.avatarInitials ?? '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold">{msg.sender?.name ?? 'Unknown'}</span>
                      <span className="text-[9px] text-muted-foreground">{new Date(msg.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{msg.text}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {searchResults.length === 0 && searchTerm && !searchLoading && (
            <p className="text-xs text-muted-foreground text-center py-2">No results found</p>
          )}
        </div>
      )}

      {/* ── Pinned Messages Banner ── */}
      {pinnedMessages.length > 0 && showPinnedBanner && (
        <div className="px-4 py-2 border-b border-border bg-muted/20 flex items-center gap-2 shrink-0 group/pin">
          <Pin className="size-3.5 text-primary shrink-0 rotate-45" />
          <button
            className="flex-1 min-w-0 text-left hover:underline"
            onClick={() => scrollToMessage(pinnedMessages[0].id)}
          >
            <span className="text-xs font-semibold text-primary">
              {pinnedMessages.length} pinned message{pinnedMessages.length !== 1 ? 's' : ''}
            </span>
            <span className="text-xs text-muted-foreground ml-2 truncate inline-block max-w-[300px] align-bottom">
              {pinnedMessages[0]?.text || 'Pinned message'}
            </span>
          </button>
          <Button variant="ghost" size="icon" className="size-5 shrink-0 opacity-0 group-hover/pin:opacity-100 transition-opacity" onClick={() => setShowPinnedBanner(false)}>
            <X className="size-3" />
          </Button>
        </div>
      )}

      {/* ── Messages ── */}
      {<div
        ref={scrollRef}
        className={cn("flex-1 overflow-y-auto px-4 py-2", isScrolling && "pointer-events-none")}
        style={{ willChange: 'scroll-position' }}
        onScroll={handleScrollStable}
      >
        {/* Discord-style skeleton loading */}
        {messagesLoading && (
          <div className="space-y-4 py-4 animate-in fade-in duration-150">
            {[
              { compact: false, nameW: 77, lines: [72, 35] },
              { compact: true, nameW: 0, lines: [55] },
              { compact: false, nameW: 94, lines: [88] },
              { compact: true, nameW: 0, lines: [42, 28] },
              { compact: false, nameW: 60, lines: [65] },
              { compact: false, nameW: 83, lines: [48, 38] },
              { compact: true, nameW: 0, lines: [58] },
              { compact: false, nameW: 71, lines: [80] },
            ].map((row, i) => (
              <div key={i} className={cn("flex gap-3", row.compact ? "pl-[52px]" : "")}>
                {!row.compact && (
                  <div className="size-10 rounded-full bg-muted/60 animate-pulse shrink-0" />
                )}
                <div className="flex-1 space-y-2">
                  {!row.compact && (
                    <div className="flex items-center gap-2">
                      <div className="h-3.5 rounded-full bg-muted/60 animate-pulse" style={{ width: row.nameW }} />
                      <div className="h-2.5 w-10 rounded-full bg-muted/40 animate-pulse" />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {row.lines.map((w, j) => (
                      <div key={j} className="h-3 rounded-full bg-muted/50 animate-pulse" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {/* Beginning of DM conversation */}
        {!messagesLoading && activeView?.type === 'dm' && headerInfo?.user && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Avatar className="size-20 mb-4">
              <AvatarFallback
                className="text-2xl font-bold"
                style={{
                  backgroundColor: headerInfo.user.avatarColor,
                  color: headerInfo.user.textColor,
                }}
              >
                {headerInfo.user.avatarInitials}
              </AvatarFallback>
            </Avatar>
            <h3 className="text-lg font-bold text-foreground">{headerInfo.user.name}</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {headerInfo.user.username?.startsWith('@') ? headerInfo.user.username : `@${headerInfo.user.username}`}
            </p>
            <p className="text-sm text-muted-foreground mt-4 max-w-sm">
              This is the beginning of your direct messages with <span className="font-semibold text-foreground">{headerInfo.user.name}</span>.
            </p>
          </div>
        )}
        {groupedMessages.map((group) => (
          <div key={group.date}>
            {/* Date separator */}
            <div className="flex items-center gap-3 my-4">
              <Separator className="flex-1" />
              <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap px-2 py-0.5 rounded-full border border-border bg-background">
                {group.date}
              </span>
              <Separator className="flex-1" />
            </div>

            {group.msgs.map((msg, i) => {
              const prev = group.msgs[i - 1];
              const compact =
                prev &&
                !prev.deleted &&
                prev.senderId === msg.senderId &&
                new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 300_000;

              // Use pre-computed server data instead of IIFEs
              const memberData = selectedServerData && msg.senderId
                ? selectedServerData.memberMap.get(msg.senderId)
                : null;
              const serverMemberInfo = selectedServerData && msg.senderId
                ? {
                    isOwner: selectedServerData.ownerId === msg.senderId,
                    roles: memberData?.roles || [],
                  }
                : null;

              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  compact={!!compact}
                  isOwn={msg.senderId === user?.id}
                  currentUserId={user?.id ?? ''}
                  editing={editingId === msg.id}
                  editText={editText}
                  onEditTextChange={setEditText}
                  onStartEdit={() => handleStartEdit(msg)}
                  onCancelEdit={cancelEdit}
                  onConfirmEdit={confirmEdit}
                  onDelete={() => handleDeleteMessage(msg.id)}
                  onPin={() => handlePinMessage(msg)}
                  onStartDm={handleStartDmFromMessage}
                  onOpenThread={() => handleOpenThread(msg.id)}
                  onReply={() => handleReplyToMessage(msg)}
                  onAddReaction={(emoji) => handleAddReaction(msg.id, emoji)}
                  onRemoveReaction={(emoji) => handleRemoveReaction(msg.id, emoji)}
                  serverMemberInfo={serverMemberInfo}
                  serverRoles={selectedServerData?.roles}
                  serverId={state.selectedServerId}
                  isServerOwner={selectedServerData?.isCurrentUserOwner ?? false}
                  targetMemberId={memberData?.id ?? null}
                  targetMemberRoleIds={memberData?.roles?.map(r => r.id) || []}
                  onRoleToggle={handleRoleToggle}
                  onSendFriendRequest={handleSendFriendRequestCb}
                  isFromBlockedUser={msg.senderId !== user?.id && state.blockedUsers.some((b: any) => b.addresseeId === msg.senderId)}
                />
              );
            })}
          </div>
        ))}

        {/* Call system messages */}
        {activeView?.type === 'dm' && callSystemMsgs
          .filter(m => m.convId === activeView.id)
          .map(m => (
            <div key={m.id} className="flex items-center justify-center gap-2 py-2">
              <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-muted/40 border border-border">
                <span className="text-xs text-muted-foreground">{m.text}</span>
                <span className="text-[10px] text-muted-foreground/60">
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))
        }

        {/* Typing indicator */}
        {typingText && (
          <div className="flex items-center gap-2.5 px-2 py-1.5 animate-in fade-in slide-in-from-bottom-1 duration-200">
            <div className="flex items-center gap-[3px] bg-muted/60 rounded-full px-2.5 py-1.5">
              <span className="size-[5px] bg-muted-foreground/70 rounded-full animate-[typing-dot_1.4s_ease-in-out_infinite_0ms]" />
              <span className="size-[5px] bg-muted-foreground/70 rounded-full animate-[typing-dot_1.4s_ease-in-out_infinite_200ms]" />
              <span className="size-[5px] bg-muted-foreground/70 rounded-full animate-[typing-dot_1.4s_ease-in-out_infinite_400ms]" />
            </div>
            <span className="text-xs text-muted-foreground font-medium">{typingText} is typing…</span>
          </div>
        )}
      </div>}

      {/* ── Input Bar ── */}
      {(activeView?.type === 'dm' && dmBlockStatus === 'i_blocked' ? (
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-destructive/40 bg-destructive/5">
            <div className="flex items-center gap-2 text-sm font-medium text-destructive">
              <Ban className="size-4 shrink-0" />
              <span>You have blocked <span className="font-bold">{headerInfo?.name}</span> — they cannot message you.</span>
            </div>
            <BlockButton
              userId={headerInfo?.user?.id!}
              variant="outline"
              size="sm"
              className="h-8 text-xs shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
              showText={true}
            />
          </div>
        </div>
      ) : activeView?.type === 'dm' && dmBlockStatus === 'they_blocked' ? (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-destructive/40 bg-destructive/5">
            <Ban className="size-4 shrink-0 text-destructive" />
            <span className="text-sm font-medium text-destructive">You cannot send messages to this user.</span>
          </div>
        </div>
      ) : (
      <div className="px-4 pb-4">
        {/* Reply preview */}
        {replyTo && (
          <div className="flex items-center gap-2 px-3 py-2 bg-muted/40 border border-b-0 border-border rounded-t-xl text-xs">
            <CornerUpRight className="size-3.5 text-primary shrink-0" />
            <span className="text-muted-foreground">Replying to</span>
            <span className="font-semibold text-foreground truncate">{replyTo.sender?.name ?? 'Unknown'}</span>
            <span className="text-muted-foreground truncate flex-1 max-w-[200px]">
              {replyTo.text || (replyTo.imageUrl ? '🖼 Image' : '📎 File')}
            </span>
            <Button variant="ghost" size="icon" className="size-5 shrink-0" onClick={() => setReplyTo(null)}>
              <X className="size-3" />
            </Button>
          </div>
        )}
        <div className={cn('border border-border bg-background overflow-hidden', replyTo ? 'rounded-b-xl' : 'rounded-xl')}>
          {/* Formatting toolbar */}
          <div className="flex items-center gap-0.5 px-3 py-1.5 border-b border-border/50">
            <ToolbarBtn icon={Bold} title="Bold (Ctrl+B)" onClick={() => applyFormat('bold')} />
            <ToolbarBtn icon={Italic} title="Italic (Ctrl+I)" onClick={() => applyFormat('italic')} />
            <ToolbarBtn icon={Strikethrough} title="Strikethrough" onClick={() => applyFormat('strikethrough')} />
            <div className="w-px h-4 bg-border mx-0.5" />
            <ToolbarBtn icon={Code} title="Code" onClick={() => applyFormat('code')} />
            <div className="w-px h-4 bg-border mx-0.5" />
            <ToolbarBtn icon={List} title="Bullet list" onClick={() => applyFormat('bullet')} />
            <ToolbarBtn icon={ListOrdered} title="Numbered list" onClick={() => applyFormat('numbered')} />
            <div className="w-px h-4 bg-border mx-0.5" />
            <ToolbarBtn icon={Link2} title="Link" onClick={() => applyFormat('link')} />
            <div className="w-px h-4 bg-border mx-0.5" />
            <ToolbarBtn icon={AtSign} title="Mention" onClick={() => applyFormat('mention')} />
            <ToolbarBtn icon={Smile} title="Emoji" onClick={() => setShowEmojiPicker((v) => !v)} />
          </div>

          <div className="flex items-end gap-2 px-3 py-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip className="size-4" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChangeStable}
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar"
            />

            <div className="flex-1 relative min-h-[24px] max-h-[160px]">
              {/* Mirror div for iOS emoji rendering */}
              <div
                className="absolute inset-0 text-sm leading-relaxed py-0.5 whitespace-pre-wrap break-words pointer-events-none overflow-hidden"
                aria-hidden="true"
              >
                <EmojiText text={draft || ''} emojiSize={18} />
                {!draft && <span className="text-muted-foreground/50">{
                  headerInfo
                    ? `Message ${headerInfo.icon === 'dm' ? headerInfo.name : '#' + headerInfo.name}`
                    : 'Type a message…'
                }</span>}
              </div>
              <textarea
                ref={inputRef}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  emitTypingStable();
                  // Auto-resize
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
                  // Sync mirror scroll
                  const mirror = e.target.previousElementSibling as HTMLElement;
                  if (mirror) mirror.scrollTop = e.target.scrollTop;
                }}
                onScroll={(e) => {
                  const mirror = (e.target as HTMLElement).previousElementSibling as HTMLElement;
                  if (mirror) mirror.scrollTop = (e.target as HTMLElement).scrollTop;
                }}
                onKeyDown={handleKeyDown}
                className="relative w-full bg-transparent text-sm outline-none resize-none min-h-[24px] max-h-[160px] py-0.5 leading-relaxed text-transparent selection:bg-primary/20 selection:text-transparent"
                style={{ caretColor: 'var(--foreground)' }}
                placeholder=""
                rows={1}
              />
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground shrink-0"
              disabled={!draft.trim()}
              onClick={handleSendStable}
            >
              <Send className="size-4" />
            </Button>
          </div>

          {/* iOS-Style Emoji Picker */}
          {showEmojiPicker && (
            <EmojiPicker
              onSelect={(emoji) => {
                const el = inputRef.current;
                if (el) {
                  const start = el.selectionStart ?? draft.length;
                  const end = el.selectionEnd ?? draft.length;
                  const newDraft = draft.slice(0, start) + emoji + draft.slice(end);
                  setDraft(newDraft);
                  requestAnimationFrame(() => {
                    el.focus();
                    const pos = start + emoji.length;
                    el.setSelectionRange(pos, pos);
                  });
                } else {
                  setDraft((d) => d + emoji);
                }
              }}
              onClose={() => setShowEmojiPicker(false)}
            />
          )}
        </div>
      </div>
      ))}
    </div>
  );
};

/* ═══════════════════════ Message Bubble ═══════════════════════ */

interface BubbleProps {
  message: Message;
  compact: boolean;
  isOwn: boolean;
  currentUserId: string;
  editing: boolean;
  editText: string;
  onEditTextChange: (t: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onConfirmEdit: () => void;
  onDelete: () => void;
  onPin: () => void;
  onStartDm: (userId: string) => void;
  onOpenThread: () => void;
  onReply: () => void;
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
  serverMemberInfo?: { isOwner: boolean; roles: { id: string; name: string; color: string; position: number; isDefault?: boolean }[] } | null;
  /** Available server roles + current user's server member for permission checking */
  serverRoles?: Role[];
  serverId?: string | null;
  isServerOwner?: boolean;
  targetMemberId?: string | null;
  targetMemberRoleIds?: string[];
  onRoleToggle?: () => void;
  onSendFriendRequest?: (userId: string) => void;
  isFromBlockedUser?: boolean;
}

const MessageBubble: React.FC<BubbleProps> = React.memo(({
  message,
  compact,
  isOwn,
  currentUserId,
  editing,
  editText,
  onEditTextChange,
  onStartEdit,
  onCancelEdit,
  onConfirmEdit,
  onDelete,
  onPin,
  onStartDm,
  onOpenThread,
  onReply,
  onAddReaction,
  onRemoveReaction,
  serverMemberInfo,
  serverRoles,
  serverId,
  isServerOwner,
  targetMemberId,
  targetMemberRoleIds,
  onRoleToggle,
  onSendFriendRequest,
  isFromBlockedUser,
}) => {
  const [hover, setHover] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mentionProfile, setMentionProfile] = useState<User | null>(null);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [profilePos, setProfilePos] = useState({ x: 0, y: 0 });
  const [userContextMenu, setUserContextMenu] = useState<{ x: number; y: number; user: User } | null>(null);
  const [roleSubmenuOpen, setRoleSubmenuOpen] = useState(false);
  const [togglingRole, setTogglingRole] = useState<string | null>(null);

  const canManageRoles = !!serverId && (isServerOwner === true);

  const toggleUserRole = async (roleId: string) => {
    if (!serverId || !targetMemberId) return;
    setTogglingRole(roleId);
    try {
      const hasRole = targetMemberRoleIds?.includes(roleId);
      if (hasRole) {
        await api.removeRole(serverId, roleId, targetMemberId);
      } else {
        await api.assignRole(serverId, roleId, targetMemberId);
      }
      onRoleToggle?.();
    } catch { /* silent */ }
    setTogglingRole(null);
  };

  /* Keep toolbar visible while any dropdown is open */
  const toolbarVisible = hover || emojiPickerOpen || moreMenuOpen || !!userContextMenu;

  const sender = message.sender;

  // Compute display color from highest-positioned non-default role
  const senderRoleColor = useMemo(() => {
    if (!serverMemberInfo?.roles?.length) return undefined;
    const coloredRoles = serverMemberInfo.roles
      .filter(r => !r.isDefault && r.color && r.color !== '#99AAB5' && r.color !== '#000000')
      .sort((a, b) => b.position - a.position);
    return coloredRoles.length > 0 ? coloredRoles[0].color : undefined;
  }, [serverMemberInfo]);

  const time = new Date(message.createdAt).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (message.deleted) {
    return (
      <div className={cn('px-2 py-1', compact ? '' : 'mt-1')}>
        <p className="text-xs text-muted-foreground/50 italic">This message was deleted</p>
      </div>
    );
  }

  const openMentionProfile = async (username: string, clickX?: number, clickY?: number) => {
    if (clickX != null && clickY != null) setProfilePos({ x: clickX, y: clickY });
    setMentionLoading(true);
    try {
      const clean = username.replace(/^@/, '');
      const users = await api.searchUsers(clean);
      const user = users.find((u) => u.username?.replace(/^@/, '').toLowerCase() === clean.toLowerCase()) || users[0] || null;
      setMentionProfile(user || null);
    } finally {
      setMentionLoading(false);
    }
  };

  return (
    <div
      id={`message-${message.id}`}
      className={cn(
        'group relative flex gap-2 px-2 py-0.5 rounded-md',
        compact ? '' : 'mt-2 pt-1',
        hover && !isFromBlockedUser && 'bg-muted/50',
        message.isPinned && 'border-l-2 border-primary/60',
        isFromBlockedUser && 'opacity-40 border-l-2 border-destructive/50',
      )}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (sender) setUserContextMenu({ x: e.clientX, y: e.clientY, user: sender });
      }}
    >
      {/* Avatar or spacer */}
      {compact ? (
        <div className="w-8 shrink-0 flex items-start justify-center pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-[9px] text-muted-foreground">{time}</span>
        </div>
      ) : (
        <Avatar
          className="size-8 mt-0.5 shrink-0 cursor-pointer"
          onContextMenu={(e) => {
            e.preventDefault();
            if (sender) setUserContextMenu({ x: e.clientX, y: e.clientY, user: sender });
          }}
          onClick={(e) => {
            if (sender) {
              setProfilePos({ x: e.clientX, y: e.clientY });
              setMentionProfile(sender);
            }
          }}
        >
          {sender?.avatarUrl && <AvatarImage src={sender.avatarUrl} alt={sender?.name} className="object-cover" />}
          <AvatarFallback
            className="text-[10px] font-bold"
            style={{ backgroundColor: sender?.avatarColor, color: sender?.textColor }}
          >
            {sender?.avatarInitials ?? '?'}
          </AvatarFallback>
        </Avatar>
      )}

      <div className="flex-1 min-w-0">
        {/* Name + time for non-compact */}
        {!compact && (
          <div className="flex items-baseline gap-2">
            <span
              className="text-sm font-bold hover:underline cursor-pointer"
              style={senderRoleColor ? { color: senderRoleColor } : undefined}
              onClick={(e) => {
                if (sender) {
                  setProfilePos({ x: e.clientX, y: e.clientY });
                  setMentionProfile(sender);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                if (sender) setUserContextMenu({ x: e.clientX, y: e.clientY, user: sender });
              }}
            >
              {sender?.name ?? 'Unknown'}
            </span>
            <span className="text-[10px] text-muted-foreground">{time}</span>
            {message.edited && (
              <span className="text-[9px] text-muted-foreground">(edited)</span>
            )}
          </div>
        )}

        {/* Inline reply quote */}
        {message.replyTo && !message.replyTo.deleted && (
          <div
            className="flex items-center gap-1.5 mt-0.5 mb-1 pl-3 border-l-2 border-primary/40 rounded-sm cursor-pointer hover:bg-muted/30 transition-colors"
            onClick={() => message.replyTo?.id && scrollToMessage(message.replyTo.id)}
          >
            <span className="text-[11px] font-semibold text-primary/80 truncate max-w-[120px]">
              {message.replyTo.sender?.name ?? 'Unknown'}
            </span>
            <span className="text-[11px] text-muted-foreground truncate max-w-[240px]">
              {message.replyTo.text || (message.replyTo.imageUrl ? '🖼 Image' : '📎 File')}
            </span>
          </div>
        )}

        {/* Message body */}
        {editing ? (
          <div className="flex items-center gap-2 mt-1">
            <Input
              value={editText}
              onChange={(e) => onEditTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onConfirmEdit();
                if (e.key === 'Escape') onCancelEdit();
              }}
              className="h-8 text-sm rounded-lg flex-1"
              autoFocus
            />
            <Button size="icon" variant="ghost" className="size-7" onClick={onConfirmEdit}>
              <Check className="size-3.5 text-green-500" />
            </Button>
            <Button size="icon" variant="ghost" className="size-7" onClick={onCancelEdit}>
              <X className="size-3.5 text-destructive" />
            </Button>
          </div>
        ) : (
          <>
            {message.text && (
              <div className="text-sm break-words prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 dark:prose-invert">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
                  components={{
                    p: ({ children }) => <p className="my-1">{processChildrenWithEmoji(children)}</p>,
                    li: ({ children }) => <li>{processChildrenWithEmoji(children)}</li>,
                    td: ({ children }) => <td>{processChildrenWithEmoji(children)}</td>,
                    th: ({ children }) => <th>{processChildrenWithEmoji(children)}</th>,
                    a: ({ href, children }) => {
                      if (href?.startsWith('mention://')) {
                        const username = href.replace('mention://', '');
                        return (
                          <button
                            onClick={(e) => openMentionProfile(username, e.clientX, e.clientY)}
                            className="text-primary hover:underline font-medium"
                          >
                            {children}
                          </button>
                        );
                      }

                      return (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {children}
                        </a>
                      );
                    },
                    code: ({ className, children }) => {
                      const isBlock = !!className?.includes('language-');
                      if (isBlock) {
                        return (
                          <code className="block bg-muted p-2 rounded-md text-xs overflow-x-auto">
                            {children}
                          </code>
                        );
                      }
                      return <code className="bg-muted px-1 py-0.5 rounded text-xs">{children}</code>;
                    },
                  }}
                >
                  {mentionMarkdown(message.text)}
                </ReactMarkdown>
              </div>
            )}

            {/* Image */}
            {message.imageUrl && (
              <div className="mt-1 max-w-sm">
                <img
                  src={message.imageUrl}
                  alt="Shared image"
                  className="rounded-lg border border-border max-h-72 object-contain cursor-pointer hover:opacity-90 transition-opacity"
                />
              </div>
            )}

            {/* File */}
            {message.fileUrl && !message.imageUrl && (
              <a
                href={message.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex items-center gap-2 p-2.5 rounded-lg border border-border bg-muted/50 max-w-xs hover:bg-muted transition-colors"
              >
                <FileIcon className="size-8 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{message.fileName || 'File'}</p>
                  {message.fileSize && (
                    <p className="text-[10px] text-muted-foreground">{message.fileSize}</p>
                  )}
                </div>
                <Download className="size-4 text-muted-foreground ml-auto shrink-0" />
              </a>
            )}
          </>
        )}

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <ReactionBar
            reactions={message.reactions}
            currentUserId={currentUserId}
            onAdd={onAddReaction}
            onRemove={onRemoveReaction}
          />
        )}

        {/* Thread indicator */}
        {(message.replyCount ?? 0) > 0 && (
          <button
            onClick={onOpenThread}
            className="mt-1 flex items-center gap-1.5 text-xs text-primary hover:underline"
          >
            <MessageSquare className="size-3" />
            {message.replyCount} {message.replyCount === 1 ? 'reply' : 'replies'}
          </button>
        )}
      </div>

      {/* ── Hover toolbar ── */}
      {toolbarVisible && !editing && (
        <div className="absolute -top-3 right-2 flex items-center bg-background border border-border rounded-lg shadow-sm overflow-hidden z-10 pointer-events-auto"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          {/* Emoji quick picks */}
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenu open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
                <DropdownMenuTrigger asChild>
                  <button className="p-1.5 hover:bg-muted transition-colors">
                    <Smile className="size-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="p-2 rounded-xl">
                  <div className="grid grid-cols-4 gap-1">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          onAddReaction(emoji);
                          setEmojiPickerOpen(false);
                        }}
                        className="size-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
                      >
                        <Emoji emoji={emoji} size={20} />
                      </button>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">React</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={onReply} className="p-1.5 hover:bg-muted transition-colors">
                <CornerUpRight className="size-3.5 text-muted-foreground" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">Reply</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={onOpenThread} className="p-1.5 hover:bg-muted transition-colors">
                <MessageSquare className="size-3.5 text-muted-foreground" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">Reply in thread</TooltipContent>
          </Tooltip>

          {/* More actions */}
          <DropdownMenu open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button className="p-1.5 hover:bg-muted transition-colors">
                <MoreHorizontal className="size-3.5 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl">
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-xs"
                onClick={() => navigator.clipboard.writeText(message.text ?? '')}
              >
                <Copy className="size-3.5" /> Copy text
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 cursor-pointer text-xs"
                onClick={onPin}
              >
                <Pin className="size-3.5" /> {message.isPinned ? 'Unpin message' : 'Pin message'}
              </DropdownMenuItem>
              {isOwn && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-2 cursor-pointer text-xs" onClick={onStartEdit}>
                    <Pencil className="size-3.5" /> Edit message
                  </DropdownMenuItem>
                  <DropdownMenuItem className="gap-2 cursor-pointer text-xs text-destructive" onClick={onDelete}>
                    <Trash2 className="size-3.5" /> Delete message
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {mentionProfile && (
        <>
          <div className="fixed inset-0 z-[59]" onClick={() => setMentionProfile(null)} />
          <div
            className="fixed z-[60] w-80 rounded-xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            style={{
              left: (() => {
                const popupW = 320;
                const x = profilePos.x;
                if (typeof window !== 'undefined' && x + popupW > window.innerWidth) {
                  return Math.max(x - popupW, 8);
                }
                return Math.max(x, 8);
              })(),
              top: (() => {
                const popupH = 280;
                const y = profilePos.y;
                if (typeof window !== 'undefined' && y + popupH > window.innerHeight) {
                  return Math.max(y - popupH, 8);
                }
                return Math.max(y + 8, 8);
              })(),
            }}
          >
            {/* Banner */}
            <div
              className="h-16 w-full"
              style={mentionProfile.bannerUrl ? undefined : getBannerStyle(mentionProfile.bannerColor)}
            >
              {mentionProfile.bannerUrl && (
                <img src={mentionProfile.bannerUrl} alt="" className="w-full h-full object-cover" />
              )}
            </div>
            {/* Close button */}
            <button
              className="absolute top-1.5 right-1.5 size-6 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center transition-colors"
              onClick={() => setMentionProfile(null)}
            >
              <X className="size-3 text-white" />
            </button>
            <div className="px-4 pb-4">
              <div className="flex items-center gap-3 -mt-6">
                <Avatar className="size-12 ring-3 ring-card">
                  {mentionProfile.avatarUrl && (
                    <AvatarImage src={mentionProfile.avatarUrl} alt={mentionProfile.name} className="object-cover" />
                  )}
                  <AvatarFallback
                    className="text-sm font-bold"
                    style={{ backgroundColor: mentionProfile.avatarColor, color: mentionProfile.textColor }}
                  >
                    {mentionProfile.avatarInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 pt-6">
                  <p className="text-sm font-semibold truncate">{mentionProfile.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{mentionProfile.username?.startsWith('@') ? mentionProfile.username : `@${mentionProfile.username}`}</p>
                </div>
              </div>
              {mentionProfile.bio && (
                <p className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap line-clamp-3">{mentionProfile.bio}</p>
              )}
              {serverMemberInfo && (serverMemberInfo.isOwner || serverMemberInfo.roles.length > 0) && mentionProfile.id === message.senderId && (
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  {serverMemberInfo.isOwner && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-yellow-500/15 text-yellow-500 border border-yellow-500/30 flex items-center gap-1">
                      <Crown className="size-2.5" /> Owner
                    </span>
                  )}
                  {serverMemberInfo.roles.map((r) => (
                    <span
                      key={r.id}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full border"
                      style={{ color: r.color, borderColor: r.color + '40', backgroundColor: r.color + '15' }}
                    >
                      {r.name}
                    </span>
                  ))}
                </div>
              )}
              <Separator className="my-3" />
              <div className="flex justify-end gap-2">
                {mentionProfile.id !== currentUserId && (
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      onStartDm(mentionProfile.id);
                      setMentionProfile(null);
                    }}
                  >
                    Send Message
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setMentionProfile(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Right-click context menu on usernames */}
      {userContextMenu && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setUserContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setUserContextMenu(null); }} />
          <div
            className="fixed z-[71] w-48 bg-popover border border-border rounded-xl shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
            style={{
              left: Math.min(userContextMenu.x, typeof window !== 'undefined' ? window.innerWidth - 208 : 400),
              top: (() => {
                const menuH = userContextMenu.user.id !== currentUserId ? 200 : 60;
                const y = userContextMenu.y;
                return typeof window !== 'undefined' && y + menuH > window.innerHeight
                  ? Math.max(y - menuH, 8)
                  : y;
              })(),
            }}
          >
            <button
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
              onClick={() => {
                setProfilePos({ x: userContextMenu.x, y: userContextMenu.y });
                setMentionProfile(userContextMenu.user);
                setUserContextMenu(null);
              }}
            >
              <Info className="size-3.5" /> View Profile
            </button>
            {userContextMenu.user.id !== currentUserId && (
              <>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => {
                    onStartDm(userContextMenu.user.id);
                    setUserContextMenu(null);
                  }}
                >
                  <MessageSquare className="size-3.5" /> Message
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => {
                    onSendFriendRequest?.(userContextMenu.user.id);
                    setUserContextMenu(null);
                  }}
                >
                  <UserPlus className="size-3.5" /> Add Friend
                </button>
                <button
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                  onClick={() => {
                    const uname = userContextMenu.user.username || userContextMenu.user.name;
                    navigator.clipboard.writeText(uname?.startsWith('@') ? uname : `@${uname}`);
                    setUserContextMenu(null);
                  }}
                >
                  <Copy className="size-3.5" /> Copy Username
                </button>
                {canManageRoles && serverRoles && serverRoles.length > 0 && (
                  <div className="relative">
                    <button
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                      onClick={() => setRoleSubmenuOpen(!roleSubmenuOpen)}
                    >
                      <Plus className="size-3.5" /> Roles
                      <ChevronRight className="size-3 ml-auto" />
                    </button>
                    {roleSubmenuOpen && (
                      <div className="absolute left-full top-0 ml-1 w-44 bg-popover border border-border rounded-xl shadow-xl py-1 z-[72]">
                        <p className="px-3 py-1 text-[10px] font-semibold text-muted-foreground uppercase">Roles</p>
                        {serverRoles.map((role) => {
                          const hasRole = targetMemberRoleIds?.includes(role.id);
                          return (
                            <button
                              key={role.id}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                              onClick={() => toggleUserRole(role.id)}
                              disabled={togglingRole === role.id}
                            >
                              <div className={cn(
                                'size-3.5 rounded border flex items-center justify-center transition-colors',
                                hasRole ? 'bg-primary border-primary' : 'border-muted-foreground/30',
                              )}>
                                {hasRole && <Check className="size-2.5 text-primary-foreground" />}
                              </div>
                              <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: role.color || '#888' }} />
                              <span className="truncate">{role.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                <div className="border-t border-border my-1" />
                <BlockButton
                  userId={userContextMenu.user.id}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-xs"
                  showText={true}
                  onSuccess={() => setUserContextMenu(null)}
                />
              </>
            )}
          </div>
        </>
      )}

      {mentionLoading && (
        <div className="fixed bottom-4 right-4 z-[70] rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground shadow">
          Loading profile...
        </div>
      )}
    </div>
  );
});

/* ═══════════════════════ Reaction Bar ═══════════════════════ */

const ReactionBar: React.FC<{
  reactions: Reaction[];
  currentUserId: string;
  onAdd: (emoji: string) => void;
  onRemove: (emoji: string) => void;
}> = React.memo(({ reactions, currentUserId, onAdd, onRemove }) => {
  /* Group by emoji */
  const grouped = useMemo(() => {
    const map = new Map<string, { emoji: string; count: number; userIds: string[] }>();
    for (const r of reactions) {
      const existing = map.get(r.emoji);
      if (existing) {
        existing.count++;
        existing.userIds.push(r.userId);
      } else {
        map.set(r.emoji, { emoji: r.emoji, count: 1, userIds: [r.userId] });
      }
    }
    return Array.from(map.values());
  }, [reactions]);

  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {grouped.map(({ emoji, count, userIds }) => {
        const iReacted = userIds.includes(currentUserId);
        return (
          <button
            key={emoji}
            onClick={() => (iReacted ? onRemove(emoji) : onAdd(emoji))}
            className={cn(
              'flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs border transition-colors',
              iReacted
                ? 'bg-primary/10 border-primary/30 text-primary'
                : 'bg-muted/50 border-border hover:bg-muted',
            )}
          >
            <Emoji emoji={emoji} size={14} />
            <span className="font-medium">{count}</span>
          </button>
        );
      })}
    </div>
  );
});

/* ═══════════════════════ Toolbar Button ═══════════════════════ */

const ToolbarBtn: React.FC<{ icon: React.FC<any>; title: string; onClick?: () => void }> = React.memo(({ icon: Icon, title, onClick }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <button
        type="button"
        onClick={onClick}
        className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
      >
        <Icon className="size-3.5" />
      </button>
    </TooltipTrigger>
    <TooltipContent side="top" className="text-xs">{title}</TooltipContent>
  </Tooltip>
));

/* ═══════════════════════ iOS-Style Emoji Picker ═══════════════════════ */

type EmojiCategory = { name: string; icon: string; emojis: string[] };

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    name: 'Smileys',
    icon: '😀',
    emojis: [
      '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇',
      '🥰','😍','🤩','😘','😗','😚','😙','🥲','😋','😛','😜','🤪','😝',
      '🤑','🤗','🤭','🤫','🤔','🫡','🤐','🤨','😐','😑','😶','🫥','😏',
      '😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢',
      '🤮','🥵','🥶','🥴','😵','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕',
      '🫤','😟','🙁','☹️','😮','😯','😲','😳','🥺','🥹','😦','😧','😨',
      '😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤',
      '😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽',
      '👾','🤖','😺','😸','😹','😻','😼','😽','🙀','😿','😾',
    ],
  },
  {
    name: 'Gestures',
    icon: '👋',
    emojis: [
      '👋','🤚','🖐️','✋','🖖','🫱','🫲','🫳','🫴','👌','🤌','🤏','✌️',
      '🤞','🫰','🤟','🤘','🤙','👈','👉','👆','🖕','👇','☝️','🫵','👍',
      '👎','✊','👊','🤛','🤜','👏','🙌','🫶','👐','🤲','🤝','🙏','✍️',
      '💅','🤳','💪','🦾','🦿','🦵','🦶','👂','🦻','👃','🧠','🫀','🫁',
      '🦷','🦴','👀','👁️','👅','👄','🫦','👶','🧒','👦','👧','🧑','👱',
      '👨','🧔','👩','🧓','👴','👵',
    ],
  },
  {
    name: 'Animals',
    icon: '🐶',
    emojis: [
      '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐻‍❄️','🐨','🐯','🦁','🐮',
      '🐷','🐸','🐵','🙈','🙉','🙊','🐒','🐔','🐧','🐦','🐤','🦆','🦅',
      '🦉','🦇','🐺','🐗','🐴','🦄','🐝','🪱','🐛','🦋','🐌','🐞','🐜',
      '🪰','🪲','🪳','🦟','🦗','🕷️','🕸️','🦂','🐢','🐍','🦎','🦖','🦕',
      '🐙','🦑','🦐','🦞','🦀','🪸','🐡','🐠','🐟','🐬','🐳','🐋','🦈',
      '🐊','🐅','🐆','🦓','🦍','🦧','🐘','🦛','🦏','🐪','🐫',
    ],
  },
  {
    name: 'Food',
    icon: '🍔',
    emojis: [
      '🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑',
      '🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🫑','🥬','🥒','🌶️','🫒',
      '🧄','🧅','🥔','🍠','🫘','🥐','🍞','🥖','🥨','🧀','🥚','🍳','🧈',
      '🥞','🧇','🥓','🥩','🍗','🍖','🌭','🍔','🍟','🍕','🫓','🥪','🥙',
      '🧆','🌮','🌯','🫔','🥗','🥘','🫕','🍝','🍜','🦪','🍣','🍱','🥟',
      '🍤','🍙','🍚','🍘','🍥','🥠','🍢','🍡','🍧','🍨','🍦','🥧','🧁',
      '🍰','🎂','🍮','🍭','🍬','🍫','🍿','🧂','🥤','🧋','☕','🍵','🍶',
      '🍺','🍻','🥂','🍷','🥃','🍸','🍹','🧉',
    ],
  },
  {
    name: 'Activities',
    icon: '⚽',
    emojis: [
      '⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸',
      '🏒','🏑','🥍','🏏','🪃','🥅','⛳','🪁','🛝','🏹','🎣','🤿','🥊',
      '🥋','🎽','🛹','🛼','🛷','⛸️','🥌','🎿','⛷️','🏂','🪂','🏋️','🤸',
      '🤼','🤺','⛹️','🤾','🏌️','🏇','🧘','🏄','🏊','🤽','🚣','🧗','🚴',
      '🏆','🥇','🥈','🥉','🏅','🎖️','🏵️','🎗️','🎫','🎟️','🎪','🎭','🎨',
      '🎬','🎤','🎧','🎼','🎹','🥁','🪘','🎷','🎺','🪗','🎸','🪕','🎻',
      '🎲','♟️','🎯','🎳','🎮','🕹️','🎰',
    ],
  },
  {
    name: 'Travel',
    icon: '🚗',
    emojis: [
      '🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚐','🛻','🚚','🚛',
      '🚜','🏍️','🛵','🚲','🛴','🛺','🚨','🚔','🚍','🚘','🚖','🛞','🚡',
      '🚠','🚟','🚃','🚋','🚞','🚝','🚄','🚅','🚈','🚂','🚆','🚇','🚊',
      '🚉','✈️','🛫','🛬','🛩️','💺','🛰️','🚀','🛸','🚁','🛶','⛵','🚤',
      '🛥️','🛳️','⛴️','🚢','⚓','🪝','⛽','🚧','🚦','🚥','🏁','🗿','🗽',
      '🗼','🏰','🏯','🏟️','🎡','🎢','🎠','⛲','⛱️','🏖️','🏝️','🏜️','🌋',
      '⛰️','🏔️','🗻','🏕️','⛺','🏠','🏡','🏘️','🏗️','🏢','🏬','🏣',
    ],
  },
  {
    name: 'Objects',
    icon: '💡',
    emojis: [
      '⌚','📱','💻','⌨️','🖥️','🖨️','🖱️','🖲️','🕹️','💾','💿','📀','📷',
      '📹','🎥','📞','☎️','📟','📠','📺','📻','🎙️','🎚️','🎛️','🧭','⏱️',
      '⏰','🕰️','⌛','⏳','📡','🔋','🪫','🔌','💡','🔦','🕯️','🧯','🛢️',
      '💸','💵','💴','💶','💷','🪙','💰','💳','💎','⚖️','🪜','🔧','🪛',
      '🔩','⚙️','🔗','📎','🖇️','📏','📐','✂️','📌','📍','🗑️','🖊️','🖋️',
      '✒️','🖌️','🖍️','📝','✏️','🔍','🔎','🔏','🔐','🔒','🔓',
    ],
  },
  {
    name: 'Symbols',
    icon: '❤️',
    emojis: [
      '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❤️‍🔥','❤️‍🩹','❣️',
      '💕','💞','💓','💗','💖','💘','💝','💟','☮️','✝️','☪️','🕉️','☸️',
      '✡️','🔯','🕎','☯️','☦️','🛐','⛎','♈','♉','♊','♋','♌','♍','♎',
      '♏','♐','♑','♒','♓','🆔','⚛️','🉑','☢️','☣️','📴','📳','🈶','🈚',
      '🈸','🈺','🈷️','✴️','🆚','💮','🉐','㊙️','㊗️','🈴','🈵','🈹','🈲',
      '🅰️','🅱️','🆎','🆑','🅾️','🆘','❌','⭕','🛑','⛔','📛','🚫','💯',
      '💢','♨️','🚷','🚯','🚳','🚱','🔞','📵','🚭','❗','❕','❓','❔',
      '‼️','⁉️','🔅','🔆','〽️','⚠️','🚸','🔱','⚜️','🔰','♻️','✅','🈯',
      '💹','❇️','✳️','❎','🌐','💠','Ⓜ️','🌀','💤','🏧','🚾','♿','🅿️',
      '🛗','🈳','🈂️','🛂','🛃','🛄','🛅','🚹','🚺','🚻','🚮','🎦','📶',
      '🆗','🆖','🆙','🆒','🆕','🆓','0️⃣','1️⃣','2️⃣','3️⃣','4️⃣','5️⃣',
      '6️⃣','7️⃣','8️⃣','9️⃣','🔟','🔢','#️⃣','*️⃣','⏏️','▶️','⏸️','⏯️',
      '⏹️','⏺️','⏭️','⏮️','⏩','⏪','⏫','⏬','◀️','🔼','🔽','➡️','⬅️',
      '⬆️','⬇️','↗️','↘️','↙️','↖️','↕️','↔️','↩️','↪️','⤴️','⤵️','🔀',
      '🔁','🔂','🔄','🔃','🎵','🎶','✖️','➕','➖','➗','🟰','♾️','💲',
      '💱','™️','©️','®️','〰️','➰','➿','🔚','🔙','🔛','🔝','🔜','✔️',
      '☑️','🔘','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🟤','🔺','🔻',
      '🔸','🔹','🔶','🔷','🔳','🔲','▪️','▫️','◾','◽','◼️','◻️','🟥',
      '🟧','🟨','🟩','🟦','🟪','⬛','⬜','🟫','🔈','🔇','🔉','🔊','🔔',
      '🔕','📣','📢','👁️‍🗨️','💬','💭','🗯️','♠️','♣️','♥️','♦️','🃏',
      '🎴','🀄','🕐','🕑','🕒','🕓','🕔','🕕','🕖','🕗','🕘','🕙','🕚','🕛',
    ],
  },
  {
    name: 'Flags',
    icon: '🏳️',
    emojis: [
      '🇴🇲','🇸🇦','🇦🇪','🇶🇦','🇰🇼','🇧🇭',
      '🏳️','🏴','🏁','🚩','🇺🇸','🇬🇧','🇨🇦','🇦🇺','🇩🇪','🇫🇷','🇯🇵',
      '🇰🇷','🇨🇳','🇮🇳','🇧🇷','🇲🇽','🇪🇸','🇮🇹','🇷🇺','🇵🇹','🇳🇱','🇧🇪','🇨🇭','🇸🇪',
      '🇳🇴','🇩🇰','🇫🇮','🇮🇪','🇵🇱','🇦🇹','🇬🇷','🇹🇷','🇪🇬','🇿🇦','🇳🇬','🇰🇪','🇦🇷',
      '🇨🇴','🇻🇪','🇨🇱','🇵🇪','🇪🇨','🇺🇾','🇵🇾','🇧🇴','🇨🇺','🇵🇦','🇨🇷','🇯🇲','🇭🇹',
      '🇹🇭','🇻🇳','🇮🇩','🇲🇾','🇵🇭','🇸🇬','🇮🇶','🇵🇰',
      '🏴‍☠️',
    ],
  },
];

/* Pre-compute flat emoji list once at module level for search */
const ALL_EMOJIS = EMOJI_CATEGORIES.flatMap((c) => c.emojis);

const EXCLUDED_EMOJIS = new Set(['🇮🇱', '🏳️‍🌈', '🏳️‍⚧️']);
const GCC_FLAGS_ORDER = ['🇴🇲', '🇸🇦', '🇦🇪', '🇶🇦', '🇰🇼', '🇧🇭'];

const DATA_CATEGORY_TO_TAB: Record<string, string> = {
  'Smileys & Emotion': 'Smileys',
  'People & Body': 'Gestures',
  'Animals & Nature': 'Animals',
  'Food & Drink': 'Food',
  'Activities': 'Activities',
  'Travel & Places': 'Travel',
  'Objects': 'Objects',
  'Symbols': 'Symbols',
  'Flags': 'Flags',
};

interface EmojiDatasetItem {
  unified: string;
  category: string;
  sort_order?: number;
  short_name?: string;
  short_names?: string[];
  text?: string;
  skin_variations?: Record<string, { unified: string }>;
}

const unifiedToEmoji = (unified: string): string => {
  try {
    return unified
      .split('-')
      .map((hex) => String.fromCodePoint(parseInt(hex, 16)))
      .join('');
  } catch {
    return '';
  }
};

const EmojiPicker: React.FC<{
  onSelect: (emoji: string) => void;
  onClose: () => void;
}> = React.memo(({ onSelect, onClose }) => {
  const [activeCategory, setActiveCategory] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [emojiCategories, setEmojiCategories] = React.useState<EmojiCategory[]>(EMOJI_CATEGORIES);
  const [allEmojis, setAllEmojis] = React.useState<string[]>(ALL_EMOJIS);
  const [emojiSearchMeta, setEmojiSearchMeta] = React.useState<Array<{ emoji: string; searchText: string }>>([]);
  const [recentEmojis, setRecentEmojis] = React.useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('recent_emojis') || '[]');
    } catch { return []; }
  });
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const activeCategoryData = emojiCategories[activeCategory];

  React.useEffect(() => {
    let cancelled = false;
    const loadAllEmojis = async () => {
      try {
        const res = await fetch('/node_modules/emoji-datasource-apple/emoji.json');
        if (!res.ok) return;
        const data = (await res.json()) as EmojiDatasetItem[];

        const buckets = new Map<string, { emoji: string; order: number }[]>();
        const seen = new Set<string>();
        const searchMeta: Array<{ emoji: string; searchText: string }> = [];

        for (const row of data) {
          const tabName = DATA_CATEGORY_TO_TAB[row.category];
          if (!tabName) continue;

          const items = [row.unified];
          if (row.skin_variations) {
            for (const variation of Object.values(row.skin_variations)) {
              if (variation?.unified) items.push(variation.unified);
            }
          }

          for (const unified of items) {
            const emoji = unifiedToEmoji(unified);
            if (!emoji || EXCLUDED_EMOJIS.has(emoji) || seen.has(emoji)) continue;
            seen.add(emoji);

            if (!buckets.has(tabName)) buckets.set(tabName, []);
            buckets.get(tabName)!.push({ emoji, order: row.sort_order ?? Number.MAX_SAFE_INTEGER });

            const shortNames = row.short_names?.join(' ') || '';
            const searchText = `${row.short_name || ''} ${shortNames} ${row.text || ''}`.toLowerCase();
            searchMeta.push({ emoji, searchText });
          }
        }

        const builtCategories = EMOJI_CATEGORIES.map((cat) => {
          const list = (buckets.get(cat.name) || [])
            .sort((a, b) => a.order - b.order)
            .map((entry) => entry.emoji);

          const baseList = list.length > 0 ? list : cat.emojis.filter((emoji) => !EXCLUDED_EMOJIS.has(emoji));

          if (cat.name === 'Flags') {
            const withGccFirst = [
              ...GCC_FLAGS_ORDER.filter((emoji) => baseList.includes(emoji)),
              ...baseList.filter((emoji) => !GCC_FLAGS_ORDER.includes(emoji)),
            ];
            return { ...cat, emojis: withGccFirst };
          }

          return { ...cat, emojis: baseList };
        });

        if (!cancelled) {
          setEmojiCategories(builtCategories);
          setAllEmojis(builtCategories.flatMap((c) => c.emojis));
          setEmojiSearchMeta(searchMeta);
        }
      } catch {
        // keep fallback list
      }
    };

    loadAllEmojis();

    return () => {
      cancelled = true;
    };
  }, []);

  // Preload the first category's emojis for instant display
  React.useEffect(() => {
    preloadEmojis(emojiCategories[0]?.emojis?.slice(0, 120) || []);
  }, []);

  React.useEffect(() => {
    if (activeCategoryData?.emojis?.length) {
      preloadEmojis(activeCategoryData.emojis.slice(0, 160));
    }
  }, [activeCategoryData]);

  const handleSelect = (emoji: string) => {
    onSelect(emoji);
    const updated = [emoji, ...recentEmojis.filter((e) => e !== emoji)].slice(0, 32);
    setRecentEmojis(updated);
    try { localStorage.setItem('recent_emojis', JSON.stringify(updated)); } catch {}
  };

  const filteredEmojis = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];

    const byMeta = emojiSearchMeta
      .filter((entry) => entry.searchText.includes(q))
      .map((entry) => entry.emoji);

    if (byMeta.length > 0) return byMeta;
    return allEmojis;
  }, [search, emojiSearchMeta, allEmojis]);

  return (
    <div className="border-t border-border/50 bg-background/95 backdrop-blur-sm">
      {/* Category tabs */}
      <div className="flex items-center gap-0.5 px-1.5 py-1 border-b border-border/30 overflow-x-auto scrollbar-none">
        {recentEmojis.length > 0 && (
          <button
            onClick={() => { setActiveCategory(-1); setSearch(''); }}
            className={cn(
              'shrink-0 h-6 w-6 flex items-center justify-center rounded-md text-sm transition-colors',
              activeCategory === -1 ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50',
            )}
            title="Recent"
          >
            <Emoji emoji="🕐" size={16} />
          </button>
        )}
        {EMOJI_CATEGORIES.map((cat, i) => (
          <button
            key={cat.name}
            onClick={() => { setActiveCategory(i); setSearch(''); preloadEmojis(cat.emojis.slice(0, 160)); }}
            className={cn(
              'shrink-0 h-6 w-6 flex items-center justify-center rounded-md text-sm transition-colors',
              activeCategory === i ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50',
            )}
            title={cat.name}
          >
            <Emoji emoji={cat.icon} size={16} />
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="px-1.5 py-1">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search emoji..."
          className="w-full h-7 rounded-md bg-muted/60 border border-border/40 px-2.5 text-xs outline-none placeholder:text-muted-foreground/60 focus:border-ring/50 focus:ring-1 focus:ring-ring/40"
          autoFocus
        />
      </div>

      {/* Emoji grid - iOS-style images */}
      <div
        ref={scrollContainerRef}
        className="h-[170px] overflow-y-auto px-1.5 pb-1.5"
      >
        {search.trim() ? (
          <div className="grid grid-cols-9 gap-0.5">
            {filteredEmojis.map((emoji, i) => (
              <button
                key={`${emoji}-${i}`}
                onClick={() => handleSelect(emoji)}
                className="size-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
              >
                <Emoji emoji={emoji} size={20} />
              </button>
            ))}
          </div>
        ) : activeCategory === -1 && recentEmojis.length > 0 ? (
          <>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide px-1 py-1">Recently Used</p>
            <div className="grid grid-cols-9 gap-0.5">
              {recentEmojis.map((emoji, i) => (
                <button
                  key={`recent-${emoji}-${i}`}
                  onClick={() => handleSelect(emoji)}
                  className="size-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
                >
                  <Emoji emoji={emoji} size={20} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide px-1 py-1">
              {activeCategoryData?.name}
            </p>
            <div className="grid grid-cols-9 gap-0.5">
              {activeCategoryData?.emojis.map((emoji, i) => (
                <button
                  key={`${emoji}-${i}`}
                  onClick={() => handleSelect(emoji)}
                  className="size-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors"
                >
                  <Emoji emoji={emoji} size={20} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

export default ChatArea;

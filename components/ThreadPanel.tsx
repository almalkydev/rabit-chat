import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import type { Message, Reaction } from '../types';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  X,
  Send,
  Smile,
  MoreHorizontal,
  MessageSquare,
  FileIcon,
  Download,
} from 'lucide-react';

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥', '👀', '✅', '🚀'];

const mentionMarkdown = (text: string) =>
  text.replace(/(^|\s)@([a-zA-Z0-9_.-]{2,32})/g, (_m, prefix, username) => {
    return `${prefix}[@${username}](/@${username})`;
  });

const ThreadPanel: React.FC = () => {
  const { state, sendThreadReply, closeThread, addReaction, removeReaction } =
    useApp();

  const { threadParent, threadMessages, threadParentId, user } = state;
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /* Auto-scroll on new replies */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadMessages.length]);

  const handleSend = async () => {
    if (!draft.trim() || !threadParentId) return;
    await sendThreadReply(threadParentId, draft);
    setDraft('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!threadParent || !threadParentId) return null;

  const replyCount = threadMessages.length;

  return (
    <aside className="w-[400px] border-l border-border bg-background flex flex-col shrink-0 h-full">
      {/* Header */}
      <div className="h-[49px] px-4 flex items-center justify-between border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-bold">Thread</h3>
          <span className="text-xs text-muted-foreground">
            {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 rounded-lg"
          onClick={closeThread}
        >
          <X className="size-4" />
        </Button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3">
        {/* Parent message */}
        <ThreadMessage
          message={threadParent}
          isParent
          currentUserId={user?.id ?? ''}
          onAddReaction={(emoji) => addReaction(threadParent.id, emoji)}
          onRemoveReaction={(emoji) => removeReaction(threadParent.id, emoji)}
        />

        {/* Replies separator */}
        {replyCount > 0 && (
          <div className="flex items-center gap-3 my-3">
            <Separator className="flex-1" />
            <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap">
              {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
            </span>
            <Separator className="flex-1" />
          </div>
        )}

        {/* Replies */}
        {threadMessages.map((msg) => (
          <ThreadMessage
            key={msg.id}
            message={msg}
            currentUserId={user?.id ?? ''}
            onAddReaction={(emoji) => addReaction(msg.id, emoji)}
            onRemoveReaction={(emoji) => removeReaction(msg.id, emoji)}
          />
        ))}
      </div>

      {/* Input */}
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2 border border-border rounded-xl px-3 py-2 bg-background">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
            placeholder="Reply…"
          />
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground hover:text-foreground shrink-0"
            disabled={!draft.trim()}
            onClick={handleSend}
          >
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
};

/* ═══════════════════════ Thread Message ═══════════════════════ */

const ThreadMessage: React.FC<{
  message: Message;
  isParent?: boolean;
  currentUserId: string;
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
}> = ({ message, isParent, currentUserId, onAddReaction, onRemoveReaction }) => {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const sender = message.sender;
  const time = new Date(message.createdAt).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (message.deleted) {
    return (
      <div className="py-1">
        <p className="text-xs text-muted-foreground/50 italic">This message was deleted</p>
      </div>
    );
  }

  return (
    <div className={cn('group flex gap-2 py-1.5 rounded-md', isParent && 'pb-2')}>
      <Avatar className="size-8 mt-0.5 shrink-0">
        {sender?.avatarUrl && <AvatarImage src={sender.avatarUrl} alt={sender?.name} className="object-cover" />}
        <AvatarFallback
          className="text-[10px] font-bold"
          style={{ backgroundColor: sender?.avatarColor, color: sender?.textColor }}
        >
          {sender?.avatarInitials ?? '?'}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-bold">{sender?.name ?? 'Unknown'}</span>
          <span className="text-[10px] text-muted-foreground">{time}</span>
          {message.edited && (
            <span className="text-[9px] text-muted-foreground">(edited)</span>
          )}
        </div>

        {message.text && (
          <div className="text-sm break-words prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 dark:prose-invert">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {children}
                  </a>
                ),
                code: ({ className, children }) => {
                  const isBlock = !!className?.includes('language-');
                  if (isBlock) {
                    return <code className="block bg-muted p-2 rounded-md text-xs overflow-x-auto">{children}</code>;
                  }
                  return <code className="bg-muted px-1 py-0.5 rounded text-xs">{children}</code>;
                },
              }}
            >
              {mentionMarkdown(message.text)}
            </ReactMarkdown>
          </div>
        )}

        {message.imageUrl && (
          <div className="mt-1 max-w-[280px]">
            <img
              src={message.imageUrl}
              alt="Shared image"
              className="rounded-lg border border-border max-h-48 object-contain"
            />
          </div>
        )}

        {message.fileUrl && !message.imageUrl && (
          <a
            href={message.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 flex items-center gap-2 p-2 rounded-lg border border-border bg-muted/50 max-w-[240px] hover:bg-muted transition-colors"
          >
            <FileIcon className="size-6 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{message.fileName || 'File'}</p>
              {message.fileSize && (
                <p className="text-[10px] text-muted-foreground">{message.fileSize}</p>
              )}
            </div>
            <Download className="size-3.5 text-muted-foreground ml-auto shrink-0" />
          </a>
        )}

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <ThreadReactionBar
            reactions={message.reactions}
            currentUserId={currentUserId}
            onAdd={onAddReaction}
            onRemove={onRemoveReaction}
          />
        )}
      </div>

      {/* Quick emoji */}
      <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
        <DropdownMenu open={emojiOpen} onOpenChange={setEmojiOpen}>
          <DropdownMenuTrigger asChild>
            <button className="p-1 rounded hover:bg-muted transition-colors">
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
                    setEmojiOpen(false);
                  }}
                  className="size-8 flex items-center justify-center rounded-md hover:bg-muted transition-colors text-base"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

/* ═══════════════════════ Reaction Bar (Thread) ═══════════════════════ */

const ThreadReactionBar: React.FC<{
  reactions: Reaction[];
  currentUserId: string;
  onAdd: (emoji: string) => void;
  onRemove: (emoji: string) => void;
}> = ({ reactions, currentUserId, onAdd, onRemove }) => {
  const grouped = React.useMemo(() => {
    const map = new Map<string, { emoji: string; count: number; userIds: string[] }>();
    for (const r of reactions) {
      const e = map.get(r.emoji);
      if (e) { e.count++; e.userIds.push(r.userId); }
      else map.set(r.emoji, { emoji: r.emoji, count: 1, userIds: [r.userId] });
    }
    return Array.from(map.values());
  }, [reactions]);

  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {grouped.map(({ emoji, count, userIds }) => {
        const mine = userIds.includes(currentUserId);
        return (
          <button
            key={emoji}
            onClick={() => (mine ? onRemove(emoji) : onAdd(emoji))}
            className={cn(
              'flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs border transition-colors',
              mine
                ? 'bg-primary/10 border-primary/30 text-primary'
                : 'bg-muted/50 border-border hover:bg-muted',
            )}
          >
            <span>{emoji}</span>
            <span className="font-medium">{count}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ThreadPanel;

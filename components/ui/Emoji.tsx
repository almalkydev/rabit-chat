import React, { memo } from 'react';
import { segmentEmojis, emojiToUnified, preloadEmojis } from '@/lib/emoji';

interface EmojiProps {
  emoji: string;
  size?: number;
  className?: string;
}

/**
 * Renders a single emoji as an iOS-style image
 */
export const Emoji: React.FC<EmojiProps> = memo(({ emoji, size = 20, className = '' }) => {
  const unified = emojiToUnified(emoji);
  
  // Try with variation selector (fe0f) first, then without
  const imgUrl = `/node_modules/emoji-datasource-apple/img/apple/64/${unified}.png`;
  const imgUrlWithVariation = `/node_modules/emoji-datasource-apple/img/apple/64/${unified}-fe0f.png`;
  
  return (
    <img
      src={imgUrl}
      alt={emoji}
      className={`inline-block align-text-bottom ${className}`}
      style={{ width: size, height: size }}
      decoding="async"
      onError={(e) => {
        const target = e.target as HTMLImageElement;
        // Try variation selector variant
        if (!target.src.includes('-fe0f')) {
          target.src = imgUrlWithVariation;
        } else {
          // Fallback to native emoji
          target.style.display = 'none';
          const span = document.createElement('span');
          span.textContent = emoji;
          span.style.fontSize = `${size}px`;
          target.parentNode?.insertBefore(span, target);
        }
      }}
    />
  );
});

Emoji.displayName = 'Emoji';

interface EmojiTextProps {
  text: string;
  emojiSize?: number;
  className?: string;
}

/**
 * Renders text with embedded iOS-style emoji images
 */
export const EmojiText: React.FC<EmojiTextProps> = memo(({ text, emojiSize = 20, className = '' }) => {
  const segments = segmentEmojis(text);
  
  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (segment.type === 'emoji') {
          return <Emoji key={index} emoji={segment.value} size={emojiSize} />;
        }
        return <span key={index}>{segment.value}</span>;
      })}
    </span>
  );
});

EmojiText.displayName = 'EmojiText';

interface ReactionEmojiProps {
  emoji: string;
  count?: number;
  isActive?: boolean;
  onClick?: () => void;
  size?: number;
}

/**
 * Emoji button for reactions
 */
export const ReactionEmoji: React.FC<ReactionEmojiProps> = memo(({ 
  emoji, 
  count, 
  isActive, 
  onClick,
  size = 16 
}) => {
  return (
    <button
      onClick={onClick}
      className={`
        inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs
        transition-colors cursor-pointer border
        ${isActive 
          ? 'bg-primary/10 border-primary/30 text-primary' 
          : 'bg-muted/50 border-transparent hover:bg-muted'
        }
      `}
    >
      <Emoji emoji={emoji} size={size} />
      {count !== undefined && count > 0 && (
        <span className="font-medium">{count}</span>
      )}
    </button>
  );
});

ReactionEmoji.displayName = 'ReactionEmoji';

export default Emoji;

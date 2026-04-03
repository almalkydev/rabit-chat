/**
 * Emoji utility for rendering iOS-style emoji images
 * Uses emoji-datasource-apple for Apple/iOS emoji images
 */

// Preload cache
const preloadCache = new Set<string>();

/**
 * Preload emoji images into browser cache
 */
export function preloadEmojis(emojis: string[]): void {
  emojis.forEach((emoji) => {
    const unified = emojiToUnified(emoji);
    if (preloadCache.has(unified)) return;
    preloadCache.add(unified);
    const img = new Image();
    img.src = `/node_modules/emoji-datasource-apple/img/apple/64/${unified}.png`;
  });
}

// Auto-preload common emojis on module load
const COMMON_EMOJIS = [
  '👍','❤️','😂','🎉','🔥','👀','✅','🚀','💯','🙏','😊','😍','🤔','😭',
  '😱','🙌','💪','🤣','👏','⭐','😀','😃','😄','😁','😆','😅','🤩','😘',
  '😎','🥳','😢','😤','🥺','😈','💀','👻','🎃','❄️','🌈','☀️','🌙','⚡',
  '💥','✨','🎵','🎶','💔','💕','💖','💗','💘','💝','💞','👆','👇','👈','👉',
  '🤝','✌️','🤞','🤟','🤘','🤙','👊','✊','🫡','🫠','😮‍💨','🥲',
];
if (typeof window !== 'undefined') {
  // Defer preload to after initial render
  requestIdleCallback?.(() => preloadEmojis(COMMON_EMOJIS)) ??
    setTimeout(() => preloadEmojis(COMMON_EMOJIS), 2000);
}

/**
 * Convert a native emoji string to its unified codepoint representation
 * @param emoji Native emoji character(s)
 * @returns Unified hex codepoint like "1f600" or "1f1e6-1f1e8"
 */
export function emojiToUnified(emoji: string): string {
  const codePoints: string[] = [];
  for (const codePoint of emoji) {
    const hex = codePoint.codePointAt(0)?.toString(16);
    if (hex) {
      codePoints.push(hex);
    }
  }
  return codePoints.join('-').toLowerCase();
}

/**
 * Get the iOS emoji image URL for a given native emoji
 * @param emoji Native emoji character
 * @returns URL to the iOS emoji image, or null if not found
 */
export function getEmojiImageUrl(emoji: string): string {
  const unified = emojiToUnified(emoji);
  // Apple emoji images are stored at this path
  return `/node_modules/emoji-datasource-apple/img/apple/64/${unified}.png`;
}

/**
 * Check if a character is an emoji
 */
export function isEmoji(char: string): boolean {
  // Emoji regex pattern covering common emoji ranges
  const emojiPattern = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F000}-\u{1F02F}]|[\u{1F0A0}-\u{1F0FF}]|[\u{1F100}-\u{1F1FF}]|[\u{1F200}-\u{1F2FF}]|[\u{1FA00}-\u{1FAFF}]|[\u{231A}-\u{231B}]|[\u{23E9}-\u{23F3}]|[\u{23F8}-\u{23FA}]|[\u{25AA}-\u{25AB}]|[\u{25B6}]|[\u{25C0}]|[\u{25FB}-\u{25FE}]|[\u{2614}-\u{2615}]|[\u{2648}-\u{2653}]|[\u{267F}]|[\u{2693}]|[\u{26A1}]|[\u{26AA}-\u{26AB}]|[\u{26BD}-\u{26BE}]|[\u{26C4}-\u{26C5}]|[\u{26CE}]|[\u{26D4}]|[\u{26EA}]|[\u{26F2}-\u{26F3}]|[\u{26F5}]|[\u{26FA}]|[\u{26FD}]|[\u{2702}]|[\u{2705}]|[\u{2708}-\u{270D}]|[\u{270F}]|[\u{2712}]|[\u{2714}]|[\u{2716}]|[\u{271D}]|[\u{2721}]|[\u{2728}]|[\u{2733}-\u{2734}]|[\u{2744}]|[\u{2747}]|[\u{274C}]|[\u{274E}]|[\u{2753}-\u{2755}]|[\u{2757}]|[\u{2763}-\u{2764}]|[\u{2795}-\u{2797}]|[\u{27A1}]|[\u{27B0}]|[\u{27BF}]|[\u{2934}-\u{2935}]|[\u{2B05}-\u{2B07}]|[\u{2B1B}-\u{2B1C}]|[\u{2B50}]|[\u{2B55}]|[\u{3030}]|[\u{303D}]|[\u{3297}]|[\u{3299}]/u;
  return emojiPattern.test(char);
}

/**
 * Segment text into emoji and non-emoji parts
 */
export function segmentEmojis(text: string): Array<{ type: 'text' | 'emoji'; value: string }> {
  const segments: Array<{ type: 'text' | 'emoji'; value: string }> = [];

  const looksLikeEmoji = (value: string): boolean => {
    return /(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Regional_Indicator}|\u200D|\uFE0F)/u.test(value);
  };

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    for (const part of segmenter.segment(text)) {
      const value = part.segment;
      segments.push({
        type: looksLikeEmoji(value) ? 'emoji' : 'text',
        value,
      });
    }
    return segments;
  }

  // Fallback for environments without Intl.Segmenter
  const emojiRegex = /(\p{Regional_Indicator}{2}|\p{Emoji_Presentation}|\p{Emoji}\uFE0F|\p{Extended_Pictographic})/gu;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = emojiRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'emoji', value: match[0] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Common emoji shortcuts for the emoji picker
 */
export const EMOJI_SHORTCUTS = [
  { emoji: '👍', name: 'thumbs up', keywords: ['+1', 'thumbsup', 'like'] },
  { emoji: '❤️', name: 'red heart', keywords: ['heart', 'love'] },
  { emoji: '😂', name: 'joy', keywords: ['lol', 'laughing', 'haha'] },
  { emoji: '🎉', name: 'party', keywords: ['tada', 'celebration', 'congrats'] },
  { emoji: '🔥', name: 'fire', keywords: ['hot', 'lit', 'flame'] },
  { emoji: '👀', name: 'eyes', keywords: ['look', 'see', 'watching'] },
  { emoji: '✅', name: 'check', keywords: ['done', 'complete', 'yes'] },
  { emoji: '🚀', name: 'rocket', keywords: ['launch', 'ship', 'deploy'] },
  { emoji: '💯', name: 'hundred', keywords: ['100', 'perfect', 'score'] },
  { emoji: '🙏', name: 'pray', keywords: ['thanks', 'please', 'hope'] },
  { emoji: '😊', name: 'smile', keywords: ['happy', 'blush'] },
  { emoji: '😍', name: 'heart eyes', keywords: ['love', 'crush'] },
  { emoji: '🤔', name: 'thinking', keywords: ['hmm', 'wonder'] },
  { emoji: '😭', name: 'crying', keywords: ['sad', 'sob'] },
  { emoji: '😱', name: 'scream', keywords: ['shocked', 'omg'] },
  { emoji: '🙌', name: 'raised hands', keywords: ['yay', 'hooray'] },
  { emoji: '💪', name: 'flexed biceps', keywords: ['strong', 'muscle'] },
  { emoji: '🤣', name: 'rofl', keywords: ['lmao', 'rolling'] },
  { emoji: '👏', name: 'clap', keywords: ['applause', 'bravo'] },
  { emoji: '⭐', name: 'star', keywords: ['favorite', 'best'] },
];

/**
 * Get emoji categories for picker
 */
export const EMOJI_CATEGORIES = [
  { id: 'recent', name: 'Recent', icon: '🕐' },
  { id: 'smileys', name: 'Smileys', icon: '😀' },
  { id: 'people', name: 'People', icon: '👋' },
  { id: 'animals', name: 'Animals', icon: '🐱' },
  { id: 'food', name: 'Food', icon: '🍔' },
  { id: 'activities', name: 'Activities', icon: '⚽' },
  { id: 'travel', name: 'Travel', icon: '🚗' },
  { id: 'objects', name: 'Objects', icon: '💡' },
  { id: 'symbols', name: 'Symbols', icon: '❤️' },
  { id: 'flags', name: 'Flags', icon: '🏳️' },
];

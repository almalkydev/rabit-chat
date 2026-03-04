import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns proper CSS style object for a profile banner.
 * Handles solid hex colors, linear-gradient strings, and provides
 * a sensible fallback when the value is missing or is a Tailwind class.
 */
export function getBannerStyle(bannerColor?: string | null): React.CSSProperties {
  const value = bannerColor?.trim();
  if (!value) return { backgroundColor: '#3b82f6' };
  if (value.startsWith('linear-gradient')) return { background: value };
  // If it's a valid CSS color (starts with # or rgb or hsl), use it
  if (/^(#|rgb|hsl)/.test(value)) return { backgroundColor: value };
  // Otherwise (e.g. Tailwind class), use default
  return { backgroundColor: '#3b82f6' };
}

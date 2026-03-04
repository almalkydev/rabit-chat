import React, { useState, forwardRef } from 'react';
import { Ban, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useApp } from '../contexts/AppContext';

interface BlockButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** The ID of the user to block or unblock. */
  userId: string;
  variant?: 'default' | 'ghost' | 'outline';
  size?: 'sm' | 'default' | 'lg';
  /** Called after a successful block OR unblock (state is already synced by this point). */
  onSuccess?: () => void;
  showText?: boolean;
}

export const BlockButton = forwardRef<HTMLButtonElement, BlockButtonProps>(
  (
    {
      userId,
      variant = 'ghost',
      size = 'sm',
      className = '',
      onSuccess,
      showText = true,
      onClick,
      ...rest
    },
    ref
  ) => {
    const { state, blockUser, unblockUser } = useApp();
    const [isLoading, setIsLoading] = useState(false);

    // Derive current block state from global store on every render
    const isBlocked = state.blockedUsers.some((b) => b.addresseeId === userId);

    const handleAction = async (e: React.MouseEvent<HTMLButtonElement>) => {
      // Forward any external onClick (e.g. from Radix Slot)
      onClick?.(e);
      if (isLoading || !userId) return;
      setIsLoading(true);
      try {
        if (isBlocked) {
          await unblockUser(userId);
        } else {
          await blockUser(userId);
        }
      } catch {
        // blockUser / unblockUser never throw — they handle errors internally with toasts.
        // This catch is a defensive fallback only.
      } finally {
        setIsLoading(false);
      }
      // Always call onSuccess (e.g. close context menu) after the action settles.
      onSuccess?.();
    };

    const Icon = isBlocked ? ShieldOff : Ban;
    const label = isBlocked ? 'Unblock' : 'Block';

    return (
      <Button
        ref={ref}
        variant={variant}
        size={size}
        className={[
          isBlocked
            ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-500/5'
            : 'text-destructive hover:text-destructive hover:bg-destructive/5',
          className,
        ].join(' ')}
        onClick={handleAction}
        disabled={isLoading || !userId}
        {...rest}
      >
        <Icon className="size-3" />
        {showText && (
          <span>
            {isLoading ? (isBlocked ? 'Unblocking…' : 'Blocking…') : label}
          </span>
        )}
      </Button>
    );
  }
);

BlockButton.displayName = 'BlockButton';
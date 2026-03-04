import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { X, MessageSquare, Bell, UserPlus, AtSign, AlertCircle } from 'lucide-react';

/* ═══════════════════════ Types ═══════════════════════ */

export interface Toast {
  id: string;
  type: 'message' | 'mention' | 'friend_request' | 'info' | 'error';
  title: string;
  body?: string;
  avatarInitials?: string;
  avatarColor?: string;
  textColor?: string;
  duration?: number;
  onClick?: () => void;
}

/* ═══════════════════════ Context ═══════════════════════ */

interface ToastContextType {
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = (): ToastContextType => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

/* ═══════════════════════ Provider ═══════════════════════ */

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const removeToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newToast: Toast = { ...toast, id };
    setToasts((prev) => [...prev.slice(-4), newToast]); // max 5 toasts

    const duration = toast.duration ?? 5000;
    const timer = setTimeout(() => {
      removeToast(id);
    }, duration);
    timersRef.current.set(id, timer);
  }, [removeToast]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
};

/* ═══════════════════════ Container ═══════════════════════ */

const ToastContainer: React.FC<{ toasts: Toast[]; onDismiss: (id: string) => void }> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none max-w-[360px]">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={() => onDismiss(toast.id)} />
      ))}
    </div>
  );
};

/* ═══════════════════════ Item ═══════════════════════ */

const iconMap = {
  message: MessageSquare,
  mention: AtSign,
  friend_request: UserPlus,
  info: Bell,
  error: AlertCircle,
} as const;

const ToastItem: React.FC<{ toast: Toast; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  const Icon = iconMap[toast.type];

  return (
    <div
      className={cn(
        'pointer-events-auto flex items-start gap-3 w-full bg-card border border-border rounded-xl shadow-lg px-4 py-3',
        'animate-[toast-in_300ms_ease-out] hover:shadow-xl transition-shadow cursor-pointer',
      )}
      onClick={() => {
        toast.onClick?.();
        onDismiss();
      }}
    >
      {toast.avatarInitials ? (
        <div
          className="size-8 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
          style={{ backgroundColor: toast.avatarColor, color: toast.textColor }}
        >
          {toast.avatarInitials}
        </div>
      ) : (
        <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Icon className="size-4 text-primary" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{toast.title}</p>
        {toast.body && (
          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{toast.body}</p>
        )}
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        className="size-5 rounded flex items-center justify-center hover:bg-muted transition-colors shrink-0 mt-0.5"
      >
        <X className="size-3 text-muted-foreground" />
      </button>
    </div>
  );
};

export default ToastProvider;

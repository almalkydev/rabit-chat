/**
 * StreamContext – Global call provider with Discord-style calling.
 *
 * Two distinct call modes:
 * 1. DM calls – private, 1-to-1, ringing, temporary
 * 2. Server voice channels – drop-in, persistent, no ringing
 *
 * Uses GetStream Video SDK for WebRTC media transport.
 * Socket.IO for signaling (ring/accept/reject/end) and voice channel presence.
 */
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  StreamVideoClient,
  Call,
  User as StreamUser,
  CallingState,
} from '@stream-io/video-react-sdk';
import { useApp } from './AppContext';
import { api } from '../services/api';
import { socketService } from '../services/socket';

/* ── Types ── */
export interface IncomingCallInfo {
  callId: string;
  callType: 'audio' | 'video';
  conversationId?: string;
  caller: {
    id: string;
    name: string;
    avatarUrl?: string;
    avatarInitials: string;
    avatarColor: string;
    textColor: string;
  };
}

export interface CallParticipant {
  userId: string;
  sessionId: string;
  name: string;
  image?: string;
  isLocal: boolean;
  isSpeaking: boolean;
  videoStream?: MediaStream;
  audioStream?: MediaStream;
  screenShareStream?: MediaStream;
}

export type CallState = 'idle' | 'joining' | 'ringing' | 'joined' | 'reconnecting' | 'left';
export type CallMode = 'idle' | 'dm' | 'server';

export interface StreamCtx {
  client: StreamVideoClient | null;
  configured: boolean;

  /* ── DM call actions ── */
  startDmCall: (callId: string, targetUserId: string, callType: 'audio' | 'video', conversationId?: string) => Promise<void>;
  acceptCall: (callId: string) => Promise<void>;
  rejectCall: () => void;

  /* ── Server voice channel actions ── */
  joinVoiceChannel: (callId: string, channelId: string) => Promise<void>;

  /* ── Common actions ── */
  leaveCall: () => Promise<void>;

  /* ── Call state ── */
  inCall: boolean;
  callMode: CallMode;
  callType: 'audio' | 'video';
  /** The target user id (DM calls only) */
  dmTargetUserId: string | null;
  /** The conversation id for the active DM call */
  dmConversationId: string | null;
  voiceChannelId: string | null;
  incomingCall: IncomingCallInfo | null;
  voiceUsers: Record<string, string[]>;
  callState: CallState;
  /** Elapsed seconds since call started */
  callDuration: number;

  /* ── Media state ── */
  participants: CallParticipant[];
  participantCount: number;
  micMuted: boolean;
  camMuted: boolean;
  deafened: boolean;
  screenSharing: boolean;
  toggleMic: () => void;
  toggleCam: () => void;
  toggleDeafen: () => void;
  toggleScreen: () => void;

  /** @internal - the raw SDK Call for advanced use only */
  activeCall: Call | null;
}

const defaultCtx: StreamCtx = {
  client: null,
  configured: false,
  startDmCall: async () => {},
  joinVoiceChannel: async () => {},
  leaveCall: async () => {},
  acceptCall: async () => {},
  rejectCall: () => {},
  inCall: false,
  callMode: 'idle',
  callType: 'audio',
  dmTargetUserId: null,
  dmConversationId: null,
  voiceChannelId: null,
  incomingCall: null,
  voiceUsers: {},
  callState: 'idle',
  callDuration: 0,
  participants: [],
  participantCount: 0,
  micMuted: true,
  camMuted: true,
  deafened: false,
  screenSharing: false,
  toggleMic: () => {},
  toggleCam: () => {},
  toggleDeafen: () => {},
  toggleScreen: () => {},
  activeCall: null,
};

const StreamContext = createContext<StreamCtx>(defaultCtx);
export const useStream = () => useContext(StreamContext);

export const StreamVideoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = useApp();
  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [configured, setConfigured] = useState(false);
  const [activeCall, setActiveCall] = useState<Call | null>(null);
  const [callMode, setCallMode] = useState<CallMode>('idle');
  const [callType, setCallType] = useState<'audio' | 'video'>('audio');
  const [dmTargetUserId, setDmTargetUserId] = useState<string | null>(null);
  const [dmConversationId, setDmConversationId] = useState<string | null>(null);
  const [voiceChannelId, setVoiceChannelId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallInfo | null>(null);
  const [voiceUsers, setVoiceUsers] = useState<Record<string, string[]>>({});
  const voiceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastVoiceSyncKeyRef = useRef<string>('');
  const clientRef = useRef<StreamVideoClient | null>(null);
  const ringtoneCtxRef = useRef<AudioContext | null>(null);

  /* ── Refs to track current state in callbacks (prevents stale closures) ── */
  const activeCallRef = useRef<Call | null>(null);
  const callModeRef = useRef<CallMode>('idle');
  const dmTargetRef = useRef<string | null>(null);
  const voiceChannelRef = useRef<string | null>(null);
  const incomingCallRef = useRef<IncomingCallInfo | null>(null);

  // Keep refs in sync with state
  useEffect(() => { activeCallRef.current = activeCall; }, [activeCall]);
  useEffect(() => { callModeRef.current = callMode; }, [callMode]);
  useEffect(() => { dmTargetRef.current = dmTargetUserId; }, [dmTargetUserId]);
  useEffect(() => { voiceChannelRef.current = voiceChannelId; }, [voiceChannelId]);
  useEffect(() => { incomingCallRef.current = incomingCall; }, [incomingCall]);

  /* ── Call media state ── */
  const [callState, setCallState] = useState<CallState>('idle');
  const [participants, setParticipants] = useState<CallParticipant[]>([]);
  const [micMuted, setMicMuted] = useState(true);
  const [camMuted, setCamMuted] = useState(true);
  const [deafened, setDeafened] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);

  /* ── Call duration timer ── */
  const [callDuration, setCallDuration] = useState(0);
  const durationRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (callState === 'joined') {
      setCallDuration(0);
      durationRef.current = setInterval(() => setCallDuration(d => d + 1), 1000);
    } else {
      if (durationRef.current) clearInterval(durationRef.current);
      durationRef.current = null;
      if (callState === 'idle') setCallDuration(0);
    }
    return () => { if (durationRef.current) clearInterval(durationRef.current); };
  }, [callState]);

  // Safety: ensure ringtone is always stopped once any call is active/joining.
  useEffect(() => {
    if (activeCall || callState === 'joining' || callState === 'joined') {
      stopRingtoneInternal();
    }
  }, [activeCall, callState]);

  /* ── Subscribe to SDK call state ── */
  useEffect(() => {
    if (!activeCall) {
      setCallState('idle');
      setParticipants([]);
      setMicMuted(true);
      setCamMuted(true);
      setScreenSharing(false);
      return;
    }

    const subs: { unsubscribe: () => void }[] = [];

    subs.push(
      activeCall.state.callingState$.subscribe((cs: CallingState) => {
        const map: Record<string, CallState> = {
          [CallingState.IDLE]: 'idle',
          [CallingState.RINGING]: 'ringing',
          [CallingState.JOINING]: 'joining',
          [CallingState.JOINED]: 'joined',
          [CallingState.LEFT]: 'left',
          [CallingState.RECONNECTING]: 'reconnecting',
          [CallingState.MIGRATING]: 'reconnecting',
        };
        setCallState(map[cs] ?? 'idle');
      }),
    );

    subs.push(
      activeCall.state.participants$.subscribe((parts: any[]) => {
        setParticipants(
          parts.map((p) => ({
            userId: p.userId,
            sessionId: p.sessionId || p.userId,
            name: p.name || p.userId || 'User',
            image: p.image,
            isLocal: !!p.isLocalParticipant,
            isSpeaking: !!p.isSpeaking,
            videoStream: p.videoStream || undefined,
            audioStream: p.audioStream || undefined,
            screenShareStream: p.screenShareStream || undefined,
          })),
        );
      }),
    );

    subs.push(
      activeCall.microphone.state.status$.subscribe((status: string | undefined) => {
        setMicMuted(status !== 'enabled');
      }),
    );

    subs.push(
      activeCall.camera.state.status$.subscribe((status: string | undefined) => {
        setCamMuted(status !== 'enabled');
      }),
    );

    subs.push(
      activeCall.screenShare.state.status$.subscribe((status: string | undefined) => {
        setScreenSharing(status === 'enabled');
      }),
    );

    return () => { subs.forEach(s => s.unsubscribe()); };
  }, [activeCall]);

  /* ── Toggle functions ── */
  const toggleMic = useCallback(() => { activeCallRef.current?.microphone.toggle(); }, []);
  const toggleCam = useCallback(() => { activeCallRef.current?.camera.toggle(); }, []);
  const toggleScreen = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call) return;
    try {
      if (call.screenShare.state.status === 'enabled') {
        await call.screenShare.disable();
      } else {
        await call.screenShare.enable();
      }
    } catch (err) {
      console.warn('[Stream] screen share toggle failed:', err);
    }
  }, []);
  const toggleDeafen = useCallback(() => {
    setDeafened(d => {
      const next = !d;
      if (next && activeCallRef.current) activeCallRef.current.microphone.disable();
      return next;
    });
  }, []);

  /* ── Ringtone ── */
  const playRingtone = useCallback(() => {
    try {
      stopRingtoneInternal();
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 440;
      gain.gain.value = 0;
      osc.type = 'sine';
      const now = ctx.currentTime;
      for (let i = 0; i < 30; i++) {
        gain.gain.setValueAtTime(0.12, now + i * 1.0);
        gain.gain.setValueAtTime(0, now + i * 1.0 + 0.4);
      }
      osc.start(now);
      osc.stop(now + 30);
      ringtoneCtxRef.current = ctx;
    } catch { /* autoplay blocked */ }
  }, []);

  const stopRingtoneInternal = () => {
    if (ringtoneCtxRef.current) {
      try { ringtoneCtxRef.current.close(); } catch { /* */ }
      ringtoneCtxRef.current = null;
    }
  };
  const stopRingtone = useCallback(() => stopRingtoneInternal(), []);

  /* ── Helper: reset all call state ── */
  const resetCallState = useCallback(() => {
    setActiveCall(null);
    setCallMode('idle');
    setDmTargetUserId(null);
    setDmConversationId(null);
    setVoiceChannelId(null);
    setDeafened(false);
  }, []);

  /* ── Init / teardown ── */
  useEffect(() => {
    if (!state.isAuthenticated || !state.user) {
      if (clientRef.current) {
        clientRef.current.disconnectUser().catch(() => {});
        clientRef.current = null;
        setClient(null);
        setConfigured(false);
        resetCallState();
      }
      return;
    }

    let cancelled = false;

    const init = async () => {
      try {
        const { configured: isCfg, apiKey, token } = await api.getStreamToken();
        if (cancelled) return;
        if (!isCfg || !apiKey || !token) { setConfigured(false); return; }

        const streamUser: StreamUser = {
          id: state.user!.id,
          name: state.user!.name,
          image: state.user!.avatarUrl || undefined,
        };

        const videoClient = new StreamVideoClient({ apiKey, user: streamUser, token });
        clientRef.current = videoClient;
        setClient(videoClient);
        setConfigured(true);
      } catch (err) {
        console.error('[Stream] init failed:', err);
        setConfigured(false);
      }
    };

    init();

    return () => {
      cancelled = true;
      if (clientRef.current) {
        clientRef.current.disconnectUser().catch(() => {});
        clientRef.current = null;
        setClient(null);
      }
    };
  }, [state.isAuthenticated, state.user?.id, resetCallState]);

  /* ── Socket listeners (use refs to avoid stale closures) ── */
  useEffect(() => {
    const handleIncomingCall = (data: IncomingCallInfo) => {
      if (activeCallRef.current) return; // already in a call
      setIncomingCall(data);
      playRingtone();
      setTimeout(() => {
        setIncomingCall(prev => (prev?.callId === data.callId ? null : prev));
        stopRingtone();
      }, 30000);
    };

    const handleCallAccepted = () => { stopRingtone(); };

    const handleCallRejected = () => {
      stopRingtone();
      const call = activeCallRef.current;
      if (call) {
        call.leave().catch(() => {});
        setActiveCall(null);
        setCallMode('idle');
        setDmTargetUserId(null);
        setDmConversationId(null);
      }
    };

    const handleCallEnded = () => {
      stopRingtone();
      const call = activeCallRef.current;
      if (call) {
        call.leave().catch(() => {});
        setActiveCall(null);
        setCallMode('idle');
        setDmTargetUserId(null);
        setDmConversationId(null);
        setVoiceChannelId(null);
      }
    };

    const handleVoiceChannelUpdate = (data: { channelId: string; userIds: string[] }) => {
      setVoiceUsers(prev => ({ ...prev, [data.channelId]: data.userIds }));
    };

    socketService.on('incomingCall', handleIncomingCall);
    socketService.on('callAccepted', handleCallAccepted);
    socketService.on('callRejected', handleCallRejected);
    socketService.on('callEnded', handleCallEnded);
    socketService.on('voiceChannelUpdate', handleVoiceChannelUpdate);

    return () => {
      socketService.off('incomingCall', handleIncomingCall);
      socketService.off('callAccepted', handleCallAccepted);
      socketService.off('callRejected', handleCallRejected);
      socketService.off('callEnded', handleCallEnded);
      socketService.off('voiceChannelUpdate', handleVoiceChannelUpdate);
    };
  }, [playRingtone, stopRingtone]); // stable deps only — refs handle the rest

  const visibleVoiceChannelIds = useMemo(() => {
    const selectedServerId = state.selectedServerId;
    if (!selectedServerId) return [] as string[];
    return state.channels
      .filter((ch) => ch.kind === 'voice' && ch.serverId === selectedServerId)
      .map((ch) => ch.id);
  }, [state.channels, state.selectedServerId]);

  const syncVoicePresence = useCallback(async (channelIds: string[]) => {
    if (!channelIds.length || !state.isAuthenticated) return;

    const entries: Array<[string, string[] | null]> = await Promise.all(
      channelIds.map(async (channelId) => {
        try {
          const res = await socketService.getVoiceChannelUsers(channelId);
          if (!res || !res.success || !Array.isArray(res.userIds)) return [channelId, null];
          return [channelId, res.userIds as string[]];
        } catch {
          return [channelId, null];
        }
      }),
    );

    setVoiceUsers((prev) => {
      const next = { ...prev };
      for (const [channelId, users] of entries) {
        if (!users) continue;
        next[channelId] = users;
      }
      return next;
    });
  }, [state.isAuthenticated]);

  const scheduleSyncVoicePresence = useCallback((channelIds: string[], delayMs = 180, force = false) => {
    const key = channelIds.join('|');
    if (!force && key === lastVoiceSyncKeyRef.current) return;
    lastVoiceSyncKeyRef.current = key;

    if (voiceSyncTimerRef.current) {
      clearTimeout(voiceSyncTimerRef.current);
    }
    voiceSyncTimerRef.current = setTimeout(() => {
      syncVoicePresence(channelIds);
    }, delayMs);
  }, [syncVoicePresence]);

  // Sync existing joined users whenever the visible voice channel list changes
  useEffect(() => {
    scheduleSyncVoicePresence(visibleVoiceChannelIds);
  }, [visibleVoiceChannelIds, scheduleSyncVoicePresence]);

  useEffect(() => {
    return () => {
      if (voiceSyncTimerRef.current) {
        clearTimeout(voiceSyncTimerRef.current);
      }
    };
  }, []);

  // Re-sync snapshots after websocket reconnects
  useEffect(() => {
    const handleConnect = () => {
      scheduleSyncVoicePresence(visibleVoiceChannelIds, 120, true);
    };

    socketService.on('connect', handleConnect);
    return () => {
      socketService.off('connect', handleConnect);
    };
  }, [visibleVoiceChannelIds, scheduleSyncVoicePresence]);

  /* ── Start DM call (with ringing) ── */
  const startDmCall = useCallback(
    async (callId: string, targetUserId: string, type: 'audio' | 'video', conversationId?: string) => {
      if (!clientRef.current || activeCallRef.current) return; // prevent duplicate calls
      try {
        stopRingtone();
        const call = clientRef.current.call('default', callId);
        await call.join({ create: true });

        // Enable media devices so audio/video actually flows
        try { await call.microphone.enable(); } catch { /* permission denied */ }

        setActiveCall(call);
        setCallMode('dm');
        setCallType(type);
        setDmTargetUserId(targetUserId);
        setDmConversationId(conversationId ?? null);

        socketService.callUser({ targetUserId, callId, callType: type, conversationId });
      } catch (err) {
        console.error('[Stream] failed to start DM call:', err);
      }
    },
    [], // uses refs instead of state deps
  );

  /* ── Join server voice channel (no ringing) ── */
  const joinVoiceChannel = useCallback(
    async (callId: string, channelId: string) => {
      if (!clientRef.current) return;

      // Already in this exact voice channel? Do nothing.
      if (voiceChannelRef.current === channelId && activeCallRef.current) return;

      // Leave current call if any
      const currentCall = activeCallRef.current;
      if (currentCall) {
        try { await currentCall.camera.disable(); } catch { /* camera may already be off */ }
        try { await currentCall.screenShare.disable(); } catch { /* */ }
        try { await currentCall.leave(); } catch { /* */ }
        const currentVoice = voiceChannelRef.current;
        if (currentVoice) socketService.leaveVoiceChannel(currentVoice);
      }

      // Optimistically set state so the UI updates instantly
      setCallMode('server');
      setCallType('audio');
      setDmTargetUserId(null);
      setDmConversationId(null);
      setVoiceChannelId(channelId);
      socketService.joinVoiceChannel(channelId);

      try {
        const call = clientRef.current.call('default', callId);
        // getOrCreate pre-warms the SFU connection before join
        await call.getOrCreate();
        await call.join();

        // Voice channels are audio-only. Force-disable camera/screen share on join.
        try { await call.camera.disable(); } catch { /* permission or already disabled */ }
        try { await call.screenShare.disable(); } catch { /* already disabled */ }

        // Enable microphone for voice channel
        try { await call.microphone.enable(); } catch { /* permission denied */ }

        setCamMuted(true);
        setScreenSharing(false);
        setActiveCall(call);
      } catch (err) {
        console.error('[Stream] failed to join voice channel:', err);
        // Revert optimistic state on failure
        setCallMode('idle');
        setVoiceChannelId(null);
        socketService.leaveVoiceChannel(channelId);
      }
    },
    [], // uses refs instead of state deps
  );

  /* ── Leave ── */
  const leaveCall = useCallback(async () => {
    stopRingtone();
    const call = activeCallRef.current;
    if (call) {
      if (callModeRef.current === 'dm' && dmTargetRef.current) {
        socketService.callEnded({ callId: call.id, targetUserId: dmTargetRef.current });
      }
      try { await call.leave(); } catch { /* */ }
    }
    const vc = voiceChannelRef.current;
    if (vc) socketService.leaveVoiceChannel(vc);
    resetCallState();
  }, [stopRingtone, resetCallState]);

  /* ── Accept incoming DM call ── */
  const acceptCall = useCallback(
    async (callId: string) => {
      const incoming = incomingCallRef.current;
      if (!clientRef.current || !incoming) return;
      try {
        stopRingtone();
        const call = clientRef.current.call('default', callId);
        await call.join();

        // Enable media devices so audio/video actually flows
        try { await call.microphone.enable(); } catch { /* permission denied */ }

        setActiveCall(call);
        setCallMode('dm');
        setCallType(incoming.callType);
        setDmTargetUserId(incoming.caller.id);
        setDmConversationId(incoming.conversationId ?? null);

        socketService.callAccepted({ callId, callerId: incoming.caller.id });
        setIncomingCall(null);
        stopRingtone();
      } catch (err) {
        console.error('[Stream] failed to accept call:', err);
      }
    },
    [stopRingtone], // uses incomingCallRef instead of incomingCall state
  );

  /* ── Reject incoming DM call ── */
  const rejectCall = useCallback(() => {
    const incoming = incomingCallRef.current;
    if (incoming) {
      socketService.callRejected({ callId: incoming.callId, callerId: incoming.caller.id });
      setIncomingCall(null);
      stopRingtone();
    }
  }, [stopRingtone]);

  const value: StreamCtx = useMemo(() => ({
    client,
    configured,
    startDmCall,
    joinVoiceChannel,
    leaveCall,
    acceptCall,
    rejectCall,
    activeCall,
    inCall: !!activeCall,
    callMode,
    callType,
    dmTargetUserId,
    dmConversationId,
    voiceChannelId,
    incomingCall,
    voiceUsers,
    callState,
    callDuration,
    participants,
    participantCount: participants.length,
    micMuted,
    camMuted,
    deafened,
    screenSharing,
    toggleMic,
    toggleCam,
    toggleDeafen,
    toggleScreen,
  }), [
    client, configured, startDmCall, joinVoiceChannel, leaveCall, acceptCall, rejectCall,
    activeCall, callMode, callType, dmTargetUserId, dmConversationId, voiceChannelId, incomingCall, voiceUsers,
    callState, callDuration, participants, micMuted, camMuted, deafened, screenSharing,
    toggleMic, toggleCam, toggleDeafen, toggleScreen,
  ]);

  return <StreamContext.Provider value={value}>{children}</StreamContext.Provider>;
};

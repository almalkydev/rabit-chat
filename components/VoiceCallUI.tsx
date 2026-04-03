/**
 * VoiceCallUI – Complete custom calling system.
 *
 * Two distinct UI modes:
 * 1. DM Call – Full-screen Google Teams–style layout
 *    • Remote participant video occupies most of the screen
 *    • Local user video as a small draggable floating preview (bottom-right)
 *    • Bottom centered control bar (mic, cam, screen share, leave)
 *    • Top bar: call name, duration, participant count
 *    • Dark background, smooth fade-in, speaking glow
 *
 * 2. Server Voice Channel – Discord-style compact dock panel
 *    • 240px vertical panel docked inline (not an overlay)
 *    • Channel name at top, participant avatars, speaking rings
 *    • Mute/deafen icons beside each user
 *    • Bottom controls: mic, deafen, leave
 *    • Persists while user navigates, does not block main UI
 *
 * 3. Incoming DM call ringing modal
 *
 * Built entirely with custom UI – no Stream prebuilt components.
 */
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useStream, type IncomingCallInfo, type CallParticipant } from '../contexts/StreamContext';
import { useApp } from '../contexts/AppContext';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip';
import { Badge } from './ui/badge';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, Phone, Monitor, MonitorOff,
  Users, X, Headphones, HeadphoneOff, WifiOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ═══════════════════════════════════════════════════════════
   SHARED HELPERS
   ═══════════════════════════════════════════════════════════ */

const fmtTime = (s: number) => {
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

/** Render a <video> element wired to a MediaStream */
const VideoTile: React.FC<{
  stream: MediaStream | undefined;
  muted?: boolean;
  mirror?: boolean;
  className?: string;
  objectFit?: 'cover' | 'contain';
}> = ({ stream, muted = false, mirror = false, className, objectFit = 'cover' }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (stream instanceof MediaStream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
    return () => { if (el) el.srcObject = null; };
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn(
        'w-full h-full',
        objectFit === 'cover' ? 'object-cover' : 'object-contain',
        mirror && 'scale-x-[-1]',
        className,
      )}
    />
  );
};

/** Hidden audio element that plays a remote participant's audio stream */
const AudioRenderer: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    el.play().catch(() => {});
    return () => { if (el) el.srcObject = null; };
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline />;
};

const SPEAKING_EDGE_HOLD_MS = 180;

/** Speaking wave bars animation */
const SpeakingWave: React.FC<{ className?: string; size?: 'sm' | 'md' }> = ({ className, size = 'md' }) => {
  const h = size === 'sm' ? 'h-2' : 'h-3';
  const h2 = size === 'sm' ? 'h-2.5' : 'h-3.5';
  const h3 = size === 'sm' ? 'h-1.5' : 'h-2';
  return (
    <div className={cn('flex items-end gap-[2px]', className)}>
      <span className={cn('w-[3px] rounded-full bg-green-400 animate-[speaking_0.35s_ease-in-out_infinite]', h)} />
      <span className={cn('w-[3px] rounded-full bg-green-400 animate-[speaking_0.35s_ease-in-out_infinite_0.08s]', h2)} />
      <span className={cn('w-[3px] rounded-full bg-green-400 animate-[speaking_0.35s_ease-in-out_infinite_0.16s]', h3)} />
    </div>
  );
};

/** Reconnecting overlay */
const ReconnectingOverlay: React.FC = () => (
  <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]">
    <div className="flex flex-col items-center gap-3 px-6 py-5 rounded-2xl bg-slate-900/90 border border-white/10 shadow-2xl">
      <WifiOff className="size-8 text-amber-400 animate-pulse" />
      <span className="text-sm font-semibold text-white">Reconnecting…</span>
      <div className="size-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
    </div>
  </div>
);


/* ═══════════════════════════════════════════════════════════
   1. DM FULL-SCREEN CALL LAYOUT (Google Teams Style)
   ═══════════════════════════════════════════════════════════ */

/** Draggable local video preview (PiP) */
const DraggableLocalVideo: React.FC<{
  participant: CallParticipant | undefined;
  camMuted: boolean;
  isSpeaking: boolean;
}> = ({ participant, camMuted, isSpeaking }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  // Default to bottom-right
  useEffect(() => {
    setPos({ x: window.innerWidth - 220, y: window.innerHeight - 200 });
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setDragging(true);
    el.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const x = Math.max(8, Math.min(window.innerWidth - 208, e.clientX - dragOffset.current.x));
    const y = Math.max(8, Math.min(window.innerHeight - 160, e.clientY - dragOffset.current.y));
    setPos({ x, y });
  }, [dragging]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    setDragging(false);
    containerRef.current?.releasePointerCapture(e.pointerId);
  }, []);

  if (!participant) return null;

  const initials = participant.name.slice(0, 2).toUpperCase();

  return (
    <div
      ref={containerRef}
      className={cn(
        'fixed z-[310] w-[200px] h-[150px] rounded-2xl overflow-hidden shadow-2xl border-2 transition-shadow duration-100 select-none',
        dragging ? 'cursor-grabbing shadow-black/50 border-white/30' : 'cursor-grab border-white/10 hover:border-white/20',
        isSpeaking && 'border-green-500/60 shadow-green-500/20',
      )}
      style={{ left: pos.x, top: pos.y }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {!camMuted && participant.videoStream ? (
        <VideoTile stream={participant.videoStream} muted mirror className="absolute inset-0" />
      ) : (
        <div className="absolute inset-0 bg-muted flex items-center justify-center">
          <Avatar className="size-14">
            {participant.image && <AvatarImage src={participant.image} />}
            <AvatarFallback className="text-lg font-bold bg-muted text-foreground">{initials}</AvatarFallback>
          </Avatar>
        </div>
      )}
      {/* Label */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/80 to-transparent px-3 py-1.5 flex items-center gap-1.5">
        {isSpeaking && <SpeakingWave size="sm" />}
        <span className="text-[10px] text-white/90 font-medium">You</span>
      </div>
    </div>
  );
};

/** Full-screen DM call top bar */
const DmCallTopBar: React.FC<{
  callName: string;
  callDuration: number;
  participantCount: number;
  callState: string;
  isScreenSharing?: boolean;
}> = ({ callName, callDuration, participantCount, callState, isScreenSharing }) => (
  <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-background/80 to-transparent backdrop-blur-sm">
    <div className="flex items-center gap-3">
      <div className={cn('size-2.5 rounded-full', callState === 'joined' ? 'bg-green-500 animate-pulse' : 'bg-amber-400 animate-pulse')} />
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-foreground">{callName}</h2>
          {isScreenSharing && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-red-600 text-white leading-none animate-pulse">
              LIVE
            </span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground font-mono tabular-nums">
          {callState === 'joined' ? fmtTime(callDuration) : callState === 'joining' ? 'Connecting...' : 'Calling...'}
        </p>
      </div>
    </div>
    <Badge className="gap-1.5 rounded-full px-3 py-1 bg-muted text-muted-foreground border-0 font-medium text-xs">
      <Users className="size-3.5" />
      <span>{participantCount}</span>
    </Badge>
  </div>
);

/** Full-screen DM call bottom control bar */
const DmCallControlBar: React.FC<{
  onLeave: () => void;
}> = ({ onLeave }) => {
  const { micMuted, camMuted, deafened, screenSharing, toggleMic, toggleCam, toggleDeafen, toggleScreen } = useStream();

  const controls = [
    { key: 'mic', active: !micMuted, icon: micMuted ? MicOff : Mic, toggle: toggleMic, tip: micMuted ? 'Unmute' : 'Mute', danger: micMuted },
    { key: 'cam', active: !camMuted, icon: camMuted ? VideoOff : Video, toggle: toggleCam, tip: camMuted ? 'Camera On' : 'Camera Off', danger: false },
    { key: 'deaf', active: !deafened, icon: deafened ? HeadphoneOff : Headphones, toggle: toggleDeafen, tip: deafened ? 'Undeafen' : 'Deafen', danger: deafened },
    { key: 'screen', active: screenSharing, icon: screenSharing ? MonitorOff : Monitor, toggle: toggleScreen, tip: screenSharing ? 'Stop Sharing' : 'Share Screen', danger: false },
  ];

  return (
    <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center gap-4 py-6 bg-gradient-to-t from-background/80 to-transparent backdrop-blur-sm">
      {controls.map(({ key, active, icon: Icon, toggle, tip, danger }) => (
        <Tooltip key={key}>
          <TooltipTrigger asChild>
            <button
              onClick={toggle}
              className={cn(
                'size-11 rounded-full flex items-center justify-center transition-all duration-100 hover:scale-105 active:scale-95 border',
                danger
                  ? 'bg-destructive text-destructive-foreground border-destructive shadow-lg shadow-destructive/30'
                  : active
                    ? 'bg-card text-foreground border-border hover:bg-card/90'
                    : 'bg-card/70 text-muted-foreground border-border hover:bg-card hover:text-foreground',
              )}
            >
              <Icon className="size-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">{tip}</TooltipContent>
        </Tooltip>
      ))}
      {/* Leave / Hang up */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onLeave}
            className="size-11 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all duration-100 shadow-lg shadow-red-600/40 hover:scale-105 active:scale-95 ml-3"
          >
            <PhoneOff className="size-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">Leave Call</TooltipContent>
      </Tooltip>
    </div>
  );
};

/** Discord-style DM call dock (chat remains visible) */
const DmDiscordCallDock: React.FC<{
  onLeave: () => void;
  callName: string;
}> = ({ onLeave, callName }) => {
  const {
    callState, callDuration, callType, participants, participantCount,
    micMuted, camMuted, deafened, screenSharing,
    toggleMic, toggleCam, toggleDeafen, toggleScreen,
  } = useStream();

  const remoteParticipants = useMemo(() => participants.filter(p => !p.isLocal), [participants]);
  const mainRemote = remoteParticipants[0];
  const [speakingUntil, setSpeakingUntil] = useState<Record<string, number>>({});
  const [speakingNow, setSpeakingNow] = useState(Date.now());

  useEffect(() => {
    const now = Date.now();
    setSpeakingUntil((prev) => {
      const next = { ...prev };

      for (const p of participants) {
        if (p.isSpeaking) {
          next[p.sessionId] = now + SPEAKING_EDGE_HOLD_MS;
        } else if ((next[p.sessionId] ?? 0) < now) {
          delete next[p.sessionId];
        }
      }

      const activeSessionIds = new Set(participants.map((p) => p.sessionId));
      for (const sessionId of Object.keys(next)) {
        if (!activeSessionIds.has(sessionId) || next[sessionId] < now - 1000) {
          delete next[sessionId];
        }
      }

      return next;
    });
  }, [participants]);

  useEffect(() => {
    const timer = setInterval(() => setSpeakingNow(Date.now()), 60);
    return () => clearInterval(timer);
  }, []);

  const isParticipantSpeaking = useCallback((p?: CallParticipant) => {
    if (!p) return false;
    if (p.isSpeaking) return true;
    return (speakingUntil[p.sessionId] ?? 0) > speakingNow;
  }, [speakingUntil, speakingNow]);

  const allParticipants = useMemo(() => {
    const local = participants.find((p) => p.isLocal);
    if (!local) return participants;
    const others = participants.filter((p) => !p.isLocal);
    return [local, ...others];
  }, [participants]);

  const mainStream = mainRemote?.videoStream;
  const mainHasVideo = !!mainStream;
  const mainInitials = mainRemote?.name?.slice(0, 2).toUpperCase() || '??';
  const mainIsSpeaking = isParticipantSpeaking(mainRemote);

  return (
    <div className="fixed top-3 right-3 z-[300] w-[340px] rounded-xl border border-border bg-card/95 shadow-2xl backdrop-blur-sm overflow-hidden animate-[call-scale-in_0.18s_ease-out]">
      {/* Reconnecting overlay */}
      {callState === 'reconnecting' && <ReconnectingOverlay />}

      {/* Hidden audio renderers for remote participants */}
      <>
        {remoteParticipants.filter(p => p.audioStream).map(p => (
          <AudioRenderer key={`audio-${p.sessionId}`} stream={p.audioStream!} />
        ))}
      </>

      {/* Header */}
      <div className="px-3 py-2 border-b border-border bg-card">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', callState === 'joined' ? 'bg-green-500 animate-pulse' : 'bg-amber-400 animate-pulse')} />
              <p className="text-xs font-semibold truncate">{callName}</p>
            </div>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {callState === 'joined' ? fmtTime(callDuration) : callState === 'joining' ? 'Connecting...' : 'Calling...'}
            </p>
          </div>
          <Badge className="h-5 px-1.5 text-[10px] gap-1 rounded-full">
            <Users className="size-3" />
            <span>{participantCount}</span>
          </Badge>
        </div>
      </div>

      {/* Stage */}
      <div className="p-3 border-b border-border bg-background/30">
        <div className={cn(
          'relative h-28 rounded-lg overflow-hidden border border-border bg-muted/50 flex items-center justify-center transition-all duration-100',
          mainIsSpeaking && 'ring-2 ring-green-500/60',
        )}>
          {mainHasVideo && mainRemote?.videoStream ? (
            <VideoTile stream={mainRemote.videoStream} objectFit="cover" className="absolute inset-0" />
          ) : (
            <>
              <Avatar className={cn('size-16 ring-2 transition-all duration-100', mainIsSpeaking ? 'ring-green-500' : 'ring-border')}>
                {mainRemote?.image && <AvatarImage src={mainRemote.image} className="object-cover" />}
                <AvatarFallback className="text-xl font-bold bg-muted text-foreground">{mainInitials}</AvatarFallback>
              </Avatar>
              <div className="absolute bottom-2 left-0 right-0 text-center">
                <p className="text-[11px] font-medium">{mainRemote?.name || 'Waiting...'}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Connected users (Discord-style list at top-right call panel) */}
      <div className="px-3 py-2 border-b border-border max-h-28 overflow-y-auto bg-card/70">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1.5">Connected</p>
        <div className="space-y-1">
          {allParticipants.map((p) => {
            const speaking = isParticipantSpeaking(p);
            const initials = p.name.slice(0, 2).toUpperCase();
            return (
              <div key={p.sessionId} className="flex items-center gap-2 text-xs">
                <Avatar className={cn('size-6 ring-2 transition-all duration-100', speaking ? 'ring-green-500' : 'ring-transparent')}>
                  {p.image && <AvatarImage src={p.image} className="object-cover" />}
                  <AvatarFallback className="text-[10px] font-bold">{initials}</AvatarFallback>
                </Avatar>
                <span className={cn('truncate flex-1', speaking && 'text-green-400')}>{p.isLocal ? 'You' : p.name}</span>
                {speaking && <SpeakingWave size="sm" />}
                {!p.audioStream && <MicOff className="size-3 text-muted-foreground" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="px-3 py-2 bg-card">
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={toggleMic}
            className={cn('size-9 rounded-full border flex items-center justify-center transition-all duration-100', micMuted ? 'bg-destructive text-destructive-foreground border-destructive' : 'bg-background hover:bg-muted border-border')}
            title={micMuted ? 'Unmute' : 'Mute'}
          >
            {micMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </button>
          <button
            onClick={toggleCam}
            className={cn('size-9 rounded-full border flex items-center justify-center transition-all duration-100', camMuted ? 'bg-muted/60 text-muted-foreground border-border' : 'bg-background hover:bg-muted border-border')}
            title={camMuted ? 'Camera On' : 'Camera Off'}
          >
            {camMuted ? <VideoOff className="size-4" /> : <Video className="size-4" />}
          </button>
          <button
            onClick={toggleDeafen}
            className={cn('size-9 rounded-full border flex items-center justify-center transition-all duration-100', deafened ? 'bg-destructive text-destructive-foreground border-destructive' : 'bg-background hover:bg-muted border-border')}
            title={deafened ? 'Undeafen' : 'Deafen'}
          >
            {deafened ? <HeadphoneOff className="size-4" /> : <Headphones className="size-4" />}
          </button>
          {callType === 'video' && (
            <button
              onClick={toggleScreen}
              className={cn('size-9 rounded-full border flex items-center justify-center transition-all duration-100', screenSharing ? 'bg-green-600 text-white border-green-600' : 'bg-background hover:bg-muted border-border')}
              title={screenSharing ? 'Stop Sharing' : 'Share Screen'}
            >
              {screenSharing ? <MonitorOff className="size-4" /> : <Monitor className="size-4" />}
            </button>
          )}
          <button
            onClick={onLeave}
            className="size-9 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all duration-100"
            title="Leave Call"
          >
            <PhoneOff className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
};


/* ═══════════════════════════════════════════════════════════
   3. INCOMING DM CALL MODAL (Ringing)
   ═══════════════════════════════════════════════════════════ */

const IncomingCallModal: React.FC<{
  info: IncomingCallInfo;
  onAccept: () => void;
  onReject: () => void;
}> = ({ info, onAccept, onReject }) => (
  <div className="fixed inset-0 z-[400] flex items-center justify-center animate-[fade-in_0.2s_ease-out]">
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onReject} />
    <div className="relative z-10 w-80 rounded-2xl bg-card border border-border shadow-2xl overflow-hidden animate-[call-scale-in_0.3s_ease-out]">
      {/* Animated ring pulse behind avatar */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[35%] left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="size-28 rounded-full bg-green-500/10 animate-[call-ring-pulse_2s_ease-out_infinite]" />
        </div>
      </div>

      <div className="relative flex flex-col items-center px-6 pt-10 pb-8 gap-5">
        {/* Caller avatar */}
        <div className="relative">
          <Avatar className="size-24 ring-4 ring-green-500/30 shadow-xl shadow-green-500/10">
            {info.caller.avatarUrl && <AvatarImage src={info.caller.avatarUrl} className="object-cover" />}
            <AvatarFallback
              className="text-2xl font-bold"
              style={{ backgroundColor: info.caller.avatarColor, color: info.caller.textColor }}
            >
              {info.caller.avatarInitials}
            </AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-1 -right-1 size-7 rounded-full bg-green-500 flex items-center justify-center ring-2 ring-card shadow-lg">
            {info.callType === 'video' ? <Video className="size-3.5 text-white" /> : <Phone className="size-3.5 text-white" />}
          </div>
        </div>

        {/* Caller info */}
        <div className="text-center">
          <h3 className="text-lg font-bold text-foreground">{info.caller.name}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Incoming {info.callType === 'video' ? 'Video' : 'Voice'} Call…
          </p>
        </div>
--
        {/* Accept / Reject */}
        <div className="flex items-center gap-10 pt-3">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onReject(); }}
              className="size-14 rounded-full bg-red-500 hover:bg-red-400 hover:scale-110 transition-all duration-200 flex items-center justify-center text-white shadow-lg shadow-red-500/30 active:scale-95"
            >
              <X className="size-6" />
            </button>
            <span className="text-[10px] text-muted-foreground font-medium">Decline</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onAccept(); }}
              className="size-14 rounded-full bg-green-500 hover:bg-green-400 hover:scale-110 transition-all duration-200 flex items-center justify-center text-white shadow-lg shadow-green-500/30 animate-[call-ring-bounce_2s_ease-in-out_infinite] active:scale-95"
            >
              <Phone className="size-6" />
            </button>
            <span className="text-[10px] text-muted-foreground font-medium">Accept</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);


/* ═══════════════════════════════════════════════════════════
   MAIN EXPORT – Orchestrator
   ═══════════════════════════════════════════════════════════ */

const VoiceCallUI: React.FC = () => {
  const {
    inCall, leaveCall, incomingCall, acceptCall, rejectCall,
    callMode, callType, voiceChannelId, dmConversationId, dmTargetUserId,
    participants,
  } = useStream();
  const { state } = useApp();

  const handleLeave = useCallback(async () => {
    await leaveCall();
  }, [leaveCall]);

  const handleAccept = useCallback(async () => {
    if (incomingCall) await acceptCall(incomingCall.callId);
  }, [incomingCall, acceptCall]);

  const handleReject = useCallback(() => { rejectCall(); }, [rejectCall]);

  /* Resolve DM call display name */
  const dmCallName = useMemo(() => {
    if (callMode !== 'dm') return '';
    // Find the remote participant's name, or fall back to conversation info
    const remote = participants.find(p => !p.isLocal);
    if (remote?.name) return remote.name;
    // Look up from conversations
    const conv = state.conversations?.find((c: any) => c.id === dmConversationId);
    if (conv) {
      const other = conv.participants?.find((p: any) => p.id !== state.user?.id);
      if (other?.name) return other.name;
    }
    return 'Call';
  }, [callMode, participants, state.conversations, dmConversationId, state.user?.id]);

  /* Resolve server voice channel name */
  const voiceChannelName = useMemo(() => {
    if (!voiceChannelId) return undefined;
    return state.myChannels?.find((ch: any) => ch.id === voiceChannelId)?.name;
  }, [voiceChannelId, state.myChannels]);

  return (
    <>
      {/* ── Incoming DM call ringing modal ── */}
      {incomingCall && !inCall && (
        <IncomingCallModal info={incomingCall} onAccept={handleAccept} onReject={handleReject} />
      )}

      {/* ── DM Discord-style dock call (chat stays visible) ── */}
      {inCall && callMode === 'dm' && (
        <DmDiscordCallDock onLeave={handleLeave} callName={dmCallName} />
      )}

      {/* ── Hidden audio renderers for server voice calls ── */}
      {inCall && callMode === 'server' && participants
        .filter(p => !p.isLocal && p.audioStream)
        .map(p => <AudioRenderer key={`srv-audio-${p.sessionId}`} stream={p.audioStream!} />)
      }
    </>
  );
};

export default VoiceCallUI;

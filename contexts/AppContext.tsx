import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { useToast } from '../components/ToastNotification';
import type {
  User,
  Message,
  Reaction,
  ConversationPreview,
  Channel,
  ActiveView,
  Notification,
  Server,
  Friendship,
} from '../types';

/* Re-export types for convenience */
export type {
  User,
  Message,
  Reaction,
  ConversationPreview,
  Channel,
  ActiveView,
  Notification,
  Server,
  Friendship,
};

/* ═══════════════════════════ State ═══════════════════════════ */

interface AppState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  /* Channels */
  channelsLoading: boolean;
  channels: Channel[];
  myChannels: Channel[];
  servers: Server[];

  /* DMs */
  conversations: ConversationPreview[];

  /* Active view */
  activeView: ActiveView;
  messages: Message[];

  /* Thread panel */
  threadParentId: string | null;
  threadMessages: Message[];
  threadParent: Message | null;

  /* Group (server) selection */
  selectedServerId: string | null;
  detailsPanelOpen: boolean;
  serverSettingsOpen: boolean;

  /* Misc */
  searchQuery: string;
  notifications: Notification[];
  unreadMap: Record<string, number>;
  onlineUsers: string[];
  userStatuses: Record<string, 'online' | 'idle' | 'offline'>;
  typingUsers: Record<string, string>; // key = channelId or convId

  /* Friends & Blocking */
  friends: Friendship[];
  incomingRequests: Friendship[];
  outgoingRequests: Friendship[];
  blockedUsers: Friendship[];

  messagesLoading: boolean;
  error: string | null;
}

const initialState: AppState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  messagesLoading: false,
  channelsLoading: false,
  channels: [],
  myChannels: [],
  servers: [],
  conversations: [],
  activeView: null,
  messages: [],
  selectedServerId: null,
  detailsPanelOpen: false,
  serverSettingsOpen: false,
  threadParentId: null,
  threadMessages: [],
  threadParent: null,
  searchQuery: '',
  notifications: [],
  unreadMap: {},
  onlineUsers: [],
  userStatuses: {},
  typingUsers: {},
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  blockedUsers: [],
  error: null,
};

/* ═══════════════════════════ Actions ═══════════════════════════ */

type Action =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_CHANNELS_LOADING'; payload: boolean }
  | { type: 'SET_AUTH'; payload: { user: User; token: string } }
  | { type: 'LOGOUT' }
  | { type: 'SET_CHANNELS'; payload: Channel[] }
  | { type: 'SET_MY_CHANNELS'; payload: Channel[] }
  | { type: 'SET_SERVERS'; payload: Server[] }
  | { type: 'ADD_CHANNEL'; payload: Channel }
  | { type: 'SET_CONVERSATIONS'; payload: ConversationPreview[] }
  | { type: 'UPDATE_CONVERSATION'; payload: ConversationPreview }
  | { type: 'SET_ACTIVE_VIEW'; payload: ActiveView }
  | { type: 'SET_MESSAGES'; payload: Message[] }
  | { type: 'SET_MESSAGES_LOADING'; payload: boolean }
  | { type: 'ADD_MESSAGE'; payload: Message }
  | { type: 'UPDATE_MESSAGE'; payload: Message }
  | { type: 'REMOVE_MESSAGE'; payload: string }
  | { type: 'SET_THREAD'; payload: { parent: Message; replies: Message[] } }
  | { type: 'ADD_THREAD_REPLY'; payload: { parentId: string; message: Message } }
  | { type: 'CLOSE_THREAD' }
  | { type: 'SET_SEARCH_QUERY'; payload: string }
  | { type: 'SET_NOTIFICATIONS'; payload: Notification[] }
  | { type: 'ADD_NOTIFICATION'; payload: Notification }
  | { type: 'SET_UNREAD_MAP'; payload: Record<string, number> }
  | { type: 'UPDATE_UNREAD_SCOPE'; payload: { scopeType: 'conversation' | 'channel'; scopeId: string; count: number } }
  | { type: 'SET_USER_ONLINE'; payload: string }
  | { type: 'SET_USER_OFFLINE'; payload: string }
  | { type: 'SET_USER_STATUS'; payload: { userId: string; status: 'online' | 'idle' | 'offline' } }
  | { type: 'SET_TYPING'; payload: { key: string; userName: string } }
  | { type: 'CLEAR_TYPING'; payload: string }
  | { type: 'ADD_REACTION'; payload: { messageId: string; reaction: Reaction } }
  | { type: 'REMOVE_REACTION'; payload: { messageId: string; userId: string; emoji: string } }
  | { type: 'SELECT_SERVER'; payload: string | null }
  | { type: 'TOGGLE_DETAILS_PANEL'; payload?: boolean }
  | { type: 'SET_SERVER_SETTINGS_OPEN'; payload: boolean }
  | { type: 'SET_FRIENDS'; payload: Friendship[] }
  | { type: 'SET_INCOMING_REQUESTS'; payload: Friendship[] }
  | { type: 'SET_OUTGOING_REQUESTS'; payload: Friendship[] }
  | { type: 'SET_BLOCKED_USERS'; payload: Friendship[] }
  | { type: 'ADD_FRIEND'; payload: Friendship }
  | { type: 'REMOVE_FRIEND'; payload: string }
  | { type: 'ADD_INCOMING_REQUEST'; payload: Friendship }
  | { type: 'REMOVE_INCOMING_REQUEST'; payload: string }
  | { type: 'ADD_OUTGOING_REQUEST'; payload: Friendship }
  | { type: 'REMOVE_OUTGOING_REQUEST'; payload: string }
  | { type: 'ADD_BLOCKED'; payload: Friendship }
  | { type: 'REMOVE_BLOCKED'; payload: string }
  | { type: 'UPDATE_USER_PROFILE'; payload: { userId: string; fields: Partial<User> } }
  | { type: 'SET_ERROR'; payload: string | null };

/** Patch all occurrences of a user's profile data in messages (sender, pinnedBy, replyTo.sender, reactions.user) */
function patchUserInMessages(messages: Message[], userId: string, fields: Partial<User>): Message[] {
  let changed = false;
  const result = messages.map((m) => {
    let msg = m;
    if (msg.sender && msg.senderId === userId) {
      msg = { ...msg, sender: { ...msg.sender, ...fields } };
      changed = true;
    }
    if (msg.pinnedBy && msg.pinnedById === userId) {
      msg = { ...msg, pinnedBy: { ...msg.pinnedBy, ...fields } };
      changed = true;
    }
    if (msg.replyTo?.sender && msg.replyTo.senderId === userId) {
      msg = { ...msg, replyTo: { ...msg.replyTo, sender: { ...msg.replyTo.sender, ...fields } } };
      changed = true;
    }
    if (msg.reactions?.length) {
      const newReactions = msg.reactions.map((r) =>
        r.user && r.userId === userId ? { ...r, user: { ...r.user, ...fields } } : r,
      );
      if (newReactions !== msg.reactions) {
        msg = { ...msg, reactions: newReactions };
        changed = true;
      }
    }
    return msg;
  });
  return changed ? result : messages;
}

/** Patch user data inside conversation participants */
function patchUserInConversations(convs: ConversationPreview[], userId: string, fields: Partial<User>): ConversationPreview[] {
  let changed = false;
  const result = convs.map((c) => {
    if (!c.participants?.length) return c;
    const hasUser = c.participants.some((p: any) => p.id === userId);
    if (!hasUser) return c;
    changed = true;
    return {
      ...c,
      participants: c.participants.map((p: any) =>
        p.id === userId ? { ...p, ...fields } : p,
      ),
    };
  });
  return changed ? result : convs;
}

function addReactionToMessages(messages: Message[], messageId: string, reaction: Reaction): Message[] {
  return messages.map((m) => {
    if (m.id !== messageId) return m;
    const existing = m.reactions?.find(
      (r) => r.userId === reaction.userId && r.emoji === reaction.emoji,
    );
    if (existing) return m;
    return { ...m, reactions: [...(m.reactions || []), reaction] };
  });
}

function removeReactionFromMessages(messages: Message[], messageId: string, userId: string, emoji: string): Message[] {
  return messages.map((m) => {
    if (m.id !== messageId) return m;
    return {
      ...m,
      reactions: (m.reactions || []).filter(
        (r) => !(r.userId === userId && r.emoji === emoji),
      ),
    };
  });
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };

    case 'SET_CHANNELS_LOADING':
      return { ...state, channelsLoading: action.payload };

    case 'SET_AUTH':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };

    case 'LOGOUT':
      return { ...initialState, isLoading: false };

    case 'SET_CHANNELS':
      return { ...state, channels: action.payload };

    case 'SET_MY_CHANNELS':
      return { ...state, myChannels: action.payload };

    case 'SET_SERVERS':
      return { ...state, servers: action.payload };

    case 'ADD_CHANNEL': {
      const exists = state.myChannels.find((c) => c.id === action.payload.id);
      return {
        ...state,
        myChannels: exists ? state.myChannels : [...state.myChannels, action.payload],
        channels: state.channels.find((c) => c.id === action.payload.id)
          ? state.channels
          : [...state.channels, action.payload],
      };
    }

    case 'SET_CONVERSATIONS':
      return { ...state, conversations: action.payload };

    case 'UPDATE_CONVERSATION': {
      let list = state.conversations.map((c) =>
        c.id === action.payload.id ? action.payload : c,
      );
      if (!list.find((c) => c.id === action.payload.id)) {
        list = [action.payload, ...list];
      }
      list.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
      return { ...state, conversations: list };
    }

    case 'SET_ACTIVE_VIEW': {
      const viewType = action.payload?.type;
      return {
        ...state,
        activeView: action.payload,
        messages: [],
        messagesLoading: viewType === 'channel' || viewType === 'dm',
        threadParentId: null,
        threadMessages: [],
        threadParent: null,
      };
    }

    case 'SET_MESSAGES':
      return { ...state, messages: action.payload, messagesLoading: false };

    case 'SET_MESSAGES_LOADING':
      return { ...state, messagesLoading: action.payload };

    case 'ADD_MESSAGE':
      if (state.messages.some((m) => m.id === action.payload.id)) return state;
      return { ...state, messages: [...state.messages, action.payload] };

    case 'UPDATE_MESSAGE':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.payload.id ? action.payload : m,
        ),
      };

    case 'REMOVE_MESSAGE':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.payload ? { ...m, deleted: true, text: undefined } : m,
        ),
      };

    case 'SET_THREAD':
      return {
        ...state,
        threadParentId: action.payload.parent.id,
        threadParent: action.payload.parent,
        threadMessages: action.payload.replies,
      };

    case 'ADD_THREAD_REPLY':
      if (state.threadParentId !== action.payload.parentId) return state;
      if (state.threadMessages.some((m) => m.id === action.payload.message.id)) return state;
      return {
        ...state,
        threadMessages: [...state.threadMessages, action.payload.message],
        messages: state.messages.map((m) =>
          m.id === action.payload.parentId
            ? { ...m, replyCount: (m.replyCount || 0) + 1 }
            : m,
        ),
      };

    case 'CLOSE_THREAD':
      return {
        ...state,
        threadParentId: null,
        threadMessages: [],
        threadParent: null,
      };

    case 'SET_SEARCH_QUERY':
      return { ...state, searchQuery: action.payload };

    case 'SET_NOTIFICATIONS':
      return { ...state, notifications: action.payload };

    case 'ADD_NOTIFICATION':
      return { ...state, notifications: [action.payload, ...state.notifications] };

    case 'SET_UNREAD_MAP': {
      const map = { ...action.payload };
      // If user is currently viewing a channel/DM, zero out its unread count
      // to prevent stale server maps from re-showing a badge
      const av = state.activeView;
      if (av?.type === 'channel' && av.id) map[`channel:${av.id}`] = 0;
      if (av?.type === 'dm' && av.id) map[`conversation:${av.id}`] = 0;
      return { ...state, unreadMap: map };
    }

    case 'UPDATE_UNREAD_SCOPE':
      return {
        ...state,
        unreadMap: {
          ...state.unreadMap,
          [`${action.payload.scopeType}:${action.payload.scopeId}`]: action.payload.count,
        },
      };

    case 'SET_USER_ONLINE':
      if (state.onlineUsers.includes(action.payload)) return state;
      return {
        ...state,
        onlineUsers: [...state.onlineUsers, action.payload],
        userStatuses: { ...state.userStatuses, [action.payload]: 'online' },
        user: state.user?.id === action.payload ? { ...state.user, status: 'online' } : state.user,
      };

    case 'SET_USER_OFFLINE':
      return {
        ...state,
        onlineUsers: state.onlineUsers.filter((id) => id !== action.payload),
        userStatuses: { ...state.userStatuses, [action.payload]: 'offline' },
        user: state.user?.id === action.payload ? { ...state.user, status: 'offline' } : state.user,
      };

    case 'SET_USER_STATUS': {
      const { userId, status } = action.payload;
      const newOnline = status === 'online'
        ? (state.onlineUsers.includes(userId) ? state.onlineUsers : [...state.onlineUsers, userId])
        : status === 'offline'
          ? state.onlineUsers.filter((id) => id !== userId)
          : state.onlineUsers; // idle keeps them in onlineUsers
      return {
        ...state,
        onlineUsers: newOnline,
        userStatuses: { ...state.userStatuses, [userId]: status },
        user: state.user?.id === userId ? { ...state.user, status } : state.user,
      };
    }

    case 'SET_TYPING':
      return {
        ...state,
        typingUsers: {
          ...state.typingUsers,
          [action.payload.key]: action.payload.userName,
        },
      };

    case 'CLEAR_TYPING': {
      const { [action.payload]: _, ...rest } = state.typingUsers;
      return { ...state, typingUsers: rest };
    }

    case 'ADD_REACTION':
      return {
        ...state,
        messages: addReactionToMessages(state.messages, action.payload.messageId, action.payload.reaction),
        threadMessages: addReactionToMessages(state.threadMessages, action.payload.messageId, action.payload.reaction),
      };

    case 'REMOVE_REACTION':
      return {
        ...state,
        messages: removeReactionFromMessages(state.messages, action.payload.messageId, action.payload.userId, action.payload.emoji),
        threadMessages: removeReactionFromMessages(state.threadMessages, action.payload.messageId, action.payload.userId, action.payload.emoji),
      };

    case 'SELECT_SERVER':
      return {
        ...state,
        selectedServerId: action.payload,
        // When switching servers, reset active view and open details panel for servers
        activeView: action.payload === null
          ? { type: 'friends' as const }
          : state.selectedServerId !== action.payload ? null : state.activeView,
        detailsPanelOpen: action.payload !== null ? true : false,
      };

    case 'TOGGLE_DETAILS_PANEL':
      return { ...state, detailsPanelOpen: action.payload ?? !state.detailsPanelOpen };

    case 'SET_SERVER_SETTINGS_OPEN':
      return { ...state, serverSettingsOpen: action.payload };

    /* ── Friends & Block ── */
    case 'SET_FRIENDS':
      return { ...state, friends: action.payload };

    case 'SET_INCOMING_REQUESTS':
      return { ...state, incomingRequests: action.payload };

    case 'SET_OUTGOING_REQUESTS':
      return { ...state, outgoingRequests: action.payload };

    case 'SET_BLOCKED_USERS':
      return { ...state, blockedUsers: action.payload };

    case 'ADD_FRIEND': {
      const exists = state.friends.some((f) => f.id === action.payload.id);
      return {
        ...state,
        friends: exists ? state.friends : [action.payload, ...state.friends],
        // Remove from pending lists if there
        incomingRequests: state.incomingRequests.filter((r) => r.id !== action.payload.id),
        outgoingRequests: state.outgoingRequests.filter((r) => r.id !== action.payload.id),
      };
    }

    case 'REMOVE_FRIEND':
      return {
        ...state,
        friends: state.friends.filter((f) => {
          const otherId = f.requesterId === state.user?.id ? f.addresseeId : f.requesterId;
          return otherId !== action.payload;
        }),
      };

    case 'ADD_INCOMING_REQUEST': {
      const exists = state.incomingRequests.some((r) => r.id === action.payload.id);
      return {
        ...state,
        incomingRequests: exists ? state.incomingRequests : [action.payload, ...state.incomingRequests],
      };
    }

    case 'REMOVE_INCOMING_REQUEST':
      return {
        ...state,
        incomingRequests: state.incomingRequests.filter((r) => r.id !== action.payload),
      };

    case 'ADD_OUTGOING_REQUEST': {
      const exists = state.outgoingRequests.some((r) => r.id === action.payload.id);
      return {
        ...state,
        outgoingRequests: exists ? state.outgoingRequests : [action.payload, ...state.outgoingRequests],
      };
    }

    case 'REMOVE_OUTGOING_REQUEST':
      return {
        ...state,
        outgoingRequests: state.outgoingRequests.filter((r) => r.id !== action.payload),
      };

    case 'ADD_BLOCKED': {
      const exists = state.blockedUsers.some((b) => b.id === action.payload.id);
      return {
        ...state,
        blockedUsers: exists ? state.blockedUsers : [action.payload, ...state.blockedUsers],
      };
    }

    case 'REMOVE_BLOCKED':
      return {
        ...state,
        // The current user is always the requester for blocks they created
        blockedUsers: state.blockedUsers.filter((b) => b.addresseeId !== action.payload),
      };

    case 'UPDATE_USER_PROFILE': {
      const { userId, fields } = action.payload;
      const newState: Partial<AppState> = {};

      // Update the logged-in user object if it's their own profile
      if (state.user && state.user.id === userId) {
        newState.user = { ...state.user, ...fields };
      }

      // Patch sender data embedded in messages + thread messages
      const patchedMessages = patchUserInMessages(state.messages, userId, fields);
      if (patchedMessages !== state.messages) newState.messages = patchedMessages;

      const patchedThread = patchUserInMessages(state.threadMessages, userId, fields);
      if (patchedThread !== state.threadMessages) newState.threadMessages = patchedThread;

      if (state.threadParent?.senderId === userId && state.threadParent.sender) {
        newState.threadParent = {
          ...state.threadParent,
          sender: { ...state.threadParent.sender, ...fields },
        };
      }

      // Patch participants in conversations
      const patchedConvs = patchUserInConversations(state.conversations, userId, fields);
      if (patchedConvs !== state.conversations) newState.conversations = patchedConvs;

      // Patch friends list
      if (state.friends.length) {
        newState.friends = state.friends.map((f) => {
          if (f.requester && f.requesterId === userId) return { ...f, requester: { ...f.requester, ...fields as any } };
          if (f.addressee && f.addresseeId === userId) return { ...f, addressee: { ...f.addressee, ...fields as any } };
          return f;
        });
      }

      // Patch user data inside server members & channel members
      if (state.servers.length) {
        let serversChanged = false;
        const patchedServers = state.servers.map((srv) => {
          if (!srv.members?.length) return srv;
          const hasMember = srv.members.some((m: any) => m.userId === userId);
          if (!hasMember) return srv;
          serversChanged = true;
          return {
            ...srv,
            members: srv.members.map((m: any) =>
              m.userId === userId && m.user
                ? { ...m, user: { ...m.user, ...fields } }
                : m,
            ),
          };
        });
        if (serversChanged) newState.servers = patchedServers;
      }

      if (state.myChannels.length) {
        let channelsChanged = false;
        const patchedChannels = state.myChannels.map((ch) => {
          if (!ch.members?.length) return ch;
          const hasMember = ch.members.some((m: any) => m.userId === userId);
          if (!hasMember) return ch;
          channelsChanged = true;
          return {
            ...ch,
            members: ch.members.map((m: any) =>
              m.userId === userId && m.user
                ? { ...m, user: { ...m.user, ...fields } }
                : m,
            ),
          };
        });
        if (channelsChanged) newState.myChannels = patchedChannels;
      }

      return Object.keys(newState).length ? { ...state, ...newState } : state;
    }

    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };

    default:
      return state;
  }
}

/* ═══════════════════════════ Context ═══════════════════════════ */

interface AppContextType {
  state: AppState;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    name: string;
    username?: string;
    phone?: string;
  }) => Promise<void>;
  logout: () => void;
  loadConversations: () => Promise<void>;
  loadChannels: () => Promise<void>;
  loadServers: () => Promise<void>;
  loadNotifications: () => Promise<void>;
  selectChannel: (id: string) => Promise<void>;
  selectDm: (id: string) => Promise<void>;
  createChannel: (data: { name: string; description?: string; type?: string; kind?: string; serverId?: string; categoryId?: string }) => Promise<Channel>;
  joinChannel: (id: string) => Promise<void>;
  leaveChannel: (id: string) => Promise<void>;
  sendMessage: (text: string, replyToId?: string) => Promise<void>;
  sendFileMessage: (file: File) => Promise<void>;
  editMessage: (messageId: string, text: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  pinMessage: (messageId: string) => Promise<void>;
  unpinMessage: (messageId: string) => Promise<void>;
  openThread: (parentId: string) => Promise<void>;
  closeThread: () => void;
  sendThreadReply: (parentId: string, text: string) => Promise<void>;
  addReaction: (messageId: string, emoji: string) => Promise<void>;
  removeReaction: (messageId: string, emoji: string) => Promise<void>;
  startNewChat: (userId: string) => Promise<void>;
  setSearchQuery: (q: string) => void;
  markScopeRead: (scopeType: 'conversation' | 'channel', scopeId: string) => Promise<void>;
  updateProfile: (data: Record<string, unknown>) => Promise<void>;
  getOtherParticipant: (conv: ConversationPreview) => User | null;
  selectServer: (id: string | null) => Promise<void>;
  selectUnreads: () => void;
  selectFriends: () => void;
  selectMentions: () => void;
  toggleDetailsPanel: (open?: boolean) => void;
  setServerSettingsOpen: (open: boolean) => void;
  createServer: (data: { name: string; isPublic?: boolean; iconUrl?: string }) => Promise<Server>;
  joinServer: (id: string, inviteCode?: string) => Promise<void>;
  leaveServer: (id: string) => Promise<void>;
  loadFriends: () => Promise<void>;
  sendFriendRequest: (addresseeId: string) => Promise<void>;
  acceptFriendRequest: (friendshipId: string) => Promise<void>;
  rejectFriendRequest: (friendshipId: string) => Promise<void>;
  removeFriend: (targetId: string) => Promise<void>;
  blockUser: (targetId: string) => Promise<void>;
  unblockUser: (targetId: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export const useApp = (): AppContextType => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

/* ═══════════════════════════ Provider ═══════════════════════════ */

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const activeViewRef = useRef(state.activeView);
  activeViewRef.current = state.activeView;
  const userIdRef = useRef(state.user?.id);
  userIdRef.current = state.user?.id;
  const navigatingRef = useRef(false);
  const channelsLoadRequestRef = useRef(0);
  const myChannelsRef = useRef(state.myChannels);
  myChannelsRef.current = state.myChannels;
  const { addToast } = useToast();
  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;

  /* ── Auto-login from stored token ── */
  useEffect(() => {
    const token = api.getToken();
    if (token) {
      api
        .getMe()
        .then((user) => dispatch({ type: 'SET_AUTH', payload: { user, token } }))
        .catch(() => {
          api.logout();
          dispatch({ type: 'SET_LOADING', payload: false });
        });
    } else {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  /* ── Socket listeners when authenticated ── */
  useEffect(() => {
    if (!state.isAuthenticated) return;

    socketService.connect();

    const onNewMessage = (msg: Message) => {
      const view = activeViewRef.current;
      const matches =
        (view?.type === 'channel' && msg.channelId === view.id) ||
        (view?.type === 'dm' && msg.conversationId === view.id);

      if (matches && !msg.parentId) {
        dispatch({ type: 'ADD_MESSAGE', payload: msg });
      }

      // Toast for messages not in view (and not from self)
      if (!matches && msg.senderId !== userIdRef.current) {
        addToastRef.current({
          type: 'message',
          title: msg.sender?.name ?? 'New message',
          body: msg.text?.slice(0, 100) || (msg.imageUrl ? '🖼 Sent an image' : '📎 Sent a file'),
          avatarInitials: msg.sender?.avatarInitials,
          avatarColor: msg.sender?.avatarColor,
          textColor: msg.sender?.textColor,
        });
      }
    };

    const onThreadReply = ({ parentId, message }: { parentId: string; message: Message }) => {
      dispatch({ type: 'ADD_THREAD_REPLY', payload: { parentId, message } });
    };

    const onMessageEdited = (msg: Message) =>
      dispatch({ type: 'UPDATE_MESSAGE', payload: msg });

    const onMessageDeleted = ({ messageId }: { messageId: string }) =>
      dispatch({ type: 'REMOVE_MESSAGE', payload: messageId });

    const onConvUpdated = (conv: ConversationPreview) =>
      dispatch({ type: 'UPDATE_CONVERSATION', payload: conv });

    const onOnline = ({ userId }: { userId: string }) =>
      dispatch({ type: 'SET_USER_ONLINE', payload: userId });

    const onOffline = ({ userId }: { userId: string }) =>
      dispatch({ type: 'SET_USER_OFFLINE', payload: userId });

    const onStatusChanged = ({ userId, status }: { userId: string; status: 'online' | 'idle' | 'offline' }) =>
      dispatch({ type: 'SET_USER_STATUS', payload: { userId, status } });

    const onTyping = ({
      conversationId,
      channelId,
      userName,
    }: {
      conversationId?: string;
      channelId?: string;
      userId: string;
      userName: string;
    }) => {
      const key = channelId || conversationId || '';
      dispatch({ type: 'SET_TYPING', payload: { key, userName } });
      setTimeout(() => dispatch({ type: 'CLEAR_TYPING', payload: key }), 3000);
    };

    const onStopTyping = ({
      conversationId,
      channelId,
    }: {
      conversationId?: string;
      channelId?: string;
    }) => {
      const key = channelId || conversationId || '';
      dispatch({ type: 'CLEAR_TYPING', payload: key });
    };

    const onReactionAdded = ({ messageId, reaction }: { messageId: string; reaction: Reaction }) =>
      dispatch({ type: 'ADD_REACTION', payload: { messageId, reaction } });

    const onReactionRemoved = ({
      messageId,
      userId,
      emoji,
    }: {
      messageId: string;
      userId: string;
      emoji: string;
    }) => dispatch({ type: 'REMOVE_REACTION', payload: { messageId, userId, emoji } });

    const onUnreadUpdated = ({ unreadMap }: { unreadMap: Record<string, number> }) => {
      dispatch({ type: 'SET_UNREAD_MAP', payload: unreadMap });
    };

    const onMentioned = (payload: Notification) => {
      dispatch({ type: 'ADD_NOTIFICATION', payload });
      addToast({
        type: 'mention',
        title: 'You were mentioned',
        body: payload.preview || 'Someone mentioned you in a message',
        duration: 6000,
      });
    };

    socketService.on('newMessage', onNewMessage);
    socketService.on('threadReply', onThreadReply);
    socketService.on('messageEdited', onMessageEdited);
    socketService.on('messageDeleted', onMessageDeleted);
    socketService.on('conversationUpdated', onConvUpdated);
    socketService.on('userOnline', onOnline);
    socketService.on('userOffline', onOffline);
    socketService.on('statusChanged', onStatusChanged);
    socketService.on('userTyping', onTyping);
    socketService.on('userStoppedTyping', onStopTyping);
    socketService.on('reactionAdded', onReactionAdded);
    socketService.on('reactionRemoved', onReactionRemoved);
    socketService.on('unreadUpdated', onUnreadUpdated);
    socketService.on('mentioned', onMentioned);

    /* ── Profile update event ── */
    const onUserProfileUpdated = (payload: {
      userId: string;
      name?: string;
      avatarUrl?: string;
      bannerUrl?: string;
      bannerColor?: string;
      avatarInitials?: string;
      avatarColor?: string;
      textColor?: string;
      bio?: string;
      username?: string;
      statusMessage?: string;
    }) => {
      const { userId, ...fields } = payload;
      dispatch({ type: 'UPDATE_USER_PROFILE', payload: { userId, fields: fields as Partial<User> } });
    };
    socketService.on('userProfileUpdated', onUserProfileUpdated);

    /* ── Friend events ── */
    const onFriendRequestReceived = ({ friendship }: { friendship: Friendship }) => {
      dispatch({ type: 'ADD_INCOMING_REQUEST', payload: friendship });
      addToastRef.current({
        type: 'message',
        title: 'Friend Request',
        body: `${friendship.requester?.name || 'Someone'} sent you a friend request`,
        avatarInitials: friendship.requester?.avatarInitials,
        avatarColor: friendship.requester?.avatarColor,
        textColor: friendship.requester?.textColor,
      });
    };

    const onFriendRequestSent = ({ friendship }: { friendship: Friendship }) => {
      dispatch({ type: 'ADD_OUTGOING_REQUEST', payload: friendship });
    };

    const onFriendAccepted = ({ friendship }: { friendship: Friendship }) => {
      dispatch({ type: 'ADD_FRIEND', payload: friendship });
    };

    const onFriendRequestRemoved = ({ friendshipId }: { friendshipId: string }) => {
      dispatch({ type: 'REMOVE_INCOMING_REQUEST', payload: friendshipId });
      dispatch({ type: 'REMOVE_OUTGOING_REQUEST', payload: friendshipId });
    };

    const onFriendRemoved = ({ targetId }: { targetId: string }) => {
      dispatch({ type: 'REMOVE_FRIEND', payload: targetId });
    };

    // When the current user is blocked by someone else, remove that person from friends
    const onBlockedByUser = ({ blockerId }: { blockerId: string }) => {
      dispatch({ type: 'REMOVE_FRIEND', payload: blockerId });
    };

    // When the current user is unblocked by someone — no UI action needed on our side
    const onUnblockedByUser = (_payload: unknown) => {};

    socketService.on('friendRequestReceived', onFriendRequestReceived);
    socketService.on('friendRequestSent', onFriendRequestSent);
    socketService.on('friendAccepted', onFriendAccepted);
    socketService.on('friendRequestRemoved', onFriendRequestRemoved);
    socketService.on('friendRemoved', onFriendRemoved);
    socketService.on('blockedByUser', onBlockedByUser);
    socketService.on('unblockedByUser', onUnblockedByUser);

    return () => {
      socketService.off('newMessage', onNewMessage);
      socketService.off('threadReply', onThreadReply);
      socketService.off('messageEdited', onMessageEdited);
      socketService.off('messageDeleted', onMessageDeleted);
      socketService.off('conversationUpdated', onConvUpdated);
      socketService.off('userOnline', onOnline);
      socketService.off('userOffline', onOffline);
      socketService.off('statusChanged', onStatusChanged);
      socketService.off('userTyping', onTyping);
      socketService.off('userStoppedTyping', onStopTyping);
      socketService.off('reactionAdded', onReactionAdded);
      socketService.off('reactionRemoved', onReactionRemoved);
      socketService.off('unreadUpdated', onUnreadUpdated);
      socketService.off('mentioned', onMentioned);
      socketService.off('userProfileUpdated', onUserProfileUpdated);
      socketService.off('friendRequestReceived', onFriendRequestReceived);
      socketService.off('friendRequestSent', onFriendRequestSent);
      socketService.off('friendAccepted', onFriendAccepted);
      socketService.off('friendRequestRemoved', onFriendRequestRemoved);
      socketService.off('friendRemoved', onFriendRemoved);
      socketService.off('blockedByUser', onBlockedByUser);
      socketService.off('unblockedByUser', onUnblockedByUser);
      socketService.disconnect();
    };
  }, [state.isAuthenticated]);

  /* ── Load data on auth ── */
  useEffect(() => {
    if (state.isAuthenticated) {
      loadConversations();
      loadChannels();
      loadServers();
      loadNotifications();
      loadFriends();
      api.getUnreadMap().then((map) => dispatch({ type: 'SET_UNREAD_MAP', payload: map })).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isAuthenticated]);

  /* ── Actions ── */

  const login = useCallback(async (email: string, password: string) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const { user, token } = await api.login({ email, password });
      dispatch({ type: 'SET_AUTH', payload: { user, token } });
    } catch (err: any) {
      dispatch({ type: 'SET_ERROR', payload: err.message });
      throw err;
    }
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const { user, token } = await api.googleAuth(idToken);
      dispatch({ type: 'SET_AUTH', payload: { user, token } });
    } catch (err: any) {
      dispatch({ type: 'SET_ERROR', payload: err.message });
      throw err;
    }
  }, []);

  const register = useCallback(
    async (data: {
      email: string;
      password: string;
      name: string;
      username?: string;
      phone?: string;
    }) => {
      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        const { user, token } = await api.register(data);
        dispatch({ type: 'SET_AUTH', payload: { user, token } });
      } catch (err: any) {
        dispatch({ type: 'SET_ERROR', payload: err.message });
        throw err;
      }
    },
    [],
  );

  const logout = useCallback(() => {
    api.logout();
    socketService.disconnect();
    dispatch({ type: 'LOGOUT' });
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const convs = await api.getConversations();
      dispatch({ type: 'SET_CONVERSATIONS', payload: convs });
      // Seed user statuses from conversation participants
      for (const conv of convs) {
        if (conv.participants) {
          for (const p of conv.participants) {
            if (p.id && p.status) {
              dispatch({ type: 'SET_USER_STATUS', payload: { userId: p.id, status: p.status } });
            }
          }
        }
      }
    } catch (e: any) {
      console.error('Failed to load conversations:', e);
    }
  }, []);

  const loadChannels = useCallback(async () => {
    const requestId = ++channelsLoadRequestRef.current;
    dispatch({ type: 'SET_CHANNELS_LOADING', payload: true });
    try {
      const [all, mine] = await Promise.all([
        api.getChannels(),
        api.getMyChannels(),
      ]);

      // Ignore stale responses from older concurrent requests.
      if (requestId !== channelsLoadRequestRef.current) return;

      dispatch({ type: 'SET_CHANNELS', payload: all });
      dispatch({ type: 'SET_MY_CHANNELS', payload: mine });
    } catch (e: any) {
      console.error('Failed to load channels:', e);
    } finally {
      if (requestId === channelsLoadRequestRef.current) {
        dispatch({ type: 'SET_CHANNELS_LOADING', payload: false });
      }
    }
  }, []);

  const loadServers = useCallback(async () => {
    try {
      const servers = await api.getMyServers();
      dispatch({ type: 'SET_SERVERS', payload: servers });
    } catch (e: any) {
      console.error('Failed to load servers:', e);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const notifications = await api.getNotifications();
      dispatch({ type: 'SET_NOTIFICATIONS', payload: notifications });
    } catch (e: any) {
      console.error('Failed to load notifications:', e);
    }
  }, []);

  const selectChannel = useCallback(async (id: string) => {
    if (navigatingRef.current) return;
    const previousView = activeViewRef.current;
    navigatingRef.current = true;
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: { type: 'channel', id } });
    try {
      const msgs = await api.getChannelMessages(id);
      dispatch({ type: 'SET_MESSAGES', payload: msgs });
      socketService.joinChannel(id);
      // Fire-and-forget read markers for speed
      api.markScopeRead('channel', id).catch(() => {});
      socketService.markRead('channel', id).catch(() => {});
      dispatch({ type: 'UPDATE_UNREAD_SCOPE', payload: { scopeType: 'channel', scopeId: id, count: 0 } });
    } catch (e: any) {
      dispatch({ type: 'SET_MESSAGES_LOADING', payload: false });
      const errorMessage = String(e?.message || 'Failed to open this channel');
      const lowered = errorMessage.toLowerCase();
      const permissionDenied =
        e?.status === 403 ||
        lowered.includes('forbidden') ||
        lowered.includes('not a member') ||
        lowered.includes('permission');

      if (permissionDenied) {
        dispatch({ type: 'SET_ACTIVE_VIEW', payload: null });
        addToastRef.current({
          type: 'error',
          title: 'Channel access denied',
          body: 'You do not have permission to view this channel.',
          duration: 4500,
        });
      }
      console.error('Failed to load channel messages:', e);
    } finally {
      navigatingRef.current = false;
    }
  }, []);

  const selectDm = useCallback(async (id: string) => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: { type: 'dm', id } });
    try {
      const msgs = await api.getMessages(id);
      dispatch({ type: 'SET_MESSAGES', payload: msgs });
      socketService.joinConversation(id);
      // Fire-and-forget read markers for speed
      api.markScopeRead('conversation', id).catch(() => {});
      socketService.markRead('conversation', id).catch(() => {});
      dispatch({ type: 'UPDATE_UNREAD_SCOPE', payload: { scopeType: 'conversation', scopeId: id, count: 0 } });
    } catch (e: any) {
      dispatch({ type: 'SET_MESSAGES_LOADING', payload: false });
      console.error('Failed to load messages:', e);
    } finally {
      navigatingRef.current = false;
    }
  }, []);

  const createChannel = useCallback(
    async (data: { name: string; description?: string; type?: string; kind?: string; serverId?: string; categoryId?: string }): Promise<Channel> => {
      const ch = await api.createChannel(data);
      dispatch({ type: 'ADD_CHANNEL', payload: ch });
      socketService.joinChannel(ch.id);
      return ch;
    },
    [],
  );

  const joinChannel = useCallback(async (id: string) => {
    await api.joinChannel(id);
    await loadChannels();
    socketService.joinChannel(id);
  }, [loadChannels]);

  const leaveChannel = useCallback(async (id: string) => {
    await api.leaveChannel(id);
    await loadChannels();
    const view = activeViewRef.current;
    if (view?.type === 'channel' && view.id === id) {
      dispatch({ type: 'SET_ACTIVE_VIEW', payload: null });
    }
  }, [loadChannels]);

  const sendMessage = useCallback(async (text: string, replyToId?: string) => {
    const view = activeViewRef.current;
    if (!view || !('id' in view) || !text.trim()) return;
    const payload: any = { text: text.trim() };
    if (view.type === 'channel') payload.channelId = view.id;
    else payload.conversationId = view.id;
    if (replyToId) payload.replyToId = replyToId;

    try {
      await socketService.sendMessage(payload);
      socketService.stopTyping(
        view.type === 'channel' ? { channelId: view.id } : { conversationId: view.id },
      );
    } catch {
      try {
        const msg = await api.sendMessage(payload);
        dispatch({ type: 'ADD_MESSAGE', payload: msg });
      } catch {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to send message' });
      }
    }
  }, []);

  const sendFileMessage = useCallback(async (file: File) => {
    const view = activeViewRef.current;
    if (!view || !('id' in view)) return;
    try {
      const { url, fileName, fileSize } = await api.uploadFile(file);
      const isImage = file.type.startsWith('image/');
      const payload: any = {};
      if (view.type === 'channel') payload.channelId = view.id;
      else payload.conversationId = view.id;

      if (isImage) {
        payload.imageUrl = url;
      } else {
        payload.fileName = fileName;
        payload.fileSize = fileSize;
        payload.fileUrl = url;
      }
      await socketService.sendMessage(payload);
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to upload file' });
    }
  }, []);

  const editMessage = useCallback(async (messageId: string, text: string) => {
    try {
      const msg = await api.editMessage(messageId, text);
      dispatch({ type: 'UPDATE_MESSAGE', payload: msg });
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to edit message' });
    }
  }, []);

  const deleteMessage = useCallback(async (messageId: string) => {
    try {
      await api.deleteMessage(messageId);
      dispatch({ type: 'REMOVE_MESSAGE', payload: messageId });
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to delete message' });
    }
  }, []);

  const pinMessage = useCallback(async (messageId: string) => {
    try {
      const msg = await api.pinMessage(messageId);
      dispatch({ type: 'UPDATE_MESSAGE', payload: msg });
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to pin message' });
    }
  }, []);

  const unpinMessage = useCallback(async (messageId: string) => {
    try {
      const msg = await api.unpinMessage(messageId);
      dispatch({ type: 'UPDATE_MESSAGE', payload: msg });
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to unpin message' });
    }
  }, []);

  const openThread = useCallback(async (parentId: string) => {
    try {
      const { parent, replies } = await api.getThread(parentId);
      dispatch({ type: 'SET_THREAD', payload: { parent, replies } });
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load thread' });
    }
  }, []);

  const closeThread = useCallback(() => {
    dispatch({ type: 'CLOSE_THREAD' });
  }, []);

  const sendThreadReply = useCallback(async (parentId: string, text: string) => {
    const view = activeViewRef.current;
    if (!view || !('id' in view) || !text.trim()) return;
    const payload: any = { text: text.trim(), parentId };
    if (view.type === 'channel') payload.channelId = view.id;
    else payload.conversationId = view.id;

    try {
      await socketService.sendMessage(payload);
    } catch {
      try {
        const msg = await api.sendMessage(payload);
        dispatch({ type: 'ADD_THREAD_REPLY', payload: { parentId, message: msg } });
      } catch {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to send reply' });
      }
    }
  }, []);

  const addReaction = useCallback(async (messageId: string, emoji: string) => {
    const view = activeViewRef.current;
    try {
      await socketService.addReaction({
        messageId,
        emoji,
        channelId: view?.type === 'channel' ? view.id : undefined,
        conversationId: view?.type === 'dm' ? view.id : undefined,
      });
    } catch {
      try {
        const reaction = await api.addReaction(messageId, emoji);
        dispatch({ type: 'ADD_REACTION', payload: { messageId, reaction } });
      } catch {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to add reaction' });
      }
    }
  }, []);

  const removeReaction = useCallback(async (messageId: string, emoji: string) => {
    const view = activeViewRef.current;
    try {
      await socketService.removeReaction({
        messageId,
        emoji,
        channelId: view?.type === 'channel' ? view.id : undefined,
        conversationId: view?.type === 'dm' ? view.id : undefined,
      });
    } catch {
      try {
        await api.removeReaction(messageId, emoji);
        dispatch({ type: 'REMOVE_REACTION', payload: { messageId, userId: state.user?.id || '', emoji } });
      } catch {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to remove reaction' });
      }
    }
  }, [state.user?.id]);

  const markScopeRead = useCallback(async (scopeType: 'conversation' | 'channel', scopeId: string) => {
    try {
      await api.markScopeRead(scopeType, scopeId);
      await socketService.markRead(scopeType, scopeId);
      dispatch({ type: 'UPDATE_UNREAD_SCOPE', payload: { scopeType, scopeId, count: 0 } });
    } catch {
      /* ignore */
    }
  }, []);

  const startNewChat = useCallback(
    async (userId: string) => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      try {
        const conv = await api.createConversation([userId]);
        await loadConversations();
        // Deselect server so UI switches to DM sidebar
        dispatch({ type: 'SELECT_SERVER', payload: null });
        // Reset guard before selectDm (which also checks navigatingRef)
        navigatingRef.current = false;
        await selectDm(conv.id);
      } catch {
        dispatch({ type: 'SET_ERROR', payload: 'Failed to start conversation' });
        navigatingRef.current = false;
      }
    },
    [loadConversations, selectDm],
  );

  const setSearchQuery = useCallback(
    (q: string) => dispatch({ type: 'SET_SEARCH_QUERY', payload: q }),
    [],
  );

  const getOtherParticipant = useCallback(
    (conv: ConversationPreview): User | null => {
      if (!state.user) return null;
      return (
        conv.participants.find((p) => p.id !== state.user!.id) ??
        conv.participants[0]
      );
    },
    [state.user],
  );

  const selectServer = useCallback(async (id: string | null) => {
    dispatch({ type: 'SELECT_SERVER', payload: id });

    if (id) {
      // Auto-select the first TEXT channel immediately (skip voice channels)
      const serverChannels = myChannelsRef.current.filter((ch: any) => ch.serverId === id && ch.kind !== 'voice');
      const firstChannelPromise = serverChannels.length > 0
        ? selectChannel(serverChannels[0].id)
        : Promise.resolve();

      // Populate online users from server members in parallel
      const membersPromise = api.getServerMembers(id).then(members => {
        for (const m of members) {
          if (m.user) {
            const status = m.user.status || 'offline';
            dispatch({ type: 'SET_USER_STATUS', payload: { userId: m.user.id, status } });
          }
        }
      }).catch(() => {});

      await Promise.all([firstChannelPromise, membersPromise]);
    }
  }, [selectChannel]);

  const selectUnreads = useCallback(() => {
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: { type: 'unreads' } });
  }, []);

  const selectFriends = useCallback(() => {
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: { type: 'friends' } });
  }, []);

  const selectMentions = useCallback(() => {
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: { type: 'mentions' } });
  }, []);

  const toggleDetailsPanel = useCallback((open?: boolean) => {
    dispatch({ type: 'TOGGLE_DETAILS_PANEL', payload: open });
  }, []);

  const setServerSettingsOpenAction = useCallback((open: boolean) => {
    dispatch({ type: 'SET_SERVER_SETTINGS_OPEN', payload: open });
  }, []);

  const createServerAction = useCallback(async (data: { name: string; isPublic?: boolean; iconUrl?: string }): Promise<Server> => {
    const server = await api.createServer(data);
    await loadServers();
    await loadChannels();
    dispatch({ type: 'SELECT_SERVER', payload: server.id });
    return server;
  }, [loadServers, loadChannels]);

  const joinServerAction = useCallback(async (id: string, inviteCode?: string) => {
    await api.joinServer(id, inviteCode);
    await loadServers();
    await loadChannels();
    dispatch({ type: 'SELECT_SERVER', payload: id });

    // Fetch server members to populate online user statuses
    try {
      const members = await api.getServerMembers(id);
      for (const m of members) {
        if (m.user) {
          const status = m.user.status || 'offline';
          dispatch({ type: 'SET_USER_STATUS', payload: { userId: m.user.id, status } });
        }
      }
    } catch { /* ignore */ }

    // Auto-select the first channel to load messages
    try {
      const channels = await api.getMyChannels();
      const serverChannels = channels.filter((ch: any) => ch.serverId === id && ch.kind !== 'voice');
      if (serverChannels.length > 0) {
        await selectChannel(serverChannels[0].id);
      }
    } catch { /* ignore */ }
  }, [loadServers, loadChannels, selectChannel]);

  const leaveServerAction = useCallback(async (id: string) => {
    // Block owner from leaving — show toast immediately, no state changes
    const server = state.servers.find(s => s.id === id);
    if (server && server.ownerId === state.user?.id) {
      addToastRef.current({
        type: 'error',
        title: 'Cannot leave server',
        body: 'You are the server owner. Transfer ownership or delete the server instead.',
      });
      return;
    }
    // Optimistic: clear state immediately for instant UI
    dispatch({ type: 'SELECT_SERVER', payload: null });
    dispatch({ type: 'SET_ACTIVE_VIEW', payload: null });
    dispatch({ type: 'SET_SERVERS', payload: state.servers.filter(s => s.id !== id) });
    dispatch({ type: 'SET_MY_CHANNELS', payload: state.myChannels.filter(ch => ch.serverId !== id) });
    try {
      await api.leaveServer(id);
      // Reload in background to ensure consistency
      loadServers().catch(() => {});
      loadChannels().catch(() => {});
    } catch (e: any) {
      // Revert on error
      loadServers().catch(() => {});
      loadChannels().catch(() => {});
      const msg = e.message || 'Failed to leave server';
      addToastRef.current({
        type: 'error',
        title: 'Cannot leave server',
        body: msg,
      });
    }
  }, [loadServers, loadChannels, state.servers, state.myChannels, state.user]);

  /* ── Friends & Blocking Actions ── */

  const loadFriends = useCallback(async () => {
    try {
      const [friends, incoming, outgoing, blocked] = await Promise.all([
        api.getFriends(),
        api.getIncomingRequests(),
        api.getOutgoingRequests(),
        api.getBlockedUsers(),
      ]);
      dispatch({ type: 'SET_FRIENDS', payload: friends });
      dispatch({ type: 'SET_INCOMING_REQUESTS', payload: incoming });
      dispatch({ type: 'SET_OUTGOING_REQUESTS', payload: outgoing });
      dispatch({ type: 'SET_BLOCKED_USERS', payload: blocked });
    } catch (e: any) {
      console.error('Failed to load friends:', e);
    }
  }, []);

  const sendFriendRequestAction = useCallback(async (addresseeId: string) => {
    try {
      const res = await socketService.emit('friendRequest', { addresseeId });
      if (res && !res.success) {
        addToastRef.current({ type: 'error', title: 'Friend Request Failed', body: res.error || 'Failed to send friend request' });
      }
    } catch (e: any) {
      addToastRef.current({ type: 'error', title: 'Error', body: e.message || 'Failed to send friend request' });
    }
  }, []);

  const acceptFriendRequestAction = useCallback(async (friendshipId: string) => {
    try {
      const res = await socketService.emit('friendAccept', { friendshipId });
      if (res && !res.success) {
        addToastRef.current({ type: 'error', title: 'Error', body: res.error || 'Failed to accept request' });
      }
    } catch (e: any) {
      addToastRef.current({ type: 'error', title: 'Error', body: e.message || 'Failed to accept request' });
    }
  }, []);

  const rejectFriendRequestAction = useCallback(async (friendshipId: string) => {
    try {
      const res = await socketService.emit('friendReject', { friendshipId });
      if (res && !res.success) {
        addToastRef.current({ type: 'error', title: 'Error', body: res.error || 'Failed to reject request' });
        return;
      }
      dispatch({ type: 'REMOVE_INCOMING_REQUEST', payload: friendshipId });
      dispatch({ type: 'REMOVE_OUTGOING_REQUEST', payload: friendshipId });
    } catch (e: any) {
      addToastRef.current({ type: 'error', title: 'Error', body: e.message || 'Failed to reject request' });
    }
  }, []);

  const removeFriendAction = useCallback(async (targetId: string) => {
    try {
      const res = await socketService.emit('friendRemove', { targetId });
      if (res && !res.success) {
        addToastRef.current({ type: 'error', title: 'Error', body: res.error || 'Failed to remove friend' });
        return;
      }
      dispatch({ type: 'REMOVE_FRIEND', payload: targetId });
    } catch (e: any) {
      addToastRef.current({ type: 'error', title: 'Error', body: e.message || 'Failed to remove friend' });
    }
  }, []);

  const blockUserAction = useCallback(async (targetId: string) => {
    // ── Optimistic update ── UI updates instantly before the API call
    const optimisticRecord = {
      id: `temp-block-${targetId}`,
      requesterId: state.user?.id,
      addresseeId: targetId,
      status: 'blocked' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_BLOCKED', payload: optimisticRecord as any });
    dispatch({ type: 'REMOVE_FRIEND', payload: targetId });

    try {
      await api.blockUser(targetId);
      addToastRef.current({ type: 'info', title: 'Blocked', body: 'User has been blocked' });
      // Fire-and-forget: notify the other user via socket
      socketService.emit('friendBlock', { targetId }).catch(() => {});
    } catch (e: any) {
      // 409 = already blocked — silently treat as success (idempotent)
      const isAlreadyBlocked = e.message?.toLowerCase().includes('already blocked');
      if (!isAlreadyBlocked) {
        // ── Rollback optimistic update on real failure ──
        dispatch({ type: 'REMOVE_BLOCKED', payload: targetId });
        addToastRef.current({
          type: 'error',
          title: 'Block Failed',
          body: e.message || 'Failed to block user',
        });
      }
    } finally {
      // Always re-sync from server so UI matches DB — this is the single source of truth
      await loadFriends();
    }
  }, [loadFriends, state.user?.id]);

  const unblockUserAction = useCallback(async (targetId: string) => {
    // ── Optimistic update ── UI updates instantly before the API call
    dispatch({ type: 'REMOVE_BLOCKED', payload: targetId });

    try {
      await api.unblockUser(targetId);
      addToastRef.current({ type: 'info', title: 'Unblocked', body: 'User has been unblocked' });
      // Fire-and-forget: notify the other user via socket
      socketService.emit('friendUnblock', { targetId }).catch(() => {});
    } catch (e: any) {
      // 404 = block not found — silently treat as success (already unblocked)
      const isAlreadyUnblocked = e.message?.toLowerCase().includes('not found');
      if (!isAlreadyUnblocked) {
        // ── Rollback: re-add to blocked list on real failure ──
        const rollbackRecord = {
          id: `temp-block-${targetId}`,
          requesterId: state.user?.id,
          addresseeId: targetId,
          status: 'blocked' as const,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        dispatch({ type: 'ADD_BLOCKED', payload: rollbackRecord as any });
        addToastRef.current({
          type: 'error',
          title: 'Unblock Failed',
          body: e.message || 'Failed to unblock user',
        });
      }
    } finally {
      // Always re-sync from server so UI matches DB — this is the single source of truth
      await loadFriends();
    }
  }, [loadFriends, state.user?.id]);

  const value: AppContextType = {
    state,
    login,
    loginWithGoogle,
    register,
    logout,
    loadConversations,
    loadChannels,
    loadServers,
    loadNotifications,
    selectChannel,
    selectDm,
    createChannel,
    joinChannel,
    leaveChannel,
    sendMessage,
    sendFileMessage,
    editMessage,
    deleteMessage,
    pinMessage,
    unpinMessage,
    openThread,
    closeThread,
    sendThreadReply,
    addReaction,
    removeReaction,
    startNewChat,
    setSearchQuery,
    markScopeRead,
    updateProfile: async (data: Record<string, unknown>) => {
      if (!state.user) throw new Error('Not authenticated');
      try {
        await api.updateUser(state.user.id, data);
        const user = await api.getMe();
        const token = api.getToken();
        dispatch({ type: 'SET_AUTH', payload: { user, token: token ?? '' } });
        // Immediately patch all embedded user references (conversations, messages, servers, etc.)
        dispatch({ type: 'UPDATE_USER_PROFILE', payload: { userId: user.id, fields: user } });
        // Broadcast status change to other users via socket
        if (data.status && typeof data.status === 'string') {
          socketService.updateStatus(data.status as 'online' | 'idle' | 'offline');
        }
        // Broadcast profile changes (avatar, banner, name, etc.) to all users in real-time
        socketService.notifyProfileUpdated();
      } catch (e: any) {
        dispatch({ type: 'SET_ERROR', payload: e.message || 'Failed to update profile' });
        throw e;
      }
    },
    getOtherParticipant,
    selectServer,
    selectUnreads,
    selectFriends,
    selectMentions,
    toggleDetailsPanel,
    setServerSettingsOpen: setServerSettingsOpenAction,
    createServer: createServerAction,
    joinServer: joinServerAction,
    leaveServer: leaveServerAction,
    loadFriends,
    sendFriendRequest: sendFriendRequestAction,
    acceptFriendRequest: acceptFriendRequestAction,
    rejectFriendRequest: rejectFriendRequestAction,
    removeFriend: removeFriendAction,
    blockUser: blockUserAction,
    unblockUser: unblockUserAction,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

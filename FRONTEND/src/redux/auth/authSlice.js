import { createSlice } from "@reduxjs/toolkit";

const clearSessionStorageKeys = () => {
    if (typeof window === "undefined") return;
    ["currentUser", "chatId", "peerUser", "savedAs", "roomId"].forEach((key) => {
        sessionStorage.removeItem(key);
    });
};

const initialState = {
    isLoggedIn: false,
    chatId: null,
    currentUser: null,
    peerUser: null,
    savedAs: null,
    roomId: null,
    connections: [],
    connectionsLoaded: false,
    activeTab: "chats", // "chats" | "contacts"
};

const sortConnections = (list) => {
    return [...list].sort((a, b) => {
        if (a.lastMessage?.sentAt && b.lastMessage?.sentAt) {
            return new Date(b.lastMessage.sentAt) - new Date(a.lastMessage.sentAt);
        }
        if (a.lastMessage?.sentAt) return -1;
        if (b.lastMessage?.sentAt) return 1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
};

const authSlice = createSlice({
    name: "auth",
    initialState,

    reducers: {
        login: (state, action) => {
            state.isLoggedIn = true;
            state.currentUser = action.payload;
        },

        logout: (state) => {
            state.isLoggedIn = false;
            state.chatId = null;
            state.currentUser = null;
            state.peerUser = null;
            state.savedAs = null;
            state.roomId = null;
            state.connections = [];
            state.connectionsLoaded = false;
            state.activeTab = "chats";
            clearSessionStorageKeys();
        },

        getChatId: (state, action) => {
            state.chatId = action.payload;
        },

        getCurrentUser: (state, action) => {
            state.currentUser = action.payload;
            if (action.payload) {
                state.isLoggedIn = true;
            }
        },

        getPeerUser: (state, action) => {
            state.peerUser = action.payload;
        },

        getSavedAs: (state, action) => {
            state.savedAs = action.payload;
        },

        getRoomId: (state, action) => {
            state.roomId = action.payload;
        },

        setActiveTab: (state, action) => {
            state.activeTab = action.payload;
        },

        setConnections: (state, action) => {
            state.connections = sortConnections(action.payload || []);
            state.connectionsLoaded = true;
        },

        upsertConnection: (state, action) => {
            const incoming = action.payload;
            if (!incoming?.chatId) return;
            const idx = state.connections.findIndex(
                (c) => String(c.chatId) === String(incoming.chatId)
            );
            if (idx >= 0) {
                state.connections[idx] = { ...state.connections[idx], ...incoming };
            } else {
                state.connections.unshift(incoming);
            }
            state.connections = sortConnections(state.connections);
        },

        updateConnectionUserStatus: (state, action) => {
            const { userId, status, lastSeen } = action.payload || {};
            if (!userId) return;

            state.connections.forEach((c) => {
                if (String(c.user?._id) !== String(userId)) return;
                if (
                    c.user.status !== status ||
                    (lastSeen !== undefined && c.user.lastSeen !== lastSeen)
                ) {
                    c.user.status = status;
                    if (lastSeen !== undefined) c.user.lastSeen = lastSeen;
                }
            });

            if (state.peerUser && String(state.peerUser._id) === String(userId)) {
                if (
                    state.peerUser.status !== status ||
                    (lastSeen !== undefined && state.peerUser.lastSeen !== lastSeen)
                ) {
                    state.peerUser.status = status;
                    if (lastSeen !== undefined) state.peerUser.lastSeen = lastSeen;
                }
            }
        },

        updateConnectionLastMessage: (state, action) => {
            const { chatId, lastMessage, incrementUnread } = action.payload || {};
            if (!chatId) return;
            const idx = state.connections.findIndex(
                (c) => String(c.chatId) === String(chatId)
            );
            if (idx === -1) return;
            const target = state.connections[idx];
            state.connections[idx] = {
                ...target,
                lastMessage,
                unreadCount: incrementUnread
                    ? (target.unreadCount || 0) + 1
                    : target.unreadCount || 0,
            };
            state.connections = sortConnections(state.connections);
        },

        clearConnectionUnread: (state, action) => {
            const chatId = action.payload;
            if (!chatId) return;
            const target = state.connections.find(
                (c) => String(c.chatId) === String(chatId)
            );
            if (target && target.unreadCount !== 0) {
                target.unreadCount = 0;
            }
        },

        updateConnectionNickname: (state, action) => {
            const { chatId, savedAs, customNickname } = action.payload || {};
            if (!chatId) return;
            state.connections = state.connections.map((c) =>
                String(c.chatId) === String(chatId)
                    ? { ...c, savedAs, customNickname }
                    : c
            );
            if (String(state.chatId) === String(chatId)) {
                state.savedAs = savedAs;
                if (typeof window !== "undefined") {
                    sessionStorage.setItem("savedAs", savedAs);
                }
            }
        },
    },
});

export const {
    isLoggedIn,
    chatId,
    currentUser,
    peerUser,
    savedAs,
    roomId,
    login,
    logout,
    getChatId,
    getCurrentUser,
    getPeerUser,
    getSavedAs,
    getRoomId,
    setActiveTab,
    setConnections,
    upsertConnection,
    updateConnectionUserStatus,
    updateConnectionLastMessage,
    clearConnectionUnread,
    updateConnectionNickname,
} = authSlice.actions;

export default authSlice.reducer;
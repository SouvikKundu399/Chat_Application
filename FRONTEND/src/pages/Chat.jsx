import React, {
    useEffect,
    useMemo,
    useRef,
    useState,
    useCallback,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import {
    ArrowLeft,
    ArrowDown,
    Check,
    CheckCheck,
    Copy,
    Download,
    FileText,
    Loader2,
    MessageSquare,
    Pencil,
    Trash2,
    X,
    AlertCircle,
} from "lucide-react";
import SendMsg from "../components/SendMsg";
import Sidebar from "../components/Sidebar";
import Avatar from "../components/Avatar";
import ConfirmModal from "../components/ConfirmModal";
import { socket, connectSocket } from "../socket";
import { Base_URL } from "../config";
import {
    clearConnectionUnread,
    getChatId,
    getPeerUser,
    getRoomId,
    getSavedAs,
    updateConnectionNickname,
} from "../redux/auth/authSlice.js";

const PAGE_LIMIT = 50;

const readSessionJSON = (key) => {
    try {
        const raw = sessionStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const formatFileSize = (bytes) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function Chat() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { id: routeChatId } = useParams();

    const chatId = routeChatId || sessionStorage.getItem("chatId");
    const roomId = chatId;

    const reduxUser = useSelector((state) => state.auth.currentUser);
    const connections = useSelector((state) => state.auth.connections);
    const reduxPeerUser = useSelector((state) => state.auth.peerUser);
    const reduxSavedAs = useSelector((state) => state.auth.savedAs);

    const currentUser = useMemo(
        () => reduxUser || readSessionJSON("currentUser"),
        [reduxUser]
    );

    const matchedConnection = useMemo(
        () =>
            connections.find((c) => String(c.chatId) === String(chatId)) || null,
        [connections, chatId]
    );

    const peerUser = useMemo(() => {
        if (matchedConnection?.user) return matchedConnection.user;
        if (reduxPeerUser) return reduxPeerUser;
        return readSessionJSON("peerUser");
    }, [matchedConnection, reduxPeerUser]);

    const memberName =
        matchedConnection?.savedAs ||
        reduxSavedAs ||
        sessionStorage.getItem("savedAs") ||
        peerUser?.fullName ||
        "Contact";

    const actualPeerName =
        matchedConnection?.actualName || peerUser?.fullName || "";

    const [allChat, setAllChat] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [hasMoreOlder, setHasMoreOlder] = useState(false);
    const [errorBanner, setErrorBanner] = useState("");

    const [editingId, setEditingId] = useState(null);
    const [editText, setEditText] = useState("");
    const [copiedId, setCopiedId] = useState(null);

    const [deleteTargetId, setDeleteTargetId] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [lightboxUrl, setLightboxUrl] = useState(null);

    // Inline nickname edit in header
    const [isEditingHeaderNick, setIsEditingHeaderNick] = useState(false);
    const [headerNickDraft, setHeaderNickDraft] = useState("");
    const [savingHeaderNick, setSavingHeaderNick] = useState(false);

    // Presence + typing state
    const [peerStatus, setPeerStatus] = useState({
        isOnline: peerUser?.status === "online",
        lastSeen: peerUser?.lastSeen ?? null,
    });
    const [isPeerTyping, setIsPeerTyping] = useState(false);

    // Smart scroll tracking
    const scrollContainerRef = useRef(null);
    const chatEndRef = useRef(null);
    const isNearBottomRef = useRef(true);
    const isTabVisibleRef = useRef(document.visibilityState === "visible");
    const [newMsgIndicator, setNewMsgIndicator] = useState(false);

    const formatTime = (date) => {
        if (!date) return "";
        return new Date(date).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const formatDateLabel = (dateStr) => {
        const msgDate = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        if (msgDate.toDateString() === today.toDateString()) return "Today";
        if (msgDate.toDateString() === yesterday.toDateString()) return "Yesterday";

        return msgDate.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const formatLastSeen = (date) => {
        if (!date) return "Offline";
        const diffMs = Date.now() - new Date(date).getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return "Last seen just now";
        if (diffMins < 60) return `Last seen ${diffMins}m ago`;
        return `Last seen ${formatTime(date)}`;
    };

    const scrollToBottom = useCallback((behavior = "smooth") => {
        chatEndRef.current?.scrollIntoView({ behavior, block: "end" });
        setNewMsgIndicator(false);
        isNearBottomRef.current = true;
    }, []);

    const handleScroll = () => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const distanceFromBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight;
        const nearBottom = distanceFromBottom < 120;
        isNearBottomRef.current = nearBottom;
        if (nearBottom) setNewMsgIndicator(false);
    };

    // Sync chatId/roomId and clear unread count only when switching chatId
    useEffect(() => {
        if (!chatId) return;
        dispatch(getChatId(chatId));
        dispatch(getRoomId(chatId));
        dispatch(clearConnectionUnread(chatId));
        sessionStorage.setItem("chatId", chatId);
        sessionStorage.setItem("roomId", chatId);
    }, [chatId, dispatch]);

    // Sync peer user details when matched connection resolves or updates
    const matchedPeerId = matchedConnection?.user?._id || null;
    const matchedSavedAs = matchedConnection?.savedAs || "";
    useEffect(() => {
        if (!matchedConnection) return;
        dispatch(getPeerUser(matchedConnection.user));
        dispatch(getSavedAs(matchedSavedAs));
        sessionStorage.setItem("peerUser", JSON.stringify(matchedConnection.user));
        sessionStorage.setItem("savedAs", matchedSavedAs);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatId, matchedPeerId, matchedSavedAs, dispatch]);

    // Sync peerStatus from matchedConnection whenever connections update
    useEffect(() => {
        if (!peerUser?._id) return;
        setPeerStatus({
            isOnline: peerUser.status === "online",
            lastSeen: peerUser.lastSeen ?? null,
        });
    }, [peerUser?._id, peerUser?.status, peerUser?.lastSeen]);

    // Reset per-chat local UI state when switching conversations
    useEffect(() => {
        setAllChat([]);
        setEditingId(null);
        setEditText("");
        setIsPeerTyping(false);
        setErrorBanner("");
        setNewMsgIndicator(false);
        setIsEditingHeaderNick(false);
        isNearBottomRef.current = true;
    }, [chatId]);

    const fetchInitialMessages = useCallback(async () => {
        if (!chatId) return;
        setIsLoading(true);
        setErrorBanner("");

        try {
            const res = await axios.post(
                `${Base_URL}/msg/getMsg/${chatId}?limit=${PAGE_LIMIT}`,
                {},
                { withCredentials: true }
            );
            const list = res.data?.data || [];
            setAllChat(list);
            setHasMoreOlder(list.length === PAGE_LIMIT);
            requestAnimationFrame(() => scrollToBottom("auto"));
        } catch (error) {
            if (error.response?.status === 401) {
                navigate("/");
                return;
            }
            setErrorBanner(
                error.response?.data?.message || "Failed to load conversation history."
            );
        } finally {
            setIsLoading(false);
        }
    }, [chatId, navigate, scrollToBottom]);

    const loadOlderMessages = async () => {
        if (loadingOlder || !hasMoreOlder || allChat.length === 0) return;
        const oldest = allChat[0];
        const container = scrollContainerRef.current;
        const prevScrollHeight = container?.scrollHeight || 0;

        setLoadingOlder(true);
        try {
            const res = await axios.post(
                `${Base_URL}/msg/getMsg/${chatId}?limit=${PAGE_LIMIT}&before=${encodeURIComponent(
                    oldest.createdAt
                )}`,
                {},
                { withCredentials: true }
            );
            const older = res.data?.data || [];
            setHasMoreOlder(older.length === PAGE_LIMIT);

            if (older.length > 0) {
                setAllChat((prev) => {
                    const existingIds = new Set(prev.map((m) => String(m._id)));
                    const uniqueOlder = older.filter(
                        (m) => !existingIds.has(String(m._id))
                    );
                    return [...uniqueOlder, ...prev];
                });

                requestAnimationFrame(() => {
                    if (container) {
                        const newScrollHeight = container.scrollHeight;
                        container.scrollTop = newScrollHeight - prevScrollHeight;
                    }
                });
            }
        } catch (error) {
            setErrorBanner(
                error.response?.data?.message || "Failed to load older messages."
            );
        } finally {
            setLoadingOlder(false);
        }
    };

    // Redirect back if chatId is missing
    useEffect(() => {
        if (!chatId) {
            navigate("/allcontacts");
        }
    }, [chatId, navigate]);

    // Track tab visibility so messages are marked seen only when actively viewed
    useEffect(() => {
        const handleVisibilityChange = () => {
            const visible = document.visibilityState === "visible";
            isTabVisibleRef.current = visible;
            if (visible && chatId && roomId && socket.connected) {
                socket.emit("mark-seen", { chatId, roomId });
                dispatch(clearConnectionUnread(chatId));
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () =>
            document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [chatId, roomId, dispatch]);

    // Request live peer status when opening chat
    useEffect(() => {
        if (!peerUser?._id) return;
        connectSocket();

        const handleUserStatus = ({ userId, status, lastSeen }) => {
            if (String(userId) !== String(peerUser._id)) return;
            setPeerStatus({
                isOnline: status === "online",
                lastSeen: lastSeen ?? null,
            });
        };

        socket.on("user-status", handleUserStatus);
        socket.emit("get-status", { userId: peerUser._id });

        return () => socket.off("user-status", handleUserStatus);
    }, [peerUser?._id]);

    // Typing indicator listeners scoped to this chat room
    useEffect(() => {
        if (!roomId || !peerUser?._id) return;

        const handleUserTyping = ({ userId, roomId: incomingRoomId }) => {
            if (
                String(incomingRoomId) !== String(roomId) ||
                String(userId) !== String(peerUser._id)
            )
                return;
            setIsPeerTyping(true);
        };

        const handleUserStopTyping = ({ userId, roomId: incomingRoomId }) => {
            if (
                String(incomingRoomId) !== String(roomId) ||
                String(userId) !== String(peerUser._id)
            )
                return;
            setIsPeerTyping(false);
        };

        socket.on("user-typing", handleUserTyping);
        socket.on("user-stop-typing", handleUserStopTyping);

        return () => {
            socket.off("user-typing", handleUserTyping);
            socket.off("user-stop-typing", handleUserStopTyping);
        };
    }, [roomId, peerUser?._id]);

    // Main room + message lifecycle listeners
    useEffect(() => {
        if (!chatId || !roomId) return;
        connectSocket();

        const handleNewMsg = (newMsg) => {
            if (!newMsg || String(newMsg.chatId) !== String(chatId)) return;

            setAllChat((prev) => {
                if (prev.some((msg) => String(msg._id) === String(newMsg._id))) {
                    return prev;
                }
                return [...prev, newMsg];
            });

            const isFromMe =
                currentUser?._id &&
                String(newMsg.senderId) === String(currentUser._id);

            if (!isFromMe && isTabVisibleRef.current) {
                socket.emit("mark-seen", { chatId, roomId });
                dispatch(clearConnectionUnread(chatId));
            }

            if (isFromMe || isNearBottomRef.current) {
                requestAnimationFrame(() => scrollToBottom("smooth"));
            } else {
                setNewMsgIndicator(true);
            }
        };

        const handleDeleteMsg = (deletedMsgId) => {
            setAllChat((prev) =>
                prev.filter((msg) => String(msg._id) !== String(deletedMsgId))
            );
            setEditingId((prevId) =>
                String(prevId) === String(deletedMsgId) ? null : prevId
            );
        };

        const handleUpdateMsg = ({ editMessage, msgID }) => {
            if (!editMessage) return;
            setAllChat((prev) =>
                prev.map((msg) =>
                    String(msg._id) === String(msgID) ? editMessage : msg
                )
            );
            setEditingId(null);
            setEditText("");
        };

        const handleBulkMessageStatus = ({
            chatId: eventChatId,
            messageIds,
            status,
        }) => {
            if (eventChatId && String(eventChatId) !== String(chatId)) return;
            if (!Array.isArray(messageIds)) return;

            const rank = { sent: 0, delivered: 1, seen: 2 };
            const idSet = new Set(messageIds.map(String));

            setAllChat((prev) =>
                prev.map((msg) => {
                    if (!idSet.has(String(msg._id))) return msg;
                    const currentRank = rank[msg.status] ?? 0;
                    const nextRank = rank[status] ?? 0;
                    return nextRank > currentRank ? { ...msg, status } : msg;
                })
            );
        };

        const handleSocketError = (msg) => {
            if (typeof msg === "string" && msg) {
                setErrorBanner(msg);
            }
        };

        socket.on("new-message", handleNewMsg);
        socket.on("deleted-msgId", handleDeleteMsg);
        socket.on("updated-msg", handleUpdateMsg);
        socket.on("message-status-bulk", handleBulkMessageStatus);
        socket.on("error", handleSocketError);

        socket.emit("join-room", roomId);
        if (isTabVisibleRef.current) {
            socket.emit("mark-seen", { chatId, roomId });
            dispatch(clearConnectionUnread(chatId));
        }

        fetchInitialMessages();

        return () => {
            socket.emit("leave-room", roomId);
            socket.off("new-message", handleNewMsg);
            socket.off("deleted-msgId", handleDeleteMsg);
            socket.off("updated-msg", handleUpdateMsg);
            socket.off("message-status-bulk", handleBulkMessageStatus);
            socket.off("error", handleSocketError);
        };
    }, [chatId, roomId, currentUser?._id, fetchInitialMessages, dispatch, scrollToBottom]);

    const handleConfirmDelete = useCallback(() => {
        if (!deleteTargetId || !roomId) return;
        setIsDeleting(true);

        socket.emit(
            "delete-message",
            { msgId: deleteTargetId, roomId },
            (ack) => {
                setIsDeleting(false);
                setDeleteTargetId(null);
                if (ack && !ack.ok) {
                    setErrorBanner(ack.error || "Failed to delete message.");
                }
            }
        );
    }, [deleteTargetId, roomId]);

    const handleCopyText = useCallback(async (msg) => {
        if (!msg?.message) return;
        try {
            await navigator.clipboard.writeText(msg.message);
            setCopiedId(msg._id);
            setTimeout(() => {
                setCopiedId((curr) => (curr === msg._id ? null : curr));
            }, 1500);
        } catch {
            setErrorBanner("Could not copy text to clipboard.");
        }
    }, []);

    const handleEditClick = useCallback((chat) => {
        setEditingId(chat._id);
        setEditText(chat.message || "");
    }, []);

    const handleEditCancel = useCallback(() => {
        setEditingId(null);
        setEditText("");
    }, []);

    const handleEditSubmit = useCallback(() => {
        const trimmed = editText.trim();
        if (!trimmed || !editingId || !roomId) return;

        const originalMsg = allChat.find((msg) => msg._id === editingId);
        if (originalMsg && originalMsg.message === trimmed) {
            handleEditCancel();
            return;
        }

        socket.emit(
            "edit-msg",
            { editingId, editText: trimmed, roomId },
            (ack) => {
                if (ack && !ack.ok) {
                    setErrorBanner(ack.error || "Failed to update message.");
                }
            }
        );
    }, [editText, editingId, roomId, allChat, handleEditCancel]);

    const handleEditKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleEditSubmit();
        } else if (e.key === "Escape") {
            handleEditCancel();
        }
    };

    const handleSaveHeaderNickname = async (e) => {
        e.preventDefault();
        const trimmed = headerNickDraft.trim();
        if (trimmed.length > 50) {
            setErrorBanner("Nickname must be 50 characters or fewer.");
            return;
        }
        setSavingHeaderNick(true);
        try {
            const res = await axios.put(
                `${Base_URL}/chat/nickname/${chatId}`,
                { nickname: trimmed },
                { withCredentials: true }
            );
            const data = res.data?.data;
            dispatch(
                updateConnectionNickname({
                    chatId,
                    savedAs: data?.savedAs || trimmed || actualPeerName,
                    customNickname: data?.customNickname ?? trimmed,
                })
            );
            setIsEditingHeaderNick(false);
        } catch (err) {
            setErrorBanner(
                err.response?.data?.message || "Failed to update nickname."
            );
        } finally {
            setSavingHeaderNick(false);
        }
    };

    const chatWithMeta = useMemo(() => {
        return allChat.map((chat, index) => {
            const currentDate = new Date(chat.createdAt).toDateString();
            const prevDate =
                index > 0
                    ? new Date(allChat[index - 1].createdAt).toDateString()
                    : null;

            return {
                ...chat,
                isMe:
                    currentUser?._id &&
                    String(chat.senderId) === String(currentUser._id),
                showDateSeparator: currentDate !== prevDate,
            };
        });
    }, [allChat, currentUser?._id]);

    if (!chatId) return null;

    return (
        <div className="h-dvh w-full flex bg-white overflow-hidden">
            {/* Desktop Split-View Sidebar */}
            <Sidebar
                activeChatId={chatId}
                className="hidden md:flex w-88 lg:w-96 shrink-0"
            />

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col min-w-0 h-full bg-slate-50 relative">
                {/* Header */}
                <header className="w-full bg-white border-b border-slate-200 px-3 md:px-5 py-3 flex items-center gap-3 shrink-0 z-10">
                    <button
                        type="button"
                        onClick={() => navigate("/allcontacts")}
                        aria-label="Back to chats"
                        className="md:hidden -ml-1 p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>

                    <Avatar
                        src={peerUser?.avatar}
                        name={memberName}
                        size="md"
                        isOnline={peerStatus.isOnline}
                        showStatus={true}
                    />

                    <div className="min-w-0 flex-1">
                        {isEditingHeaderNick ? (
                            <form
                                onSubmit={handleSaveHeaderNickname}
                                className="flex items-center gap-1.5 max-w-xs"
                            >
                                <input
                                    type="text"
                                    autoFocus
                                    maxLength={50}
                                    value={headerNickDraft}
                                    onChange={(e) => setHeaderNickDraft(e.target.value)}
                                    placeholder={actualPeerName || "Nickname"}
                                    className="flex-1 min-w-0 px-2.5 py-1 text-sm rounded-lg border border-violet-400 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                                />
                                <button
                                    type="submit"
                                    disabled={savingHeaderNick}
                                    className="p-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
                                    title="Save nickname"
                                >
                                    <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditingHeaderNick(false)}
                                    className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                                    title="Cancel"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </form>
                        ) : (
                            <>
                                <div className="flex items-center gap-1.5">
                                    <h2 className="text-sm md:text-base font-semibold text-slate-900 truncate leading-tight">
                                        {memberName}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setHeaderNickDraft(
                                                matchedConnection?.customNickname ||
                                                    memberName
                                            );
                                            setIsEditingHeaderNick(true);
                                        }}
                                        title="Edit contact nickname"
                                        aria-label="Edit contact nickname"
                                        className="p-1 rounded-md text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors cursor-pointer shrink-0"
                                    >
                                        <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <p
                                    className={`text-xs truncate flex items-center gap-1.5 mt-0.5 ${
                                        isPeerTyping
                                            ? "text-violet-600 font-medium"
                                            : peerStatus.isOnline
                                            ? "text-emerald-600 font-medium"
                                            : "text-slate-500"
                                    }`}
                                >
                                    {isPeerTyping
                                        ? "typing..."
                                        : peerStatus.isOnline
                                        ? "Online"
                                        : formatLastSeen(peerStatus.lastSeen)}
                                    {actualPeerName &&
                                        memberName.toLowerCase() !==
                                            actualPeerName.toLowerCase() && (
                                            <span className="text-slate-400 font-normal">
                                                · {actualPeerName}
                                            </span>
                                        )}
                                </p>
                            </>
                        )}
                    </div>
                </header>

                {/* Error Banner */}
                {errorBanner && (
                    <div className="mx-4 mt-2.5 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2 shrink-0">
                        <span className="flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            {errorBanner}
                        </span>
                        <button
                            type="button"
                            onClick={() => setErrorBanner("")}
                            className="p-0.5 rounded hover:bg-red-100 cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}

                {/* Messages Scroll Area */}
                <div
                    ref={scrollContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto px-3 md:px-8 py-4 space-y-2"
                >
                    {isLoading ? (
                        <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-400">
                            <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
                            <p className="text-xs font-medium">Loading messages...</p>
                        </div>
                    ) : (
                        <>
                            {hasMoreOlder && (
                                <div className="flex justify-center pb-2">
                                    <button
                                        type="button"
                                        disabled={loadingOlder}
                                        onClick={loadOlderMessages}
                                        className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
                                    >
                                        {loadingOlder
                                            ? "Loading older messages..."
                                            : "Load older messages"}
                                    </button>
                                </div>
                            )}

                            {chatWithMeta.length === 0 && (
                                <div className="h-full flex flex-col items-center justify-center px-6 text-center py-12">
                                    <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
                                        <MessageSquare className="w-5 h-5" />
                                    </div>
                                    <p className="text-sm font-semibold text-slate-700">
                                        No messages yet
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Say hello to start your conversation with{" "}
                                        {memberName}.
                                    </p>
                                </div>
                            )}

                            {chatWithMeta.map((chat) => {
                                const { isMe, showDateSeparator } = chat;
                                const isEditingThis = editingId === chat._id;
                                const isImage =
                                    chat.attachment?.url &&
                                    chat.attachment?.fileType === "image";
                                const isFile =
                                    chat.attachment?.url &&
                                    chat.attachment?.fileType !== "image";

                                return (
                                    <React.Fragment key={chat._id}>
                                        {showDateSeparator && (
                                            <div className="w-full flex justify-center my-3 sticky top-1 z-10 pointer-events-none">
                                                <span className="px-3 py-1 rounded-full bg-white/95 border border-slate-200 text-[11px] font-medium text-slate-500 shadow-2xs">
                                                    {formatDateLabel(chat.createdAt)}
                                                </span>
                                            </div>
                                        )}

                                        <div
                                            className={`group/row w-full flex items-end gap-1.5 ${
                                                isMe ? "justify-end" : "justify-start"
                                            }`}
                                        >
                                            {/* Actions for own messages (left of bubble) */}
                                            {isMe && !isEditingThis && (
                                                <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover/row:opacity-100 transition-opacity shrink-0 mb-1">
                                                    {chat.message && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyText(chat)}
                                                            title="Copy message"
                                                            aria-label="Copy message"
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                                        >
                                                            {copiedId === chat._id ? (
                                                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                            ) : (
                                                                <Copy className="w-3.5 h-3.5" />
                                                            )}
                                                        </button>
                                                    )}

                                                    {chat.message && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleEditClick(chat)}
                                                            title="Edit message"
                                                            aria-label="Edit message"
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors cursor-pointer"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTargetId(chat._id)}
                                                        title="Delete message"
                                                        aria-label="Delete message"
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            )}

                                            {/* Message Bubble */}
                                            <div
                                                className={`relative max-w-[85%] sm:max-w-[72%] md:max-w-[58%] px-3.5 py-2.5 ${
                                                    isMe
                                                        ? "bg-violet-50 border border-violet-100 text-slate-900 rounded-2xl rounded-br-sm"
                                                        : "bg-white border border-slate-200/90 text-slate-800 rounded-2xl rounded-bl-sm shadow-2xs"
                                                }`}
                                            >
                                                {isEditingThis ? (
                                                    <div className="space-y-2 min-w-52">
                                                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-violet-700">
                                                            <Pencil className="w-3 h-3" />
                                                            <span>Editing message</span>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            autoFocus
                                                            value={editText}
                                                            onChange={(e) =>
                                                                setEditText(e.target.value)
                                                            }
                                                            onKeyDown={handleEditKeyDown}
                                                            className="w-full px-3 py-1.5 rounded-lg bg-white border border-violet-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                                                        />
                                                        <div className="flex gap-1.5 justify-end">
                                                            <button
                                                                type="button"
                                                                onClick={handleEditCancel}
                                                                className="text-xs px-3 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 font-medium cursor-pointer"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={handleEditSubmit}
                                                                disabled={!editText.trim()}
                                                                className="text-xs px-3 py-1 rounded-md bg-violet-600 text-white font-semibold hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
                                                            >
                                                                Save
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {isImage && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setLightboxUrl(
                                                                        chat.attachment.url
                                                                    )
                                                                }
                                                                className="block mb-1.5 rounded-xl overflow-hidden border border-slate-200/80 cursor-zoom-in"
                                                            >
                                                                <img
                                                                    src={chat.attachment.url}
                                                                    alt={
                                                                        chat.attachment
                                                                            .fileName ||
                                                                        "Attachment"
                                                                    }
                                                                    className="max-w-65 max-h-65 object-cover"
                                                                />
                                                            </button>
                                                        )}

                                                        {isFile && (
                                                            <a
                                                                href={chat.attachment.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-2.5 p-2.5 mb-1.5 rounded-xl bg-white/80 border border-slate-200 hover:bg-white transition-colors"
                                                            >
                                                                <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                                                                    <FileText className="w-4 h-4" />
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-xs font-medium text-slate-800 truncate">
                                                                        {chat.attachment
                                                                            .fileName ||
                                                                            "Document"}
                                                                    </p>
                                                                    <p className="text-[11px] text-slate-500">
                                                                        {formatFileSize(
                                                                            chat.attachment.size
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                <Download className="w-4 h-4 text-slate-400 shrink-0" />
                                                            </a>
                                                        )}

                                                        {chat.message && (
                                                            <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
                                                                {chat.message}
                                                            </p>
                                                        )}

                                                        <div className="flex justify-end items-center gap-1.5 mt-1 text-[11px] text-slate-400">
                                                            {chat.isEdited && (
                                                                <span className="italic">
                                                                    edited
                                                                </span>
                                                            )}
                                                            <span>
                                                                {formatTime(chat.createdAt)}
                                                            </span>

                                                            {isMe && chat.status && (
                                                                <span
                                                                    title={
                                                                        chat.status === "seen"
                                                                            ? "Seen"
                                                                            : chat.status ===
                                                                              "delivered"
                                                                            ? "Delivered"
                                                                            : "Sent"
                                                                    }
                                                                    className="inline-flex items-center"
                                                                >
                                                                    {chat.status === "seen" ? (
                                                                        <CheckCheck className="w-3.5 h-3.5 text-blue-600" />
                                                                    ) : chat.status ===
                                                                      "delivered" ? (
                                                                        <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                                                                    ) : (
                                                                        <Check className="w-3.5 h-3.5 text-slate-400" />
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </div>

                                            {/* Copy action for received messages (right of bubble) */}
                                            {!isMe && chat.message && (
                                                <div className="flex items-center opacity-100 md:opacity-0 md:group-hover/row:opacity-100 transition-opacity shrink-0 mb-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyText(chat)}
                                                        title="Copy message"
                                                        aria-label="Copy message"
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                                    >
                                                        {copiedId === chat._id ? (
                                                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                        ) : (
                                                            <Copy className="w-3.5 h-3.5" />
                                                        )}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </React.Fragment>
                                );
                            })}
                        </>
                    )}

                    <div ref={chatEndRef} />
                </div>

                {/* Floating New Message Indicator when scrolled up */}
                {newMsgIndicator && (
                    <button
                        type="button"
                        onClick={() => scrollToBottom("smooth")}
                        className="absolute bottom-20 right-6 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-violet-600 text-white text-xs font-semibold shadow-lg hover:bg-violet-700 transition-all cursor-pointer"
                    >
                        <ArrowDown className="w-3.5 h-3.5" />
                        <span>New messages</span>
                    </button>
                )}

                {/* Input Bar */}
                <div className="w-full bg-white border-t border-slate-200 px-3 md:px-5 py-2.5 md:py-3 shrink-0">
                    <SendMsg roomId={roomId} chatId={chatId} />
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={Boolean(deleteTargetId)}
                title="Delete message?"
                message="This message will be permanently removed for both participants."
                confirmText="Delete"
                cancelText="Cancel"
                variant="danger"
                isLoading={isDeleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => !isDeleting && setDeleteTargetId(null)}
            />

            {/* Image Lightbox Modal */}
            {lightboxUrl && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setLightboxUrl(null)}
                >
                    <button
                        type="button"
                        onClick={() => setLightboxUrl(null)}
                        aria-label="Close image preview"
                        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                    >
                        <X className="w-6 h-6" />
                    </button>
                    <img
                        src={lightboxUrl}
                        alt="Full view"
                        onClick={(e) => e.stopPropagation()}
                        className="max-w-full max-h-[88vh] rounded-xl shadow-2xl object-contain"
                    />
                </div>
            )}
        </div>
    );
}

export default Chat;
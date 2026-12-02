import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
    MessageSquare,
    Users,
    Search,
    UserPlus,
    Pencil,
    Check,
    X,
    MessageCircle,
    AlertCircle,
} from "lucide-react";
import {
    getChatId,
    getCurrentUser,
    getPeerUser,
    getSavedAs,
    setActiveTab,
    setConnections,
    clearConnectionUnread,
    updateConnectionNickname,
    logout,
} from "../redux/auth/authSlice";
import { Base_URL } from "../config";
import { connectSocket } from "../socket";
import Avatar from "./Avatar";
import Profile from "./Profile";
import Logout from "./Logout";

const formatSidebarTime = (date) => {
    if (!date) return "";
    const d = new Date(date);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString([], { day: "2-digit", month: "short" });
};

const formatLastSeenShort = (date) => {
    if (!date) return "Offline";
    const diffMins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (diffMins < 1) return "Last seen just now";
    if (diffMins < 60) return `Last seen ${diffMins}m ago`;
    const d = new Date(date);
    return `Last seen ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
};

function Sidebar({ activeChatId = null, className = "" }) {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const {
        currentUser,
        connections,
        connectionsLoaded,
        activeTab,
    } = useSelector((state) => state.auth);

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(!connectionsLoaded);
    const [fetchError, setFetchError] = useState("");

    // Inline nickname editing state inside Contacts tab
    const [editingChatId, setEditingChatId] = useState(null);
    const [nicknameDraft, setNicknameDraft] = useState("");
    const [savingNickname, setSavingNickname] = useState(false);
    const [nicknameError, setNicknameError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadConnections = async () => {
            if (!connectionsLoaded) setLoading(true);
            setFetchError("");

            try {
                // Ensure currentUser is loaded even when opening in a fresh tab
                if (!currentUser) {
                    const userRes = await axios.get(`${Base_URL}/user/getUser`, {
                        withCredentials: true,
                    });
                    if (cancelled) return;
                    const user = userRes.data?.data?.user;
                    if (user) {
                        sessionStorage.setItem("currentUser", JSON.stringify(user));
                        dispatch(getCurrentUser(user));
                        connectSocket();
                    }
                } else {
                    connectSocket();
                }

                const res = await axios.get(`${Base_URL}/chat/getAllConnections`, {
                    withCredentials: true,
                });
                if (!cancelled) {
                    dispatch(setConnections(res.data?.data || []));
                }
            } catch (err) {
                if (cancelled) return;
                if (err.response?.status === 401) {
                    dispatch(logout());
                    navigate("/");
                    return;
                }
                setFetchError(
                    err.response?.data?.message || "Failed to load conversations."
                );
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadConnections();
        return () => {
            cancelled = true;
        };
    }, [dispatch, navigate, connectionsLoaded, currentUser]);

    const handleOpenChat = (member) => {
        const displayName = member.savedAs || member.user?.fullName || "";
        dispatch(getPeerUser(member.user));
        dispatch(getChatId(member.chatId));
        dispatch(getSavedAs(displayName));
        dispatch(clearConnectionUnread(member.chatId));

        sessionStorage.setItem("peerUser", JSON.stringify(member.user));
        sessionStorage.setItem("chatId", member.chatId);
        sessionStorage.setItem("savedAs", displayName);

        navigate(`/chat/${member.chatId}`);
    };

    const startEditingNickname = (e, member) => {
        e.stopPropagation();
        setEditingChatId(member.chatId);
        setNicknameDraft(member.customNickname || member.savedAs || "");
        setNicknameError("");
    };

    const cancelEditingNickname = (e) => {
        e?.stopPropagation();
        setEditingChatId(null);
        setNicknameDraft("");
        setNicknameError("");
    };

    const saveNickname = async (e, member) => {
        e?.stopPropagation();
        const trimmed = nicknameDraft.trim();
        if (trimmed.length > 50) {
            setNicknameError("Nickname must be 50 characters or fewer.");
            return;
        }

        setSavingNickname(true);
        setNicknameError("");

        try {
            const res = await axios.put(
                `${Base_URL}/chat/nickname/${member.chatId}`,
                { nickname: trimmed },
                { withCredentials: true }
            );

            const data = res.data?.data;
            dispatch(
                updateConnectionNickname({
                    chatId: member.chatId,
                    savedAs: data?.savedAs || trimmed || member.user?.fullName,
                    customNickname: data?.customNickname ?? trimmed,
                })
            );
            setEditingChatId(null);
            setNicknameDraft("");
        } catch (err) {
            setNicknameError(
                err.response?.data?.message || "Failed to update nickname."
            );
        } finally {
            setSavingNickname(false);
        }
    };

    const totalUnreadChats = useMemo(
        () => connections.filter((c) => (c.unreadCount || 0) > 0).length,
        [connections]
    );

    const filteredChats = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return connections;
        return connections.filter((c) => {
            const saved = (c.savedAs || "").toLowerCase();
            const actual = (c.actualName || c.user?.fullName || "").toLowerCase();
            const phone = String(c.user?.phoneNum || "");
            const lastText = (c.lastMessage?.text || "").toLowerCase();
            return (
                saved.includes(q) ||
                actual.includes(q) ||
                phone.includes(q) ||
                lastText.includes(q)
            );
        });
    }, [connections, search]);

    const sortedContacts = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = q
            ? connections.filter((c) => {
                  const saved = (c.savedAs || "").toLowerCase();
                  const actual = (c.actualName || c.user?.fullName || "").toLowerCase();
                  const phone = String(c.user?.phoneNum || "");
                  return saved.includes(q) || actual.includes(q) || phone.includes(q);
              })
            : [...connections];

        return list.sort((a, b) =>
            (a.savedAs || a.user?.fullName || "").localeCompare(
                b.savedAs || b.user?.fullName || ""
            )
        );
    }, [connections, search]);

    return (
        <aside
            className={`flex flex-col h-full bg-white border-r border-slate-200 ${className}`}
        >
            {/* Top Brand Header */}
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center shadow-xs shrink-0">
                        <MessageCircle className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-base font-bold text-slate-900 tracking-tight leading-tight">
                            MsgMe
                        </h1>
                        <p className="text-[11px] text-slate-500 leading-tight">
                            Direct Messaging
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => navigate("/addNewContact")}
                        title="Add New Contact"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add</span>
                    </button>
                    <Logout compact={true} />
                </div>
            </div>

            {/* Navigation Tabs: Chats | Contacts */}
            <div className="px-3 pt-3 pb-2 shrink-0">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
                    <button
                        type="button"
                        onClick={() => dispatch(setActiveTab("chats"))}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            activeTab === "chats"
                                ? "bg-white text-violet-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chats</span>
                        {totalUnreadChats > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 text-[10px] rounded-full bg-violet-600 text-white font-bold leading-none">
                                {totalUnreadChats}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => dispatch(setActiveTab("contacts"))}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            activeTab === "contacts"
                                ? "bg-white text-violet-600 shadow-2xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        <Users className="w-3.5 h-3.5" />
                        <span>Contacts</span>
                        <span className="text-[11px] text-slate-400 font-medium">
                            ({connections.length})
                        </span>
                    </button>
                </div>
            </div>

            {/* Search Input */}
            <div className="px-3 pb-2.5 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100/80 border border-slate-200/70 focus-within:bg-white focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/15 transition-all">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                        type="text"
                        placeholder={
                            activeTab === "chats"
                                ? "Search conversations..."
                                : "Search contacts by name or phone..."
                        }
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                            className="p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Error Banner */}
            {fetchError && (
                <div className="mx-3 mt-2.5 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{fetchError}</span>
                </div>
            )}

            {/* List Area */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {loading ? (
                    <div className="p-3 space-y-3">
                        {[1, 2, 3, 4].map((item) => (
                            <div key={item} className="flex items-center gap-3 p-2">
                                <div className="w-11 h-11 rounded-full bg-slate-200 animate-pulse shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3.5 w-32 bg-slate-200 rounded animate-pulse" />
                                    <div className="h-3 w-44 bg-slate-100 rounded animate-pulse" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : activeTab === "chats" ? (
                    filteredChats.length > 0 ? (
                        filteredChats.map((member) => {
                            const isActive =
                                activeChatId &&
                                String(activeChatId) === String(member.chatId);
                            const isOnline = member.user?.status === "online";
                            const displayName =
                                member.savedAs || member.user?.fullName || "User";
                            const isLastFromMe =
                                currentUser?._id &&
                                String(member.lastMessage?.sender) ===
                                    String(currentUser._id);

                            return (
                                <div
                                    key={member.chatId}
                                    onClick={() => handleOpenChat(member)}
                                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                                        isActive
                                            ? "bg-violet-50/90 border-l-3 border-l-violet-600"
                                            : "hover:bg-slate-50"
                                    }`}
                                >
                                    <Avatar
                                        src={member.user?.avatar}
                                        name={displayName}
                                        size="md"
                                        isOnline={isOnline}
                                        showStatus={true}
                                    />

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p
                                                className={`text-sm font-semibold truncate ${
                                                    isActive
                                                        ? "text-violet-900"
                                                        : "text-slate-900"
                                                }`}
                                            >
                                                {displayName}
                                            </p>
                                            <span className="text-[11px] text-slate-400 shrink-0">
                                                {formatSidebarTime(
                                                    member.lastMessage?.sentAt
                                                )}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 mt-0.5">
                                            <p className="text-xs text-slate-500 truncate">
                                                {member.lastMessage?.text ? (
                                                    <>
                                                        {isLastFromMe && (
                                                            <span className="text-slate-400 mr-1">
                                                                You:
                                                            </span>
                                                        )}
                                                        {member.lastMessage.text}
                                                    </>
                                                ) : (
                                                    <span className="italic text-slate-400">
                                                        No messages yet
                                                    </span>
                                                )}
                                            </p>

                                            {(member.unreadCount || 0) > 0 && (
                                                <span className="px-1.5 py-0.5 min-w-5 text-center rounded-full bg-violet-600 text-white text-[10px] font-bold leading-none shrink-0">
                                                    {member.unreadCount > 99
                                                        ? "99+"
                                                        : member.unreadCount}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                                <MessageSquare className="w-5 h-5" />
                            </div>
                            <p className="text-sm font-semibold text-slate-700">
                                {search
                                    ? "No matching conversations"
                                    : "No conversations yet"}
                            </p>
                            <p className="text-xs text-slate-500 mt-1 mb-4">
                                {search
                                    ? "Try searching with a different name or number."
                                    : "Add a contact to start your first 1:1 chat."}
                            </p>
                            {!search && (
                                <button
                                    type="button"
                                    onClick={() => navigate("/addNewContact")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700 transition-colors cursor-pointer"
                                >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    Add Contact
                                </button>
                            )}
                        </div>
                    )
                ) : sortedContacts.length > 0 ? (
                    sortedContacts.map((member) => {
                        const isOnline = member.user?.status === "online";
                        const displayName =
                            member.savedAs || member.user?.fullName || "User";
                        const actualName =
                            member.actualName || member.user?.fullName || "";
                        const showActualSub =
                            actualName &&
                            displayName.toLowerCase() !== actualName.toLowerCase();
                        const isEditing =
                            String(editingChatId) === String(member.chatId);

                        return (
                            <div
                                key={member.chatId}
                                onClick={() => !isEditing && handleOpenChat(member)}
                                className="px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                                <div className="flex items-start gap-3">
                                    <Avatar
                                        src={member.user?.avatar}
                                        name={displayName}
                                        size="md"
                                        isOnline={isOnline}
                                        showStatus={true}
                                    />

                                    <div className="flex-1 min-w-0">
                                        {isEditing ? (
                                            <div
                                                className="space-y-2"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    maxLength={50}
                                                    value={nicknameDraft}
                                                    onChange={(e) =>
                                                        setNicknameDraft(e.target.value)
                                                    }
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter") {
                                                            e.preventDefault();
                                                            saveNickname(e, member);
                                                        } else if (e.key === "Escape") {
                                                            cancelEditingNickname(e);
                                                        }
                                                    }}
                                                    placeholder={`Nickname (default: ${actualName})`}
                                                    className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-violet-400 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                                                />
                                                {nicknameError && (
                                                    <p className="text-[11px] text-red-600">
                                                        {nicknameError}
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={savingNickname}
                                                        onClick={(e) =>
                                                            saveNickname(e, member)
                                                        }
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
                                                    >
                                                        <Check className="w-3 h-3" />
                                                        {savingNickname ? "Saving..." : "Save"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={savingNickname}
                                                        onClick={cancelEditingNickname}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-medium hover:bg-slate-200 cursor-pointer"
                                                    >
                                                        <X className="w-3 h-3" />
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                                        {displayName}
                                                    </p>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) =>
                                                                startEditingNickname(
                                                                    e,
                                                                    member
                                                                )
                                                            }
                                                            title="Edit nickname"
                                                            aria-label="Edit nickname"
                                                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors cursor-pointer"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {showActualSub && (
                                                    <p className="text-[11px] text-slate-500 truncate">
                                                        Account name: {actualName}
                                                    </p>
                                                )}

                                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                                    <p className="text-xs text-slate-500 truncate">
                                                        {member.user?.phoneNum}
                                                    </p>
                                                    <span
                                                        className={`text-[11px] shrink-0 ${
                                                            isOnline
                                                                ? "text-emerald-600 font-medium"
                                                                : "text-slate-400"
                                                        }`}
                                                    >
                                                        {isOnline
                                                            ? "Online"
                                                            : formatLastSeenShort(
                                                                  member.user?.lastSeen
                                                              )}
                                                    </span>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                            <Users className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-semibold text-slate-700">
                            {search ? "No matching contacts" : "Your contact list is empty"}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 mb-4">
                            {search
                                ? "Try a different name or phone number."
                                : "Add someone by their phone number and set a custom nickname."}
                        </p>
                        {!search && (
                            <button
                                type="button"
                                onClick={() => navigate("/addNewContact")}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700 transition-colors cursor-pointer"
                            >
                                <UserPlus className="w-3.5 h-3.5" />
                                Add Contact
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Bottom Current User Profile Footer */}
            <div className="p-3 border-t border-slate-200 bg-white shrink-0">
                <Profile />
            </div>
        </aside>
    );
}

export default Sidebar;

import dotenv from "dotenv";
dotenv.config({
    path: "./.env",
});

import mongoose from "mongoose";
import { createServer } from "node:http";
import { Server } from "socket.io";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import socketAuth from "./middlewares/socketAuth.middleware.js";
import {
    deleteMsg,
    editMsg,
    sendMsg,
    verifyChatMembership,
} from "./controllers/message.controller.js";
import Chat from "./models/chats.model.js";
import Message from "./models/message.model.js";
import User from "./models/user.model.js";

const server = createServer(app);

const allowedOrigins = [
    process.env.LOCAL_URL,
    process.env.VITE_FRONTEND_URL,
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:5173"] : []),
].filter(Boolean);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
        credentials: true,
    },
});

app.set("io", io);
io.use(socketAuth);

// Single-instance in-memory connection tracking:
// Map<userId, Set<socketId>>
const onlineUsers = new Map();

// Short grace period on unexpected/refresh disconnects so F5 doesn't flicker offline->online
const OFFLINE_GRACE_MS = 2500;
const offlineTimers = new Map(); // Map<userId, timeoutHandle>

// Typing debounce timers per room: Map<roomId, Map<userId, timeoutHandle>>
const typingTimers = new Map();

const clearTypingTimer = (roomId, userId) => {
    const key = String(roomId);
    const roomTimers = typingTimers.get(key);
    if (!roomTimers) return;
    const existing = roomTimers.get(userId);
    if (existing) clearTimeout(existing);
    roomTimers.delete(userId);
    if (roomTimers.size === 0) typingTimers.delete(key);
};

const clearAllTypingTimersForUser = (userId) => {
    for (const [roomId, roomTimers] of typingTimers.entries()) {
        if (roomTimers.has(userId)) {
            clearTimeout(roomTimers.get(userId));
            roomTimers.delete(userId);
            io.to(roomId).emit("user-stop-typing", { userId, roomId });
            if (roomTimers.size === 0) typingTimers.delete(roomId);
        }
    }
};

const getContactIdsForUser = async (userId) => {
    const chats = await Chat.find({ members: userId }).select("members").lean();
    const contactSet = new Set();
    chats.forEach((chat) => {
        (chat.members || []).forEach((memberId) => {
            const idStr = memberId.toString();
            if (idStr !== userId) {
                contactSet.add(idStr);
            }
        });
    });
    return Array.from(contactSet);
};

const emitPresenceToContacts = async (userId, payload) => {
    const contactIds = await getContactIdsForUser(userId);
    contactIds.forEach((contactId) => {
        io.to(`user:${contactId}`).emit("user-status", payload);
    });
};

const markUserOffline = async (userId) => {
    // Abort if user reconnected before the grace timer fired
    if (onlineUsers.has(userId) && onlineUsers.get(userId).size > 0) {
        return;
    }

    const lastSeen = new Date();
    const offlineUser = await User.findByIdAndUpdate(
        userId,
        { status: "offline", lastSeen },
        { new: true }
    );

    if (offlineUser) {
        await emitPresenceToContacts(userId, {
            userId,
            status: "offline",
            lastSeen: offlineUser.lastSeen,
        });
    }
};

const disconnectSessionSockets = async (userId, jti = null) => {
    const socketsSet = onlineUsers.get(userId);
    if (!socketsSet) return;

    const toDisconnect = [];
    for (const socketId of socketsSet) {
        const s = io.sockets.sockets.get(socketId);
        if (!s) continue;
        if (!jti || s.tokenJti === jti) {
            toDisconnect.push(s);
        }
    }

    toDisconnect.forEach((s) => {
        s.data.forceLogout = true;
        socketsSet.delete(s.id);
        s.disconnect(true);
    });

    if (socketsSet.size === 0) {
        onlineUsers.delete(userId);
        const pending = offlineTimers.get(userId);
        if (pending) {
            clearTimeout(pending);
            offlineTimers.delete(userId);
        }
        clearAllTypingTimersForUser(userId);
        await markUserOffline(userId);
    }
};

app.set("disconnectSessionSockets", disconnectSessionSockets);

// Deliver pending "sent" messages when a recipient comes online
const syncPendingDeliveriesForUser = async (userId) => {
    const chats = await Chat.find({ members: userId }).select("_id members").lean();
    if (!chats.length) return;

    const chatIds = chats.map((c) => c._id);
    const pendingMsgs = await Message.find({
        chatId: { $in: chatIds },
        senderId: { $ne: userId },
        status: "sent",
    })
        .select("_id chatId senderId")
        .lean();

    if (!pendingMsgs.length) return;

    const now = new Date();
    const pendingIds = pendingMsgs.map((m) => m._id);

    await Message.updateMany(
        { _id: { $in: pendingIds }, status: "sent" },
        { $set: { status: "delivered", deliveredAt: now } }
    );

    // Group by chatId to notify participants accurately
    const byChat = new Map();
    pendingMsgs.forEach((m) => {
        const cId = m.chatId.toString();
        if (!byChat.has(cId)) {
            byChat.set(cId, { senderId: m.senderId.toString(), messageIds: [] });
        }
        byChat.get(cId).messageIds.push(m._id);
    });

    for (const [chatId, info] of byChat.entries()) {
        io.to(`user:${info.senderId}`).emit("message-status-bulk", {
            chatId,
            messageIds: info.messageIds,
            status: "delivered",
        });
        io.to(`user:${userId}`).emit("message-status-bulk", {
            chatId,
            messageIds: info.messageIds,
            status: "delivered",
        });
    }
};

io.on("connection", async (socket) => {
    const currentUserId = socket.user?._id?.toString();
    if (!currentUserId) {
        socket.disconnect(true);
        return;
    }

    // Personal room for user-targeted events (messages, status updates, presence)
    socket.join(`user:${currentUserId}`);

    // Cancel any pending offline grace timer if the user just refreshed/reconnected
    const pendingOffline = offlineTimers.get(currentUserId);
    if (pendingOffline) {
        clearTimeout(pendingOffline);
        offlineTimers.delete(currentUserId);
    }

    if (!onlineUsers.has(currentUserId)) {
        onlineUsers.set(currentUserId, new Set());
    }
    onlineUsers.get(currentUserId).add(socket.id);

    if (onlineUsers.get(currentUserId).size === 1) {
        try {
            const onlineUser = await User.findByIdAndUpdate(
                currentUserId,
                { status: "online" },
                { new: true }
            );
            if (onlineUser) {
                await emitPresenceToContacts(currentUserId, {
                    userId: currentUserId,
                    status: "online",
                    lastSeen: onlineUser.lastSeen,
                });
            }
        } catch (error) {
            console.error("Error setting user online:", error.message);
        }
    }

    // Transition any messages sent while offline to "delivered" now that user has an active socket
    syncPendingDeliveriesForUser(currentUserId).catch((err) =>
        console.error("Pending delivery sync error:", err.message)
    );

    socket.on("get-status", async ({ userId } = {}) => {
        try {
            if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return;
            const targetId = String(userId);

            if (targetId !== currentUserId) {
                const sharedChat = await Chat.exists({
                    members: { $all: [currentUserId, targetId] },
                });
                if (!sharedChat) return;
            }

            if (onlineUsers.has(targetId) && onlineUsers.get(targetId).size > 0) {
                socket.emit("user-status", { userId: targetId, status: "online" });
                return;
            }

            const user = await User.findById(targetId).select("lastSeen");
            socket.emit("user-status", {
                userId: targetId,
                status: "offline",
                lastSeen: user?.lastSeen ?? null,
            });
        } catch (error) {
            console.error("Get status error:", error.message);
        }
    });

    socket.on("join-room", async (roomId, ack) => {
        try {
            if (!roomId) {
                if (typeof ack === "function") ack({ ok: false, error: "Room ID is required" });
                return;
            }

            await verifyChatMembership(roomId, currentUserId);
            await socket.join(String(roomId));

            if (typeof ack === "function") ack({ ok: true, roomId: String(roomId) });
        } catch (error) {
            const msg = error?.message || "Unauthorized room access";
            socket.emit("error", msg);
            if (typeof ack === "function") ack({ ok: false, error: msg });
        }
    });

    socket.on("send-message", async ({ chatId, message, roomId } = {}, ack) => {
        try {
            if (!chatId || !message?.trim()) {
                const msg = "Chat ID and message content are required";
                if (typeof ack === "function") ack({ ok: false, error: msg });
                return;
            }

            if (roomId && String(roomId) !== String(chatId)) {
                throw new Error("Room ID does not match Chat ID");
            }

            const { newMessage, chat, lastMessage } = await sendMsg(
                currentUserId,
                chatId,
                message
            );

            chat.members.forEach((memberId) => {
                const mId = memberId.toString();
                io.to(`user:${mId}`).emit("new-message", newMessage);
                io.to(`user:${mId}`).emit("chat-last-message", {
                    chatId: String(chatId),
                    lastMessage,
                });
            });

            clearTypingTimer(String(chatId), currentUserId);
            socket.to(String(chatId)).emit("user-stop-typing", {
                userId: currentUserId,
                roomId: String(chatId),
            });

            if (typeof ack === "function") {
                ack({ ok: true, message: newMessage });
            }
        } catch (err) {
            const msg = err?.message || "Failed to send message";
            socket.emit("error", msg);
            if (typeof ack === "function") ack({ ok: false, error: msg });
        }
    });

    // Reliable recipient receipt acknowledgement: sent -> delivered
    socket.on("ack-delivered", async ({ messageIds, messageId, chatId } = {}) => {
        try {
            const targetChatId = chatId;
            if (!targetChatId) return;

            const chat = await verifyChatMembership(targetChatId, currentUserId);

            const rawIds = Array.isArray(messageIds)
                ? messageIds
                : messageId
                ? [messageId]
                : [];
            const validIds = rawIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
            if (!validIds.length) return;

            const toDeliver = await Message.find({
                _id: { $in: validIds },
                chatId: targetChatId,
                senderId: { $ne: currentUserId },
                status: "sent",
            })
                .select("_id")
                .lean();

            if (!toDeliver.length) return;

            const deliveredIds = toDeliver.map((m) => m._id);
            await Message.updateMany(
                { _id: { $in: deliveredIds }, status: "sent" },
                { $set: { status: "delivered", deliveredAt: new Date() } }
            );

            chat.members.forEach((memberId) => {
                io.to(`user:${memberId.toString()}`).emit("message-status-bulk", {
                    chatId: String(targetChatId),
                    messageIds: deliveredIds,
                    status: "delivered",
                });
            });
        } catch (error) {
            console.error("Ack delivered error:", error.message);
        }
    });

    // Marks messages as seen only when recipient explicitly views the conversation
    socket.on("mark-seen", async ({ chatId, roomId } = {}) => {
        try {
            const targetChatId = chatId || roomId;
            if (!targetChatId) return;

            const chat = await verifyChatMembership(targetChatId, currentUserId);

            const unseen = await Message.find({
                chatId: targetChatId,
                senderId: { $ne: currentUserId },
                status: { $in: ["sent", "delivered"] },
            })
                .select("_id deliveredAt")
                .lean();

            if (!unseen.length) return;

            const now = new Date();
            const messageIds = unseen.map((m) => m._id);

            await Message.updateMany(
                { _id: { $in: messageIds }, status: { $ne: "seen" } },
                { $set: { status: "seen", seenAt: now } }
            );

            chat.members.forEach((memberId) => {
                io.to(`user:${memberId.toString()}`).emit("message-status-bulk", {
                    chatId: String(targetChatId),
                    messageIds,
                    status: "seen",
                });
            });
        } catch (error) {
            console.error("Mark seen error:", error.message);
        }
    });

    socket.on("delete-message", async ({ msgId, roomId } = {}, ack) => {
        try {
            if (!msgId) return;

            const { chatId, chat, updatedLastMessage } = await deleteMsg(
                msgId,
                currentUserId,
                roomId || null
            );

            chat.members.forEach((memberId) => {
                const mId = memberId.toString();
                io.to(`user:${mId}`).emit("deleted-msgId", msgId);
                io.to(`user:${mId}`).emit("chat-last-message", {
                    chatId,
                    lastMessage: updatedLastMessage,
                });
            });

            if (typeof ack === "function") ack({ ok: true, msgId });
        } catch (err) {
            const msg = err?.message || "Failed to delete message";
            socket.emit("error", msg);
            if (typeof ack === "function") ack({ ok: false, error: msg });
        }
    });

    socket.on("edit-msg", async ({ editingId: msgID, editText: newMsg, roomId } = {}, ack) => {
        try {
            if (!msgID || !newMsg?.trim()) return;

            const { updatedMsg, chatId, chat, updatedLastMessage } = await editMsg(
                msgID,
                newMsg,
                currentUserId,
                roomId || null
            );

            chat.members.forEach((memberId) => {
                const mId = memberId.toString();
                io.to(`user:${mId}`).emit("updated-msg", {
                    editMessage: updatedMsg,
                    msgID,
                });
                io.to(`user:${mId}`).emit("chat-last-message", {
                    chatId,
                    lastMessage: updatedLastMessage,
                });
            });

            if (typeof ack === "function") ack({ ok: true, message: updatedMsg });
        } catch (err) {
            const msg = err?.message || "Failed to edit message";
            socket.emit("error", msg);
            if (typeof ack === "function") ack({ ok: false, error: msg });
        }
    });

    socket.on("typing", ({ roomId } = {}) => {
        if (!roomId) return;
        const roomKey = String(roomId);
        if (!socket.rooms.has(roomKey)) return;

        socket.to(roomKey).emit("user-typing", { userId: currentUserId, roomId: roomKey });

        if (!typingTimers.has(roomKey)) typingTimers.set(roomKey, new Map());
        const roomTimers = typingTimers.get(roomKey);

        clearTimeout(roomTimers.get(currentUserId));
        const timeout = setTimeout(() => {
            socket.to(roomKey).emit("user-stop-typing", {
                userId: currentUserId,
                roomId: roomKey,
            });
            roomTimers.delete(currentUserId);
            if (roomTimers.size === 0) typingTimers.delete(roomKey);
        }, 3000);

        roomTimers.set(currentUserId, timeout);
    });

    socket.on("stop-typing", ({ roomId } = {}) => {
        if (!roomId) return;
        const roomKey = String(roomId);
        if (!socket.rooms.has(roomKey)) return;

        clearTypingTimer(roomKey, currentUserId);
        socket.to(roomKey).emit("user-stop-typing", {
            userId: currentUserId,
            roomId: roomKey,
        });
    });

    socket.on("leave-room", (roomId) => {
        try {
            if (!roomId) return;
            const roomKey = String(roomId);
            clearTypingTimer(roomKey, currentUserId);
            socket.to(roomKey).emit("user-stop-typing", {
                userId: currentUserId,
                roomId: roomKey,
            });
            socket.leave(roomKey);
        } catch (error) {
            console.error("Error leaving room:", error.message);
        }
    });

    socket.on("disconnect", async () => {
        try {
            clearAllTypingTimersForUser(currentUserId);

            const sockets = onlineUsers.get(currentUserId);
            if (!sockets) return;

            sockets.delete(socket.id);

            if (sockets.size === 0) {
                onlineUsers.delete(currentUserId);

                if (socket.data?.forceLogout) {
                    await markUserOffline(currentUserId);
                } else {
                    const timer = setTimeout(() => {
                        offlineTimers.delete(currentUserId);
                        markUserOffline(currentUserId).catch((err) =>
                            console.error("Offline update error:", err.message)
                        );
                    }, OFFLINE_GRACE_MS);

                    if (timer.unref) timer.unref();
                    offlineTimers.set(currentUserId, timer);
                }
            }
        } catch (error) {
            console.error("Error on disconnect:", error.message);
        }
    });
});

connectDB()
    .then(async () => {
        // Clear any stale "online" state left behind from an abrupt process restart
        await User.updateMany({ status: "online" }, { $set: { status: "offline" } });

        server.listen(process.env.PORT || 8000, () => {
            console.log(`Server is running on port ${process.env.PORT || 8000}`);
        });
    })
    .catch((error) => {
        console.error("Failed to connect DB:", error.message);
    });
import dotenv from "dotenv"
dotenv.config({
    path: "./.env"
})

import connectDB from "./db/index.js"
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { app } from "./app.js"
import socketAuth from "./middlewares/socketAuth.middleware.js";
import { deleteMsg, editMsg, sendMsg } from "./controllers/message.controller.js";
import Chat from "./models/chats.model.js";
import Message from "./models/message.model.js";
import User from "./models/user.model.js";


const server = createServer(app);


const io = new Server(server, {
    cors: {
        origin: [
            process.env.LOCAL_URL,
            process.env.VITE_FRONTEND_URL,
        ],
        methods: "GET,POST,PUT,DELETE,PATCH",
        credentials: true
    }
});

io.use(socketAuth)

// Tracks every active socket connection per user (Map<userId, Set<socketId>>).
// A user can have multiple tabs/devices open at once — we only want to flip
// them to "offline" once ALL of their sockets have disconnected, not the
// first one that closes.
const onlineUsers = new Map();

// Tracks live typing state per room so a stale "typing" indicator can't get
// stuck on if a "stop-typing" event is ever dropped (e.g. tab closed while
// mid-type). Map<roomId, Map<userId, timeoutHandle>>
const typingTimers = new Map();

const clearTypingTimer = (roomId, userId) => {
    const roomTimers = typingTimers.get(roomId);
    if (!roomTimers) return;
    const existing = roomTimers.get(userId);
    if (existing) clearTimeout(existing);
    roomTimers.delete(userId);
    if (roomTimers.size === 0) typingTimers.delete(roomId);
};


// socket io connection
io.on("connection", async (socket) => {
    const currentUserId = socket.user?._id?.toString();
    if (!currentUserId) {
        socket.disconnect();
        return;
    }

    // Register this connection against the user.
    if (!onlineUsers.has(currentUserId)) {
        onlineUsers.set(currentUserId, new Set());
    }
    onlineUsers.get(currentUserId).add(socket.id);

    // Only the FIRST active connection for this user flips them online and
    // broadcasts it — a second tab opening shouldn't re-trigger this.
    if (onlineUsers.get(currentUserId).size === 1) {
        try {
            const onlineUser = await User.findByIdAndUpdate(
                currentUserId,
                { status: "online" },
                { new: true }
            );
            if (onlineUser) {
                io.emit("user-status", { userId: currentUserId, status: "online" });
                console.log(`${onlineUser.fullName || currentUserId} is online`);
            }
        } catch (error) {
            console.error("Error setting user online:", error);
        }
    }

    // Lets a client ask for a peer's current status on demand — e.g. when
    // opening a chat, so the header doesn't wait for the next status change
    // event to know whether the other person is online right now.
    socket.on("get-status", async ({ userId }) => {
        try {
            if (!userId) return;

            if (onlineUsers.has(userId)) {
                socket.emit("user-status", { userId, status: "online" });
                return;
            }

            const user = await User.findById(userId).select("status lastSeen");
            socket.emit("user-status", {
                userId,
                status: "offline",
                lastSeen: user?.lastSeen ?? null,
            });
        } catch (error) {
            console.error("Get status error:", error);
        }
    });

    socket.on("join-room", (roomId) => {
        try {
            if (!roomId) return;
            socket.join(roomId);
            console.log(`User joined roomId: ${roomId}`);
        } catch (error) {
            console.error('Error joining room:', error);
        }
    });

    socket.on("send-message", async ({ chatId, message, roomId }) => {
        try {
            if (!chatId || !roomId || !message?.trim()) return;

            const newMessage = await sendMsg(currentUserId, chatId, message);

            await Chat.findByIdAndUpdate(
                chatId,
                {
                    lastMessage: {
                        text: newMessage.message,
                        sender: currentUserId,
                        sentAt: newMessage.createdAt,
                    },
                },
                { new: true }
            );

            io.to(roomId).emit("new-message", newMessage);

            // Sending a message implies typing has stopped — clean up
            // immediately instead of waiting for the idle timeout.
            clearTypingTimer(roomId, currentUserId);
            socket.to(roomId).emit("user-stop-typing", { userId: currentUserId, roomId });

        } catch (err) {
            console.error("Send message error:", err);
            socket.emit("error", "Failed to send message");
        }
    });

    // Marks every unseen message in a chat (from the other person) as seen,
    // and tells everyone in the room which message ids just changed status.
    // This is the only status transition the app tracks: sent -> seen.
    socket.on("mark-seen", async ({ chatId, roomId }) => {
        try {
            if (!chatId || !roomId) return;

            const unseen = await Message.find({
                chatId,
                senderId: { $ne: currentUserId },
                status: { $ne: "seen" }
            }).select("_id");

            if (!unseen.length) return;

            const messageIds = unseen.map((m) => m._id);

            await Message.updateMany(
                { _id: { $in: messageIds } },
                { $set: { status: "seen" } }
            );

            io.to(roomId).emit("message-status-bulk", {
                messageIds,
                status: "seen"
            });

        } catch (error) {
            console.error("Mark seen error:", error);
        }
    });

    socket.on("delete-message", async ({ msgId, roomId }) => {
        try {
            if (!msgId || !roomId) return;
            const deleteMessage = await deleteMsg(msgId)
            if (deleteMessage) {
                io.to(roomId).emit("deleted-msgId", msgId)
            }
        } catch (err) {
            console.error("Delete message error:", err);
            socket.emit("error", "Failed to delete message");
        }
    })

    socket.on("edit-msg", async ({ editingId: msgID, editText: newMsg, roomId }) => {
        try {
            if (!msgID || !newMsg?.trim() || !roomId) return;

            const editMessage = await editMsg(msgID, newMsg, currentUserId)
            io.to(roomId).emit("updated-msg", { editMessage, msgID })
        } catch (err) {
            console.error("Edit message error:", err);
            socket.emit("error", "Failed to edit message");
        }
    })

    // --- Typing status ---
    // "typing" is re-emitted by the client on every keystroke, so we debounce
    // server-side: each new event pushes out an auto "stop-typing" timeout,
    // guaranteeing the indicator clears itself even if the client never
    // explicitly sends stop-typing (closed tab, crashed, lost connection, etc).
    socket.on("typing", ({ roomId }) => {
        if (!roomId) return;

        socket.to(roomId).emit("user-typing", { userId: currentUserId, roomId });

        if (!typingTimers.has(roomId)) typingTimers.set(roomId, new Map());
        const roomTimers = typingTimers.get(roomId);

        clearTimeout(roomTimers.get(currentUserId));
        const timeout = setTimeout(() => {
            socket.to(roomId).emit("user-stop-typing", { userId: currentUserId, roomId });
            roomTimers.delete(currentUserId);
        }, 3000);

        roomTimers.set(currentUserId, timeout);
    });

    socket.on("stop-typing", ({ roomId }) => {
        if (!roomId) return;
        clearTypingTimer(roomId, currentUserId);
        socket.to(roomId).emit("user-stop-typing", { userId: currentUserId, roomId });
    });

    socket.on("leave-room", (roomId) => {
        try {
            if (!roomId) return;
            clearTypingTimer(roomId, currentUserId);
            socket.to(roomId).emit("user-stop-typing", { userId: currentUserId, roomId });
            socket.leave(roomId);
        } catch (error) {
            console.error('Error leaving room:', error);
        }
    });

    socket.on("disconnect", async () => {
        try {
            const sockets = onlineUsers.get(currentUserId);
            if (!sockets) return;

            sockets.delete(socket.id);

            // Only flip to offline once every connection for this user is gone.
            if (sockets.size === 0) {
                onlineUsers.delete(currentUserId);

                const offlineUser = await User.findByIdAndUpdate(
                    currentUserId,
                    { status: "offline", lastSeen: new Date() },
                    { new: true }
                );

                if (offlineUser) {
                    io.emit("user-status", {
                        userId: currentUserId,
                        status: "offline",
                        lastSeen: offlineUser.lastSeen,
                    });
                    console.log(`${offlineUser.fullName || currentUserId} is offline`);
                }
            }

            console.log("disconnected", socket.id)
        } catch (error) {
            console.error('Error on disconnect:', error);
        }
    })

});

connectDB()
    .then(() => {
        server.listen(process.env.PORT || 8000, () => {
            console.log("Server is created")
        })
    })
    .catch((error) => {
        console.log("Failed to connect DB", error)
    })
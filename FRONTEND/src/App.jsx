import React, { useEffect } from "react";
import { PrimeReactProvider } from "primereact/api";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import "./App.css";
import UserRouter from "./Router/UserRouter.jsx";
import { socket, connectSocket } from "./socket.js";
import { Base_URL } from "./config.js";
import {
    getCurrentUser,
    setConnections,
    updateConnectionLastMessage,
    updateConnectionUserStatus,
} from "./redux/auth/authSlice.js";
import { store } from "./redux/store.js";

function App() {
    const dispatch = useDispatch();
    const currentUser = useSelector((state) => state.auth.currentUser);

    // Rehydrate currentUser from sessionStorage or cookie on initial mount
    useEffect(() => {
        const cached = sessionStorage.getItem("currentUser");
        if (cached && !currentUser) {
            try {
                dispatch(getCurrentUser(JSON.parse(cached)));
                connectSocket();
                return;
            } catch {
                sessionStorage.removeItem("currentUser");
            }
        }

        if (!cached && !currentUser) {
            axios
                .get(`${Base_URL}/user/getUser`, { withCredentials: true })
                .then((res) => {
                    const user = res.data?.data?.user;
                    if (user) {
                        sessionStorage.setItem("currentUser", JSON.stringify(user));
                        dispatch(getCurrentUser(user));
                        connectSocket();
                    }
                })
                .catch(() => {
                    // Not logged in — expected on public routes
                });
        }
    }, [dispatch, currentUser]);

    // Global socket listeners mounted once for the entire app
    useEffect(() => {
        const handleNewMessage = (newMsg) => {
            if (!newMsg?._id || !newMsg?.chatId) return;

            const state = store.getState().auth;
            let me = state.currentUser;
            if (!me) {
                try {
                    me = JSON.parse(sessionStorage.getItem("currentUser") || "null");
                } catch {
                    me = null;
                }
            }

            const isFromMe = me?._id && String(newMsg.senderId) === String(me._id);
            if (!isFromMe && me?._id) {
                // Confirm receipt so the sender sees "Delivered" (double tick)
                socket.emit("ack-delivered", {
                    messageIds: [newMsg._id],
                    chatId: newMsg.chatId,
                });
            }

            const isActivelyViewingChat =
                typeof window !== "undefined" &&
                window.location.pathname.includes(`/chat/${newMsg.chatId}`) &&
                document.visibilityState === "visible";

            const existsInList = state.connections.some(
                (c) => String(c.chatId) === String(newMsg.chatId)
            );

            if (!existsInList && me?._id) {
                // Brand-new conversation started by peer — refresh connection list
                axios
                    .get(`${Base_URL}/chat/getAllConnections`, { withCredentials: true })
                    .then((res) => dispatch(setConnections(res.data?.data || [])))
                    .catch(() => {});
                return;
            }

            const previewText =
                newMsg.message?.trim() ||
                (newMsg.attachment?.fileType === "image"
                    ? "📷 Photo"
                    : newMsg.attachment?.url
                    ? `📎 ${newMsg.attachment.fileName || "Attachment"}`
                    : "");

            dispatch(
                updateConnectionLastMessage({
                    chatId: newMsg.chatId,
                    lastMessage: {
                        text: previewText,
                        sender: newMsg.senderId,
                        sentAt: newMsg.createdAt,
                    },
                    incrementUnread: !isFromMe && !isActivelyViewingChat,
                })
            );
        };

        const handleChatLastMessage = ({ chatId, lastMessage }) => {
            if (!chatId) return;
            dispatch(
                updateConnectionLastMessage({
                    chatId,
                    lastMessage,
                    incrementUnread: false,
                })
            );
        };

        const handleUserStatus = ({ userId, status, lastSeen }) => {
            if (!userId) return;
            dispatch(updateConnectionUserStatus({ userId, status, lastSeen }));
        };

        socket.on("new-message", handleNewMessage);
        socket.on("chat-last-message", handleChatLastMessage);
        socket.on("user-status", handleUserStatus);

        return () => {
            socket.off("new-message", handleNewMessage);
            socket.off("chat-last-message", handleChatLastMessage);
            socket.off("user-status", handleUserStatus);
        };
    }, [dispatch]);

    return (
        <PrimeReactProvider>
            <div className="min-h-screen bg-[#111318] text-[#F3F4F6]">
                <UserRouter />
            </div>
        </PrimeReactProvider>
    );
}

export default App;

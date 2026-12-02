import { io } from "socket.io-client";
import { Socket_URL } from "./config.js";

export const socket = io(Socket_URL, {
    withCredentials: true,
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnectionAttempts: 5,
});

export const connectSocket = () => {
    if (!socket.connected) {
        socket.connect();
    }
};

export const disconnectSocket = () => {
    if (socket.connected) {
        socket.disconnect();
    }
};

// Reconnect automatically on refresh if a user session is already cached
if (typeof window !== "undefined" && sessionStorage.getItem("currentUser")) {
    socket.connect();
}

socket.on("connect_error", (error) => {
    if (
        error?.message?.includes("Unauthorized") ||
        error?.message?.includes("Authentication required") ||
        error?.message?.includes("Session invalidated")
    ) {
        socket.disconnect();
    }
});
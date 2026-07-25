import { io } from "socket.io-client";

export const socket = io(
    import.meta.env.VITE_SOCKET_URL || "http://localhost:8000",
    {
        withCredentials: true,
        autoConnect: false,
        transports: ["websocket"],
    }
);

console.log("Socket initialized with URL:", import.meta.env.VITE_SOCKET_URL);

// Connect immediately
socket.connect();

socket.on("connect", () => {
    console.log("✅ Connected:", socket.id);
});

socket.on("connect_error", (error) => {
    console.error("Connect Error:", error.message);
});

socket.on("disconnect", (reason) => {
    console.log("Disconnected:", reason);
});

socket.on("error", (error) => {
    console.error("Socket Error:", error);
});
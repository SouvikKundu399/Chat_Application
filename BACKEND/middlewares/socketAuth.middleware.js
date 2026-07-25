import User from "../models/user.model.js";
import jwt from "jsonwebtoken";

const socketAuth = async (socket, next) => {
    try {
        console.log("========== SOCKET AUTH ==========");

        // Handshake headers
        console.log("Headers:", socket.handshake.headers);

        // Cookie header
        const cookieHeader = socket.handshake.headers.cookie;
        console.log("Cookie Header:", cookieHeader);

        if (!cookieHeader) {
            return next(new Error("No cookie received"));
        }

        // Parse cookies
        const cookies = {};

        cookieHeader.split(";").forEach(cookie => {
            const [key, ...value] = cookie.trim().split("=");
            cookies[key] = value.join("=");
        });

        console.log("Parsed Cookies:", cookies);

        // JWT token
        const token = cookies.currentUserId;
        console.log("Token:", token);

        if (!token) {
            return next(new Error("currentUserId cookie not found"));
        }

        // Verify JWT
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log("Decoded Token:", decoded);

        // Find user
        const user = await User.findById(decoded.id)
            .select("-password -__v -createdAt -updatedAt");

        console.log("User:", user);

        if (!user) {
            return next(new Error("User not found"));
        }

        // Attach user
        socket.user = user;

        console.log("Socket authenticated:", socket.user.fullName);

        next();

    } catch (err) {
        console.error("Socket Authentication Error:");
        console.error(err);

        next(err);
    }
};

export default socketAuth;
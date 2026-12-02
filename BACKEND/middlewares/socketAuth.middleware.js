import User from "../models/user.model.js";
import jwt from "jsonwebtoken";

const parseCookies = (cookieHeader = "") => {
    const cookies = {};
    cookieHeader.split(";").forEach((cookie) => {
        const trimmed = cookie.trim();
        if (!trimmed) return;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) return;
        const key = trimmed.slice(0, eqIdx).trim();
        const rawVal = trimmed.slice(eqIdx + 1).trim();
        try {
            cookies[key] = decodeURIComponent(rawVal);
        } catch {
            cookies[key] = rawVal;
        }
    });
    return cookies;
};

const socketAuth = async (socket, next) => {
    try {
        const cookieHeader = socket.handshake.headers?.cookie;
        const cookies = cookieHeader ? parseCookies(cookieHeader) : {};
        const token =
            cookies.currentUserId ||
            socket.handshake.auth?.token ||
            null;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded?.id || !decoded?.jti) {
            return next(new Error("Invalid session token"));
        }

        const user = await User.findById(decoded.id).select(
            "-__v -createdAt -updatedAt +activeSessions"
        );

        if (!user) {
            return next(new Error("User not found"));
        }

        const now = Date.now();
        const validSession = (user.activeSessions || []).find(
            (session) =>
                session.jti === decoded.jti &&
                new Date(session.expiresAt).getTime() > now
        );

        if (!validSession) {
            return next(new Error("Session invalidated"));
        }

        const sanitizedUser = user.toObject();
        delete sanitizedUser.activeSessions;

        socket.user = sanitizedUser;
        socket.tokenJti = decoded.jti;
        next();
    } catch {
        next(new Error("Unauthorized socket connection"));
    }
};

export default socketAuth;
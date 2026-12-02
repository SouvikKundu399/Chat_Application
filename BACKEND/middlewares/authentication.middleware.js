import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import User from "../models/user.model.js";
import jwt from "jsonwebtoken";

const authentication = asyncHandeler(async (req, res, next) => {
    const authHeader = req.headers?.authorization;
    const bearerToken =
        authHeader && authHeader.startsWith("Bearer ")
            ? authHeader.slice(7).trim()
            : null;
    const token = req.cookies?.currentUserId || bearerToken;

    if (!token) {
        throw new apiError(401, "Authentication required. Please log in.");
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            throw new apiError(401, "Session expired. Please log in again.");
        }
        throw new apiError(401, "Invalid authentication token.");
    }

    if (!decoded?.id || !decoded?.jti) {
        throw new apiError(401, "Invalid session token.");
    }

    const user = await User.findById(decoded.id).select(
        "-__v -createdAt -updatedAt +activeSessions"
    );

    if (!user) {
        throw new apiError(401, "Authenticated user not found.");
    }

    const now = Date.now();
    const validSession = (user.activeSessions || []).find(
        (session) =>
            session.jti === decoded.jti &&
            new Date(session.expiresAt).getTime() > now
    );

    if (!validSession) {
        throw new apiError(401, "Session has been invalidated. Please log in again.");
    }

    // Strip activeSessions before attaching user to req
    const sanitizedUser = user.toObject();
    delete sanitizedUser.activeSessions;

    req.user = sanitizedUser;
    req.tokenJti = decoded.jti;
    next();
});

export default authentication;
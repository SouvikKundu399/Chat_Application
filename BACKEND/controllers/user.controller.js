import crypto from "crypto";
import jwt from "jsonwebtoken";
import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import User from "../models/user.model.js";
import uploadOnCloudinary from "../utils/cloudinary.utils.js";
import { validateFileSignature } from "../middlewares/multer.middleware.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10,15}$/;
const MAX_ACTIVE_SESSIONS = 10;

const getCookieOptions = (maxAgeMs) => {
    const isProd = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        sameSite: isProd ? "none" : "lax",
        secure: isProd,
        path: "/",
        ...(typeof maxAgeMs === "number" ? { maxAge: maxAgeMs } : {}),
    };
};

const sanitizeUser = (userDoc) => {
    const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
    delete obj.activeSessions;
    delete obj.__v;
    return obj;
};

const createSessionToken = async (userId, ttlMs, expiresInLabel) => {
    const jti = crypto.randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + ttlMs);
    const now = Date.now();

    const user = await User.findById(userId).select("+activeSessions");
    if (!user) {
        throw new apiError(404, "User not found");
    }

    const validSessions = (user.activeSessions || []).filter(
        (s) => new Date(s.expiresAt).getTime() > now
    );
    validSessions.push({ jti, expiresAt });

    // Cap stored sessions per user so the document stays compact
    user.activeSessions = validSessions.slice(-MAX_ACTIVE_SESSIONS);
    await user.save();

    const token = jwt.sign(
        { id: `${user._id}`, jti },
        process.env.JWT_SECRET,
        { expiresIn: expiresInLabel }
    );

    return { token, user: sanitizeUser(user) };
};

const validatePhoneInput = (rawPhone) => {
    const cleaned = String(rawPhone ?? "").trim().replace(/\s+/g, "");
    if (!PHONE_REGEX.test(cleaned)) {
        throw new apiError(400, "Phone number must be 10 to 15 digits");
    }
    return Number(cleaned);
};

const registerUser = asyncHandeler(async (req, res) => {
    const fullName = String(req.body?.fullName ?? "").trim();
    const mail = String(req.body?.mail ?? "").trim().toLowerCase();
    const phoneNum = validatePhoneInput(req.body?.phoneNum);

    if (!fullName || fullName.length < 2 || fullName.length > 60) {
        throw new apiError(400, "Full name must be between 2 and 60 characters");
    }
    if (!EMAIL_REGEX.test(mail)) {
        throw new apiError(400, "A valid email address is required");
    }

    const existedUser = await User.findOne({ phoneNum });
    if (existedUser) {
        throw new apiError(409, "An account with this phone number already exists");
    }

    const avatarFile = req.file;
    if (avatarFile && !validateFileSignature(avatarFile)) {
        throw new apiError(400, "Uploaded avatar file is invalid or corrupted");
    }

    let avatarUrl;
    if (avatarFile) {
        const avatar = await uploadOnCloudinary(avatarFile.buffer, {
            resourceType: "image",
            folder: "msgme/avatars",
        });
        if (!avatar?.secure_url) {
            throw new apiError(500, "Failed to upload avatar image");
        }
        avatarUrl = avatar.secure_url;
    }

    const newUser = await User.create({
        fullName,
        ...(avatarUrl ? { avatar: avatarUrl } : {}),
        phoneNum,
        mail,
    });

    if (!newUser) {
        throw new apiError(500, "User registration failed");
    }

    const oneDayMs = 24 * 60 * 60 * 1000;
    const { token, user } = await createSessionToken(newUser._id, oneDayMs, "1d");

    return res
        .status(201)
        .cookie("currentUserId", token, getCookieOptions(oneDayMs))
        .json(
            new apiResponse(201, { user }, "User Registered Successfully")
        );
});

const bypassRegister = asyncHandeler(async (req, res, next) => {
    const isEnabled =
        process.env.ENABLE_BYPASS_LOGIN === "true" &&
        process.env.NODE_ENV !== "production";

    if (!isEnabled) {
        throw new apiError(403, "Bypass login is disabled in this environment");
    }

    return registerUser(req, res, next);
});

const logIn = asyncHandeler(async (req, res) => {
    const phoneNum = req.verifiedPhoneNum ?? validatePhoneInput(req.body?.phoneNum);

    const existingUser = await User.findOne({ phoneNum });
    if (!existingUser) {
        throw new apiError(404, "Please register your phone number first");
    }

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const { token, user } = await createSessionToken(existingUser._id, sevenDaysMs, "7d");

    return res
        .status(200)
        .cookie("currentUserId", token, getCookieOptions(sevenDaysMs))
        .json(
            new apiResponse(200, { user }, "User LoggedIn Successfully")
        );
});

const logOut = asyncHandeler(async (req, res) => {
    const userId = req.user?._id?.toString();
    const jti = req.tokenJti;

    if (userId && jti) {
        await User.findByIdAndUpdate(userId, {
            $pull: { activeSessions: { jti } },
        });
    }

    // Immediately terminate active socket(s) tied to this session and update offline presence
    const disconnectSessionSockets = req.app?.get("disconnectSessionSockets");
    if (typeof disconnectSessionSockets === "function" && userId) {
        await disconnectSessionSockets(userId, jti);
    }

    return res
        .status(200)
        .clearCookie("currentUserId", getCookieOptions())
        .json(new apiResponse(200, {}, "User Logged Out Successfully"));
});

const updateUserInfo = asyncHandeler(async (req, res) => {
    const rawName = req.body?.fullName;
    const rawMail = req.body?.mail;
    const rawPhone = req.body?.phoneNum;

    const updateFields = {};

    if (rawName !== undefined && String(rawName).trim() !== "") {
        const fullName = String(rawName).trim();
        if (fullName.length < 2 || fullName.length > 60) {
            throw new apiError(400, "Full name must be between 2 and 60 characters");
        }
        updateFields.fullName = fullName;
    }

    if (rawMail !== undefined && String(rawMail).trim() !== "") {
        const mail = String(rawMail).trim().toLowerCase();
        if (!EMAIL_REGEX.test(mail)) {
            throw new apiError(400, "Invalid email address");
        }
        updateFields.mail = mail;
    }

    if (rawPhone !== undefined && String(rawPhone).trim() !== "") {
        const phoneNum = validatePhoneInput(rawPhone);
        const duplicate = await User.findOne({
            phoneNum,
            _id: { $ne: req.user._id },
        });
        if (duplicate) {
            throw new apiError(409, "This phone number is already in use");
        }
        updateFields.phoneNum = phoneNum;
    }

    if (Object.keys(updateFields).length === 0) {
        throw new apiError(400, "Please provide valid information to update");
    }

    const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        updateFields,
        { new: true }
    ).select("-__v");

    if (!updatedUser) {
        throw new apiError(404, "User not found");
    }

    return res.status(200).json(
        new apiResponse(
            200,
            { user: sanitizeUser(updatedUser) },
            "User Information Updated Successfully"
        )
    );
});

const updateAvatarImage = asyncHandeler(async (req, res) => {
    if (!req.file) {
        throw new apiError(400, "Avatar image is required");
    }

    if (!validateFileSignature(req.file)) {
        throw new apiError(400, "Uploaded image file is invalid or corrupted");
    }

    const newAvatar = await uploadOnCloudinary(req.file.buffer, {
        resourceType: "image",
        folder: "msgme/avatars",
    });

    if (!newAvatar?.secure_url) {
        throw new apiError(500, "Avatar upload to Cloudinary failed");
    }

    const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { avatar: newAvatar.secure_url },
        { new: true }
    ).select("-__v");

    if (!updatedUser) {
        throw new apiError(404, "User not found");
    }

    return res.status(200).json(
        new apiResponse(
            200,
            { user: sanitizeUser(updatedUser) },
            "User Avatar Updated Successfully"
        )
    );
});

const getUser = asyncHandeler(async (req, res) => {
    return res.status(200).json(
        new apiResponse(
            200,
            { user: sanitizeUser(req.user) },
            "User Fetched Successfully"
        )
    );
});

export {
    registerUser,
    bypassRegister,
    logIn,
    logOut,
    updateUserInfo,
    updateAvatarImage,
    getUser,
};




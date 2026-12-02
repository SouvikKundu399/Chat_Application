import mongoose from "mongoose";
import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import Chat from "../models/chats.model.js";
import Message from "../models/message.model.js";
import User from "../models/user.model.js";

const PHONE_REGEX = /^\d{10,15}$/;

const normalizePhone = (raw) => {
    const cleaned = String(raw ?? "").trim().replace(/\s+/g, "");
    if (!PHONE_REGEX.test(cleaned)) {
        throw new apiError(400, "Please enter a valid 10 to 15 digit phone number");
    }
    return Number(cleaned);
};

const addChat = asyncHandeler(async (req, res) => {
    const phoneNum = normalizePhone(req.body?.mobileNumber);
    const customName = String(req.body?.peerName ?? "").trim().slice(0, 50);

    const targetUser = await User.findOne({ phoneNum }).select(
        "fullName avatar phoneNum status lastSeen"
    );

    if (!targetUser) {
        throw new apiError(404, "No registered user found with this phone number");
    }

    if (targetUser._id.toString() === req.user._id.toString()) {
        throw new apiError(400, "You cannot add yourself as a contact");
    }

    const existingChat = await Chat.findOne({
        members: { $all: [req.user._id, targetUser._id], $size: 2 },
    });

    if (existingChat) {
        throw new apiError(409, "Contact already exists in your chats");
    }

    const newChat = await Chat.create({
        members: [req.user._id, targetUser._id],
        savedAs: [
            {
                user: req.user._id,
                name: customName || targetUser.fullName,
            },
            {
                user: targetUser._id,
                name: req.user.fullName,
            },
        ],
    });

    if (!newChat) {
        throw new apiError(500, "Unable to create chat");
    }

    const savedName = customName || targetUser.fullName;

    return res.status(201).json(
        new apiResponse(
            201,
            {
                chat: newChat,
                connection: {
                    user: targetUser,
                    chatId: newChat._id,
                    lastMessage: newChat.lastMessage,
                    savedAs: savedName,
                    customNickname: customName,
                    actualName: targetUser.fullName,
                    unreadCount: 0,
                    createdAt: newChat.createdAt,
                },
            },
            "Contact added successfully"
        )
    );
});

const getPeerName = asyncHandeler(async (req, res) => {
    const phoneNum = normalizePhone(req.body?.mobileNumber);

    const targetUser = await User.findOne({ phoneNum }).select("fullName avatar phoneNum");

    if (!targetUser) {
        throw new apiError(404, "No registered user found with this phone number");
    }

    if (targetUser._id.toString() === req.user._id.toString()) {
        throw new apiError(400, "This is your own phone number");
    }

    return res.status(200).json(
        new apiResponse(
            200,
            {
                peerName: targetUser.fullName,
                avatar: targetUser.avatar || null,
            },
            "Peer name fetched successfully"
        )
    );
});

const getAllConnections = asyncHandeler(async (req, res) => {
    const allConnections = await Chat.find({
        members: req.user._id,
    }).populate("members", "fullName avatar phoneNum status lastSeen");

    const chatIds = allConnections.map((c) => c._id);

    // Aggregate unread counts across all user chats in a single query
    const unreadRows = chatIds.length
        ? await Message.aggregate([
              {
                  $match: {
                      chatId: { $in: chatIds },
                      senderId: { $ne: req.user._id },
                      status: { $ne: "seen" },
                  },
              },
              {
                  $group: {
                      _id: "$chatId",
                      count: { $sum: 1 },
                  },
              },
          ])
        : [];

    const unreadMap = new Map(
        unreadRows.map((row) => [row._id.toString(), row.count])
    );

    const userConnections = [];

    allConnections.forEach((connection) => {
        const otherUser = connection.members.find(
            (member) => member._id.toString() !== req.user._id.toString()
        );

        if (!otherUser) return;

        const savedEntry = connection.savedAs.find(
            (item) => item?.user?.toString() === req.user._id.toString()
        );
        const customNickname = savedEntry?.name?.trim() || "";

        userConnections.push({
            user: otherUser,
            chatId: connection._id,
            lastMessage: connection.lastMessage,
            savedAs: customNickname || otherUser.fullName,
            customNickname,
            actualName: otherUser.fullName,
            unreadCount: unreadMap.get(connection._id.toString()) || 0,
            createdAt: connection.createdAt,
        });
    });

    // Latest chats first
    userConnections.sort((a, b) => {
        if (a.lastMessage?.sentAt && b.lastMessage?.sentAt) {
            return new Date(b.lastMessage.sentAt) - new Date(a.lastMessage.sentAt);
        }

        if (a.lastMessage?.sentAt) return -1;
        if (b.lastMessage?.sentAt) return 1;

        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return res.status(200).json(
        new apiResponse(200, userConnections, "Connections fetched successfully")
    );
});

const updateContactNickname = asyncHandeler(async (req, res) => {
    const { chatId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(chatId)) {
        throw new apiError(400, "Invalid chat ID");
    }

    const rawNickname = req.body?.nickname;
    if (typeof rawNickname !== "string") {
        throw new apiError(400, "Nickname must be a string");
    }

    const nickname = rawNickname.trim();
    if (nickname.length > 50) {
        throw new apiError(400, "Nickname must be 50 characters or fewer");
    }

    const chat = await Chat.findById(chatId).populate("members", "fullName");
    if (!chat) {
        throw new apiError(404, "Chat not found");
    }

    const isMember = chat.members.some(
        (member) => member._id.toString() === req.user._id.toString()
    );
    if (!isMember) {
        throw new apiError(403, "You are not authorized to update this contact");
    }

    const otherUser = chat.members.find(
        (member) => member._id.toString() !== req.user._id.toString()
    );

    const existingIndex = chat.savedAs.findIndex(
        (item) => item?.user?.toString() === req.user._id.toString()
    );

    if (existingIndex >= 0) {
        chat.savedAs[existingIndex].name = nickname;
    } else {
        chat.savedAs.push({ user: req.user._id, name: nickname });
    }

    await chat.save();

    const actualName = otherUser?.fullName || "";
    return res.status(200).json(
        new apiResponse(
            200,
            {
                chatId: chat._id,
                customNickname: nickname,
                savedAs: nickname || actualName,
                actualName,
            },
            "Contact nickname updated successfully"
        )
    );
});

export {
    addChat,
    getPeerName,
    getAllConnections,
    updateContactNickname,
};
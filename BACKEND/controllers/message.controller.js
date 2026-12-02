import mongoose from "mongoose";
import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import Message from "../models/message.model.js";
import Chat from "../models/chats.model.js";
import uploadOnCloudinary from "../utils/cloudinary.utils.js";
import { validateFileSignature } from "../middlewares/multer.middleware.js";

const MAX_MESSAGE_LENGTH = 4000;

export const verifyChatMembership = async (chatId, userId) => {
    if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
        throw new apiError(400, "Invalid chat ID");
    }
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        throw new apiError(401, "Invalid authenticated user");
    }

    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new apiError(404, "Chat not found");
    }

    const isMember = chat.members.some(
        (memberId) => memberId.toString() === userId.toString()
    );
    if (!isMember) {
        throw new apiError(403, "You are not authorized to access this conversation");
    }

    return chat;
};

const formatLastMessageText = (text, attachment) => {
    const trimmed = String(text ?? "").trim();
    if (trimmed) return trimmed;
    if (attachment?.fileType === "image") return "📷 Photo";
    if (attachment?.url) return `📎 ${attachment.fileName || "Attachment"}`;
    return "";
};

const syncChatLastMessage = async (chatId) => {
    const latest = await Message.findOne({ chatId }).sort({ createdAt: -1 });
    const lastMessage = latest
        ? {
              text: formatLastMessageText(latest.message, latest.attachment),
              sender: latest.senderId,
              sentAt: latest.createdAt,
          }
        : {
              text: "",
              sender: null,
              sentAt: null,
          };

    await Chat.findByIdAndUpdate(chatId, { lastMessage });
    return lastMessage;
};

const sendMsg = async (currentUserId, chatId, message, attachment = null) => {
    const chat = await verifyChatMembership(chatId, currentUserId);

    const trimmed = String(message ?? "").trim();
    if (!trimmed && !attachment?.url) {
        throw new apiError(400, "Message text or attachment is required");
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
        throw new apiError(400, `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
    }

    const newMessage = await Message.create({
        chatId,
        senderId: currentUserId,
        message: trimmed,
        ...(attachment ? { attachment } : {}),
        status: "sent",
    });

    if (!newMessage) {
        throw new apiError(500, "Failed to save message");
    }

    const lastMessage = {
        text: formatLastMessageText(newMessage.message, newMessage.attachment),
        sender: currentUserId,
        sentAt: newMessage.createdAt,
    };

    await Chat.findByIdAndUpdate(chatId, { lastMessage });

    return { newMessage, chat, lastMessage };
};

const sendMsgHandler = asyncHandeler(async (req, res) => {
    const chatId = req.params.chatId || req.params.contactId || req.body?.chatId;
    const messageText = req.body?.message ?? "";
    let attachment = null;

    // Verify membership before processing file upload
    await verifyChatMembership(chatId, req.user._id);

    if (req.file) {
        if (!validateFileSignature(req.file)) {
            throw new apiError(400, "Uploaded file failed security validation");
        }

        const isImage = req.file.mimetype.startsWith("image/");
        const uploadResult = await uploadOnCloudinary(req.file.buffer, {
            resourceType: isImage ? "image" : "raw",
            folder: "msgme/attachments",
        });

        if (!uploadResult?.secure_url) {
            throw new apiError(500, "Failed to upload attachment");
        }

        attachment = {
            url: uploadResult.secure_url,
            publicId: uploadResult.public_id || null,
            fileName: req.file.originalname || "attachment",
            mimeType: req.file.mimetype,
            size: req.file.size,
            fileType: isImage ? "image" : "file",
        };
    }

    const { newMessage, chat, lastMessage } = await sendMsg(
        req.user._id,
        chatId,
        messageText,
        attachment
    );

    // Broadcast real-time update to both chat participants
    const io = req.app?.get("io");
    if (io) {
        chat.members.forEach((memberId) => {
            io.to(`user:${memberId.toString()}`).emit("new-message", newMessage);
            io.to(`user:${memberId.toString()}`).emit("chat-last-message", {
                chatId: chat._id.toString(),
                lastMessage,
            });
        });
    }

    return res.status(201).json(
        new apiResponse(201, newMessage, "Message sent successfully")
    );
});

const getMsg = asyncHandeler(async (req, res) => {
    const { chatId } = req.params;
    await verifyChatMembership(chatId, req.user._id);

    const limitParam = Number(req.query?.limit || req.body?.limit || 0);
    const beforeParam = req.query?.before || req.body?.before;

    const query = { chatId };
    if (beforeParam) {
        const beforeDate = new Date(beforeParam);
        if (!Number.isNaN(beforeDate.getTime())) {
            query.createdAt = { $lt: beforeDate };
        }
    }

    let messages;
    if (limitParam > 0) {
        const safeLimit = Math.min(limitParam, 100);
        const batch = await Message.find(query)
            .sort({ createdAt: -1 })
            .limit(safeLimit);
        messages = batch.reverse();
    } else {
        messages = await Message.find(query).sort({ createdAt: 1 });
    }

    return res
        .status(200)
        .json(new apiResponse(200, messages, "All Messages fetched successfully"));
});

const deleteMsg = async (msgId, currentUserId, expectedChatId = null) => {
    if (!msgId || !mongoose.Types.ObjectId.isValid(msgId)) {
        throw new apiError(400, "Invalid message ID");
    }

    const msg = await Message.findById(msgId);
    if (!msg) {
        throw new apiError(404, "Message not found");
    }

    if (expectedChatId && msg.chatId.toString() !== expectedChatId.toString()) {
        throw new apiError(400, "Message does not belong to the specified chat");
    }

    const chat = await verifyChatMembership(msg.chatId, currentUserId);

    if (msg.senderId.toString() !== currentUserId.toString()) {
        throw new apiError(403, "You are only authorized to delete your own messages");
    }

    const deleted = await Message.deleteOne({ _id: msgId, senderId: currentUserId });
    if (!deleted.deletedCount) {
        throw new apiError(500, "Message deletion unsuccessful");
    }

    const updatedLastMessage = await syncChatLastMessage(msg.chatId);

    return {
        deletedMsg: deleted,
        chatId: msg.chatId.toString(),
        chat,
        updatedLastMessage,
    };
};

const deleteMsgHandler = asyncHandeler(async (req, res) => {
    const { msgID } = req.params;
    const expectedChatId = req.body?.chatId || req.query?.chatId || null;

    const { chatId, chat, updatedLastMessage } = await deleteMsg(
        msgID,
        req.user._id,
        expectedChatId
    );

    const io = req.app?.get("io");
    if (io) {
        chat.members.forEach((memberId) => {
            io.to(`user:${memberId.toString()}`).emit("deleted-msgId", msgID);
            io.to(`user:${memberId.toString()}`).emit("chat-last-message", {
                chatId,
                lastMessage: updatedLastMessage,
            });
        });
    }

    return res
        .status(200)
        .json(new apiResponse(200, { msgId: msgID, chatId }, "Message deleted successfully"));
});

const editMsg = async (msgID, newMsg, currentUserId, expectedChatId = null) => {
    if (!msgID || !mongoose.Types.ObjectId.isValid(msgID)) {
        throw new apiError(400, "Invalid message ID");
    }

    const trimmed = String(newMsg ?? "").trim();
    if (!trimmed) {
        throw new apiError(400, "Edited message cannot be empty");
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
        throw new apiError(400, `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
    }

    const existingMsg = await Message.findById(msgID);
    if (!existingMsg) {
        throw new apiError(404, "Message not found");
    }

    if (expectedChatId && existingMsg.chatId.toString() !== expectedChatId.toString()) {
        throw new apiError(400, "Message does not belong to the specified chat");
    }

    const chat = await verifyChatMembership(existingMsg.chatId, currentUserId);

    if (existingMsg.senderId.toString() !== currentUserId.toString()) {
        throw new apiError(403, "You are only authorized to edit your own messages");
    }

    const updatedMsg = await Message.findOneAndUpdate(
        { _id: msgID, senderId: currentUserId },
        {
            message: trimmed,
            isEdited: true,
            editedAt: new Date(),
        },
        { new: true }
    );

    if (!updatedMsg) {
        throw new apiError(500, "Message update unsuccessful");
    }

    const updatedLastMessage = await syncChatLastMessage(existingMsg.chatId);

    return {
        updatedMsg,
        chatId: existingMsg.chatId.toString(),
        chat,
        updatedLastMessage,
    };
};

const editMsgHandler = asyncHandeler(async (req, res) => {
    const { msgID } = req.params;
    const newMsg = req.body?.message ?? req.body?.editText;
    const expectedChatId = req.body?.chatId || null;

    const { updatedMsg, chatId, chat, updatedLastMessage } = await editMsg(
        msgID,
        newMsg,
        req.user._id,
        expectedChatId
    );

    const io = req.app?.get("io");
    if (io) {
        chat.members.forEach((memberId) => {
            io.to(`user:${memberId.toString()}`).emit("updated-msg", {
                editMessage: updatedMsg,
                msgID,
            });
            io.to(`user:${memberId.toString()}`).emit("chat-last-message", {
                chatId,
                lastMessage: updatedLastMessage,
            });
        });
    }

    return res
        .status(200)
        .json(new apiResponse(200, updatedMsg, "Message updated successfully"));
});

const getChatByUser = asyncHandeler(async (req, res) => {
    const userId = req.user?._id;
    const userChats = await Chat.find({
        members: userId,
    })
        .populate("members", "fullName avatar phoneNum status lastSeen")
        .sort({ updatedAt: -1 });

    return res
        .status(200)
        .json(new apiResponse(200, userChats, "User chats fetched successfully"));
});

export {
    sendMsg,
    sendMsgHandler,
    getMsg,
    deleteMsg,
    deleteMsgHandler,
    editMsg,
    editMsgHandler,
    getChatByUser,
};
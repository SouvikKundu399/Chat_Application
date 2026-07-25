import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import Chat from "../models/chats.model.js";
import User from "../models/user.model.js";
import sendOtp from "../utils/otpVerificaton.utils.js";

const addChat = asyncHandeler(async (req, res) => {
    const { mobileNumber, peerName } = req.body;

    const isExit = await User.findOne({ phoneNum: mobileNumber });

    // Uncomment if you want to invite users who don't exist
    // if (!isExit) {
    //     await sendOtp(
    //         mobileNumber,
    //         "Your friend is inviting you to join our app."
    //     );
    //     throw new apiError(400, "User does not exist");
    // }

    if (!isExit) {
        throw new apiError(400, "User does not exist");
    }

    const isAlreadyChat = await Chat.findOne({
        members: { $all: [req.user._id, isExit._id] },
    });

    if (isAlreadyChat) {
        throw new apiError(400, "Chat already exists between you two");
    }

    const newChat = await Chat.create({
        members: [req.user._id, isExit._id],

        savedAs: [
            {
                user: req.user._id,
                name: peerName || isExit.fullName,
            },
            {
                user: isExit._id,
                name: req.user.fullName,
            },
        ],
    });

    if (!newChat) {
        throw new apiError(500, "Unable to create chat");
    }

    return res.status(201).json(
        new apiResponse(
            201,
            newChat,
            "Chat created successfully"
        )
    );
});

const getPeerName = asyncHandeler(async (req, res) => {
    const { mobileNumber } = req.body;

    const isExit = await User.findOne({ phoneNum: mobileNumber });

    if (!isExit) {
        throw new apiError(400, "User does not exist");
    }

    return res.status(200).json(
        new apiResponse(
            200,
            {
                peerName: isExit.fullName,
            },
            "Peer name fetched successfully"
        )
    );
});

const getAllConnections = asyncHandeler(async (req, res) => {
    const allConnections = await Chat.find({
        members: req.user._id,
    }).populate(
        "members",
        "fullName avatar phoneNum mail"
    );
    console.log("allConnection: "+allConnections)
    const userConnections = [];

    allConnections.forEach((connection) => {
        // Get the other participant
        const otherUser = connection.members.find(
            (member) =>
                member._id.toString() !== req.user._id.toString()
        );

        if (!otherUser) return;

        // Current user's saved chat name
        const savedName = connection.savedAs.find(
            (item) =>
                
                item?.user?.toString() === req.user._id.toString()
        );

        userConnections.push({
            user: otherUser,

            chatId: connection._id,

            lastMessage: connection.lastMessage,

            savedAs: savedName?.name || otherUser.fullName,

            createdAt: connection.createdAt,
        });
    });

    // Latest chats first
    userConnections.sort((a, b) => {
        if (a.lastMessage?.sentAt && b.lastMessage?.sentAt) {
            return (
                new Date(b.lastMessage.sentAt) -
                new Date(a.lastMessage.sentAt)
            );
        }

        if (a.lastMessage?.sentAt) return -1;
        if (b.lastMessage?.sentAt) return 1;

        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return res.status(200).json(
        new apiResponse(
            200,
            userConnections,
            "Connections fetched successfully"
        )
    );
});

export {
    addChat,
    getPeerName,
    getAllConnections,
};
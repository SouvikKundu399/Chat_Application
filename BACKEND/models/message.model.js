import mongoose, { Schema } from "mongoose";

const messageSchema = new mongoose.Schema(
    {
        chatId: {
            type: Schema.Types.ObjectId,
            ref: "Chat",
            required: true,
        },
        senderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        message: {
            type: String,
            default: "",
            trim: true,
        },
        attachment: {
            url: { type: String, default: null },
            publicId: { type: String, default: null },
            fileName: { type: String, default: null },
            mimeType: { type: String, default: null },
            size: { type: Number, default: null },
            fileType: {
                type: String,
                enum: ["image", "file", null],
                default: null,
            },
        },
        date: {
            type: String,
            default: () =>
                new Date().toLocaleDateString("en-IN", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                }),
        },
        time: {
            type: String,
            default: () =>
                new Date().toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                }),
        },
        status: {
            type: String,
            enum: ["sent", "delivered", "seen"],
            default: "sent",
        },
        deliveredAt: {
            type: Date,
            default: null,
        },
        seenAt: {
            type: Date,
            default: null,
        },
        isEdited: {
            type: Boolean,
            default: false,
        },
        editedAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

messageSchema.index({ chatId: 1, createdAt: 1 });
messageSchema.index({ chatId: 1, senderId: 1, status: 1 });

const Message = mongoose.model("Message", messageSchema);
export default Message;

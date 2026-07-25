import mongoose, { Schema } from "mongoose";

const chatSchema = new Schema(
    {
        members: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
                required: true,
            },
        ],

        lastMessage: {
            text: {
                type: String,
                trim: true,
                default: "",
            },
            sender: {
                type: Schema.Types.ObjectId,
                ref: "User",
                default: null,
            },
            sentAt: {
                type: Date,
                default: null,
            },
        },

        savedAs: [
            {
                user: {
                    type: Schema.Types.ObjectId,
                    ref: "User",
                    required: true,
                },
                name: {
                    type: String,
                    trim: true,
                    default: "",
                },
            },
        ],
    },
    {
        timestamps: true,
    }
);

// Improve query performance
chatSchema.index({ members: 1 });

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
import mongoose, { Schema } from 'mongoose';
import bcrypt from "bcrypt"
const userSchema = new Schema({
    fullName: {
        type: String,
        trim: true,
        required: true
    },
    avatar: {
        type: String
    },
    phoneNum: {
        type: Number,
        required: true,
        unique: true,
        trim: true,
        index: true
    },
    mail: {
        type: String,
        lowercase: true,
        trim: true,
        required: true
    },
    status: {
        type: String,
        enum: ["online", "offline"],
        default: "offline",
    },
    lastSeen: {
        type: Date,
        default: Date.now,
    },
    activeSessions: {
        type: [
            {
                jti: { type: String, required: true },
                expiresAt: { type: Date, required: true },
            },
        ],
        default: [],
        select: false,
    },

}, {
    timestamps: true
})


// userSchema.pre("save", async function(next){
//     if(!this.isModified("phoneNum")) return next();

//     this.phoneNum = bcrypt.hash(this.phoneNum,10)
//     next()
// })

const User = new mongoose.model("User",userSchema);

export default User
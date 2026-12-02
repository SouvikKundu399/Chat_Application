import crypto from "crypto";
import bcrypt from "bcrypt";
import { Resend } from "resend";
import apiError from "../utils/apiError.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import User from "../models/user.model.js";
import asyncHandeler from "../utils/asynHandler.utils.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

// In-memory OTP store for single-instance deployment:
// Map<normalizedPhone, { otpHash, expiresAt, createdAt, attempts }>
const otpStore = new Map();

const pruneExpiredOtps = () => {
    const now = Date.now();
    for (const [key, entry] of otpStore.entries()) {
        if (now > entry.expiresAt) {
            otpStore.delete(key);
        }
    }
};

const cleanupTimer = setInterval(pruneExpiredOtps, 5 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

const normalizePhone = (raw) => {
    const cleaned = String(raw ?? "").trim().replace(/\s+/g, "");
    if (!/^\d{10,15}$/.test(cleaned)) {
        return null;
    }
    return cleaned;
};

const generateOTP = async (normalizedPhone) => {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await bcrypt.hash(otp, 10);
    const now = Date.now();

    otpStore.set(normalizedPhone, {
        otpHash,
        createdAt: now,
        expiresAt: now + OTP_TTL_MS,
        attempts: 0,
    });

    return otp;
};

// Send OTP Email
const sendOTP = asyncHandeler(async (req, res) => {
    const normalizedPhone = normalizePhone(req.body?.phoneNum);
    if (!normalizedPhone) {
        throw new apiError(400, "A valid 10 to 15 digit phone number is required");
    }

    const existing = otpStore.get(normalizedPhone);
    if (existing && Date.now() < existing.expiresAt) {
        const elapsed = Date.now() - existing.createdAt;
        if (elapsed < RESEND_COOLDOWN_MS) {
            const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
            throw new apiError(429, `Please wait ${waitSec}s before requesting another OTP.`);
        }
    }

    const user = await User.findOne({ phoneNum: Number(normalizedPhone) }).select("mail");
    if (!user) {
        throw new apiError(404, "No account found with this phone number. Please register first.");
    }

    const mail = user.mail;
    if (!mail) {
        throw new apiError(404, "Email not found for the provided phone number");
    }

    const otp = await generateOTP(normalizedPhone);

    try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const { error } = await resend.emails.send({
            from: process.env.EMAIL_FROM,
            to: mail,
            subject: "MsgMe — Your Verification Code",
            html: `
        <div style="font-family: Arial, Helvetica, sans-serif; background:#f8fafc; padding:40px 20px;">
            <div style="max-width:560px; margin:auto; background:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e2e8f0;">
                <div style="background:#2563eb; color:#ffffff; padding:20px; text-align:center;">
                    <h2 style="margin:0; font-size:22px;">MsgMe</h2>
                </div>
                <div style="padding:32px;">
                    <h2 style="color:#0f172a; margin-top:0;">Login Verification</h2>
                    <p style="color:#475569; line-height:1.6;">
                        Use the one-time verification code below to log in to your <strong>MsgMe</strong> account.
                    </p>
                    <div style="text-align:center; margin:28px 0;">
                        <div style="
                            display:inline-block;
                            padding:14px 32px;
                            background:#eff6ff;
                            border:1px solid #bfdbfe;
                            color:#1d4ed8;
                            font-size:30px;
                            font-weight:bold;
                            border-radius:10px;
                            letter-spacing:8px;
                        ">
                            ${otp}
                        </div>
                    </div>
                    <p style="color:#475569; line-height:1.6;">
                        This code expires in <strong>5 minutes</strong> and can only be used once.
                    </p>
                    <p style="color:#dc2626; font-weight:600; font-size:14px;">
                        Never share this code with anyone.
                    </p>
                    <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0;">
                    <p style="font-size:12px; color:#64748b; margin-bottom:0;">
                        If you didn't request this login code, you can safely ignore this email.
                    </p>
                </div>
                <div style="background:#f8fafc; padding:14px; text-align:center; font-size:12px; color:#64748b;">
                    © ${new Date().getFullYear()} MsgMe. All rights reserved.
                </div>
            </div>
        </div>
        `,
        });

        if (error) {
            otpStore.delete(normalizedPhone);
            throw new apiError(500, "Failed to send OTP email");
        }

        return res.status(200).json(
            new apiResponse(200, { cooldownSeconds: RESEND_COOLDOWN_MS / 1000 }, "OTP sent to your registered email")
        );
    } catch (error) {
        otpStore.delete(normalizedPhone);
        if (error instanceof apiError) throw error;
        throw new apiError(500, "Failed to send OTP email");
    }
});

// Verify OTP
const verifyOTP = asyncHandeler(async (req, res, next) => {
    const normalizedPhone = normalizePhone(req.body?.phoneNum);
    const otpStr = String(req.body?.otp ?? "").trim();

    if (!normalizedPhone || !/^\d{6}$/.test(otpStr)) {
        throw new apiError(400, "Valid phone number and 6-digit OTP are required");
    }

    const record = otpStore.get(normalizedPhone);
    if (!record) {
        throw new apiError(400, "No active OTP found or OTP has already been used");
    }

    if (Date.now() > record.expiresAt) {
        otpStore.delete(normalizedPhone);
        throw new apiError(400, "OTP has expired. Please request a new one.");
    }

    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
        otpStore.delete(normalizedPhone);
        throw new apiError(429, "Maximum OTP verification attempts exceeded. Please request a new OTP.");
    }

    const isValid = await bcrypt.compare(otpStr, record.otpHash);
    if (!isValid) {
        record.attempts += 1;
        const remaining = MAX_VERIFY_ATTEMPTS - record.attempts;

        if (remaining <= 0) {
            otpStore.delete(normalizedPhone);
            throw new apiError(429, "Maximum OTP verification attempts exceeded. Please request a new OTP.");
        }

        otpStore.set(normalizedPhone, record);
        throw new apiError(400, `Invalid OTP. ${remaining} attempt(s) remaining.`);
    }

    // One-time usage: delete immediately upon verification
    otpStore.delete(normalizedPhone);
    req.verifiedPhoneNum = Number(normalizedPhone);
    next();
});

export { sendOTP, verifyOTP };
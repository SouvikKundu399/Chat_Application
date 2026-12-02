import { Router } from "express";

import {
    registerUser,
    bypassRegister,
    logIn,
    logOut,
    updateUserInfo,
    updateAvatarImage,
    getUser,
} from "../controllers/user.controller.js";
import { sendOTP, verifyOTP } from "../controllers/otp.controller.js";
import { imageUpload } from "../middlewares/multer.middleware.js";
import authentication from "../middlewares/authentication.middleware.js";
import { createRateLimiter } from "../utils/rateLimiter.utils.js";

const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 25,
    message: "Too many authentication attempts.",
});

const otpSendLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
    keyGenerator: (req) => `${req.ip}:${String(req.body?.phoneNum ?? "").trim()}`,
    message: "Too many OTP requests.",
});

const userRoute = Router();

userRoute.route("/registration").post(
    authRateLimiter,
    imageUpload.single("avatar"),
    registerUser
);

userRoute.route("/otpSend").post(otpSendLimiter, sendOTP);

userRoute.route("/verifyOtp_login").post(
    authRateLimiter,
    verifyOTP,
    logIn
);

userRoute.route("/bypassLogin").post(authRateLimiter, bypassRegister);

userRoute.route("/logout").post(authentication, logOut);

userRoute.route("/update/avatar").put(
    authentication,
    imageUpload.single("avatar"),
    updateAvatarImage
);

userRoute.route("/update").put(authentication, updateUserInfo);

userRoute.route("/getUser").get(authentication, getUser);

export default userRoute;
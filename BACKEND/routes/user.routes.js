import { Router } from "express";

import {
    registerUser,
    logIn,
    logOut,
    updateUserInfo,
    updateAvatarImage,
    getUser
} from "../controllers/user.controller.js"
import { 
    sendOTP, 
    verifyOTP 
} from "../controllers/otp.controller.js";
import {imageUpload} from "../middlewares/multer.middleware.js";
import authentication from "../middlewares/authentication.middleware.js";


const userRoute = Router()

userRoute.route("/registration").post(
    imageUpload.single("avatar"),
    registerUser
)

userRoute.route("/otpSend").post(
    sendOTP,
)
userRoute.route("/verifyOtp_login").post(
    verifyOTP,
    logIn
)

userRoute.route("/bypassLogin").post(
    registerUser
)


userRoute.route("/logout").post(
    authentication,
    logOut
)

userRoute.route("/update/avatar").put(
    authentication,
    imageUpload.single("avatar"),
    updateAvatarImage
)
userRoute.route("/update").put(
    authentication,
    updateUserInfo,
)

userRoute.route("/getUser").get(
    authentication,
    getUser
)

export default userRoute
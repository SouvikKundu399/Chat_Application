import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import User from "../models/user.model.js"
import sendOtp from "../utils/otpVerificaton.utils.js";
import uploadOnCloudinary from "../utils/cloudinary.utils.js";
import jwt from "jsonwebtoken";


// phoneNumberVerificationViaOTP

// const phoneNumberVerificationViaOTP = ((otp) => {
//     // verify otp logic
//     return true // return false if otp is not matching
// })

// const generateOTP = () => {
//     return Math.floor(100000 + Math.random() * 900000).toString()
// }


const registerUser = asyncHandeler(async (req, res) => {
    // get user detail from user
    // check phone number is null or not
    // add new user 
    // verify opt
    // login user

    const { fullName, phoneNum, mail } = req.body

    if (!phoneNum) {
        throw new apiError(401, "Phone Number is required")
    }
    if (!fullName) {
        throw new apiError(401, "Name is required")
    }
    if (!mail) {
        throw new apiError(401, "Email is required")
    }

    const existedUser = await User.findOne({ phoneNum })
    if (existedUser) {
        throw new apiError(400, "User with this phone number has already existed")
    }

    const avatarFile = req.file;

    console.log("avatarFile:", avatarFile);

    const avatar = avatarFile
        ? await uploadOnCloudinary(avatarFile.buffer)
        : null;

    console.log("avatar:", avatar);

    const newUser = await User.create({
        fullName,
        avatar: avatar?.secure_url,
        phoneNum,
        mail,
    });

    if (!newUser) {
        throw new apiError(500, "User is unsuccessful to register")
    }

    const token = jwt.sign(
        {
            id: `${newUser._id}`
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "1d"
        }
    );
    const options = {
        httpOnly: true,
        sameSite: "none",
        secure: true
    }
    return res
        .status(200)
        .cookie("currentUserId", token, options)
        .json(
            new apiResponse(
                200,
                {
                    user: newUser
                },
                "User Registered Successfully"
            )
        )
})

const logIn = asyncHandeler(async (req, res) => {
    console.log("request body: ", typeof req.body.phoneNum);
    const { phoneNum } = req.body
    console.log("phoneNum: ", phoneNum);
    if (!phoneNum) {
        throw new apiError(400, "phoneNumber is required")
    }
    const isExistUser = await User.findOne({ phoneNum })
    if (!isExistUser) {
        throw new apiError(400, "Plz register your phone number")
    }
    // const otp = generateOTP()
    // sendOtp(phoneNum, otp)
    // if (!phoneNumberVerificationViaOTP(otp)){
    //     throw new apiError(400, "Your OTP is not matching")
    // }
    const token = jwt.sign(
        {
            id: `${isExistUser._id}`
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d"
        }
    );
    const options = {
        httpOnly: true,
        sameSite: "none",
        secure: true
    }
    return res
        .status(200)
        .cookie("currentUserId", token, options)
        .json(
            new apiResponse(
                200,
                {
                    user: isExistUser
                },
                "User LoggedIn Successfully"
            )
        )


})

const logOut = asyncHandeler(async (req, res) => {
    const options = {
        httpOnly: true,
        sameSite: "none",
        secure: true
    }
    return res
        .status(200)
        .clearCookie("currentUserId", options)
        .json(
            new apiResponse(
                200,
                {},
                "User Logged Out Successfully"
            )
        )
})

const updateUserInfo = asyncHandeler(async (req, res) => {
    const { fullName, mail, phoneNum } = req.body

    const information = [fullName, phoneNum, mail]
    const isEmptyInfo = information.every((info) => !info)

    if (isEmptyInfo) {
        throw new apiError(400, "Plz provide your information to update")
    }

    const updateFields = {}
    if (fullName) updateFields.fullName = fullName
    if (phoneNum) updateFields.phoneNum = phoneNum
    if (mail) updateFields.mail = mail

    const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        updateFields,
        { new: true }
    )

    if (!updatedUser) {
        throw new apiError(500, "User Information is unsuccessful to update")
    }

    return res
        .status(200)
        .json(
            new apiResponse(
                200,
                { user: updatedUser },
                "User Information Updated Successfully"
            )
        )
})

const updateAvatarImage = asyncHandeler(async (req, res) => {
    console.log("File:", req.file);

    if (!req.file) {
        throw new apiError(400, "Avatar image is required");
    }

    const newAvatar = await uploadOnCloudinary(req.file.buffer);

    console.log("newAvatar:", newAvatar);

    if (!newAvatar) {
        throw new apiError(500, "Avatar upload to Cloudinary failed");
    }

    const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        {
            avatar: newAvatar.secure_url
        },
        {
            new: true
        }
    );

    if (!updatedUser) {
        throw new apiError(500, "User avatar update failed");
    }

    return res.status(200).json(
        new apiResponse(
            200,
            {
                user: updatedUser
            },
            "User Avatar Updated Successfully"
        )
    );
});


const getUser = asyncHandeler(async (req, res) => {
    console.log("getUser called, req.user:", req.user);
    return res
        .status(200)
        .json(
            new apiResponse(
                200,
                {
                    user: req.user
                },
                "User Fetched Successfully"
            )
        )
})


export {
    registerUser,
    logIn,
    logOut,
    updateUserInfo,
    updateAvatarImage,
    getUser
}




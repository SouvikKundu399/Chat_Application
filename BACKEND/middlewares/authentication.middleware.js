import apiError from "../utils/apiError.utils.js";
import asyncHandeler from "../utils/asynHandler.utils.js";
import apiResponse from "../utils/apiResponse.utils.js";
import User from "../models/user.model.js";
import jwt from "jsonwebtoken";

const authentication = asyncHandeler(async(req,res,next) => {
        // console.log("Cookies: ", req);
        const token = req.cookies?.currentUserId || req.headers?.authorization?.split(" ")[1];
        console.log("authentication middleware called");
        console.log("token: ", token);
        if (!token){
            throw new apiError(401,"user must be loggedIn")
        }
        const userID = jwt.verify(token, process.env.JWT_SECRET).id
        // console.log("userID: ", userID);
        const user = await User.findById(userID).select("-password -__v -createdAt -updatedAt")
        // console.log("user: ", user);
        if (!user) {
            throw new apiError(501, "no user found")
        }
    
        req.user = user
        // console.log("req.user set in authentication middleware: ", req.user);
        next()
    })

export default authentication
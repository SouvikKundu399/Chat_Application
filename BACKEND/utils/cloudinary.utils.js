import dotenv from "dotenv";

dotenv.config();

import { v2 as cloudinary } from "cloudinary";
import streamifier from "streamifier";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (fileBuffer, options = {}) => {
    try {
        if (!fileBuffer) return null;

        const uploadOptions = {
            resource_type: options.resourceType || "auto",
            ...(options.folder ? { folder: options.folder } : {}),
        };

        const response = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                uploadOptions,
                (error, result) => {
                    if (error) return reject(error);
                    resolve(result);
                }
            );

            streamifier.createReadStream(fileBuffer).pipe(uploadStream);
        });

        return response;
    } catch (error) {
        console.error("Error uploading to Cloudinary:", error.message);
        return null;
    }
};

export default uploadOnCloudinary;
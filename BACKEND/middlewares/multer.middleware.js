import multer from "multer";
import path from "path";
import apiError from "../utils/apiError.utils.js";

const storage = multer.memoryStorage();

const MIME_TO_EXTENSIONS = {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/webp": [".webp"],
    "image/gif": [".gif"],
    "application/pdf": [".pdf"],
    "text/plain": [".txt"],
    "application/msword": [".doc"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    "audio/mpeg": [".mp3"],
    "audio/webm": [".webm"],
    "audio/ogg": [".ogg"],
};

const createUploader = ({ fileSize, allowedTypes }) => {
    return multer({
        storage,
        limits: {
            fileSize,
            files: 1,
        },
        fileFilter(req, file, cb) {
            const ext = path.extname(file.originalname || "").toLowerCase();
            const allowedExts = MIME_TO_EXTENSIONS[file.mimetype];

            if (!allowedTypes.includes(file.mimetype) || !allowedExts || !allowedExts.includes(ext)) {
                return cb(new apiError(400, "Unsupported or invalid file type."));
            }
            cb(null, true);
        },
    });
};

/**
 * Verifies magic bytes on uploaded binary files to prevent MIME spoofing.
 */
export const validateFileSignature = (file) => {
    if (!file?.buffer || file.buffer.length < 4) {
        return false;
    }

    const buf = file.buffer;
    const mime = file.mimetype;

    if (mime === "image/jpeg") {
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mime === "image/png") {
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mime === "image/webp") {
        return (
            buf.length >= 12 &&
            buf.slice(0, 4).toString("ascii") === "RIFF" &&
            buf.slice(8, 12).toString("ascii") === "WEBP"
        );
    }
    if (mime === "image/gif") {
        const header = buf.slice(0, 4).toString("ascii");
        return header === "GIF8";
    }
    if (mime === "application/pdf") {
        return buf.slice(0, 5).toString("ascii") === "%PDF-";
    }
    if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
        return buf[0] === 0x50 && buf[1] === 0x4b; // ZIP container
    }
    if (mime === "application/msword") {
        return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
    }
    if (mime === "text/plain") {
        // Reject null bytes (binary disguised as text)
        return !buf.slice(0, Math.min(buf.length, 512)).includes(0x00);
    }

    return true;
};

export const imageUpload = createUploader({
    fileSize: 3 * 1024 * 1024,
    allowedTypes: ["image/jpeg", "image/png", "image/webp"],
});

export const chatAttachmentUpload = createUploader({
    fileSize: 10 * 1024 * 1024,
    allowedTypes: [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "application/pdf",
        "text/plain",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
});

export const pdfUpload = createUploader({
    fileSize: 10 * 1024 * 1024,
    allowedTypes: ["application/pdf"],
});

export const voiceUpload = createUploader({
    fileSize: 10 * 1024 * 1024,
    allowedTypes: ["audio/mpeg", "audio/webm", "audio/ogg"],
});

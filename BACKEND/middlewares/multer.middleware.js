import multer from "multer";

const storage = multer.memoryStorage();

const createUploader = ({ fileSize, allowedTypes }) => {
    return multer({
        storage,
        limits: {
            fileSize
        },
        fileFilter(req, file, cb) {
            if (allowedTypes.includes(file.mimetype)) {
                cb(null, true);
            } else {
                cb(new Error("Invalid file type"));
            }
        }
    });
};

export const imageUpload = createUploader({
    fileSize: 3 * 1024 * 1024,
    allowedTypes: [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]
});


export const pdfUpload = createUploader({
    fileSize: 10 * 1024 * 1024,
    allowedTypes: [
        "application/pdf"
    ]
});

export const voiceUpload = createUploader({
    fileSize: 10 * 1024 * 1024,
    allowedTypes: [
        "audio/mpeg",
        "audio/webm",
        "audio/ogg"
    ]
});

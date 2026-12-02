import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Paperclip, Send, X, FileText, Loader2, AlertCircle } from "lucide-react";
import { socket, connectSocket } from "../socket";
import { Base_URL } from "../config";

const TYPING_IDLE_MS = 2000;
const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const formatFileSize = (bytes) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function SendMsg({ roomId: roomIdProp, chatId: chatIdProp, onMessageSent }) {
    const [message, setMessage] = useState("");
    const [attachment, setAttachment] = useState(null);
    const [attachmentPreview, setAttachmentPreview] = useState(null);
    const [isSending, setIsSending] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const typingTimeoutRef = useRef(null);
    const fileInputRef = useRef(null);

    const roomId = roomIdProp || sessionStorage.getItem("roomId");
    const chatId = chatIdProp || sessionStorage.getItem("chatId");

    useEffect(() => {
        connectSocket();
    }, []);

    useEffect(() => {
        return () => {
            clearTimeout(typingTimeoutRef.current);
            if (roomId) socket.emit("stop-typing", { roomId });
        };
    }, [roomId]);

    useEffect(() => {
        return () => {
            if (attachmentPreview) {
                URL.revokeObjectURL(attachmentPreview);
            }
        };
    }, [attachmentPreview]);

    const stopTyping = () => {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
        if (roomId) socket.emit("stop-typing", { roomId });
    };

    const clearAttachment = () => {
        if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
        setAttachment(null);
        setAttachmentPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleFileSelect = (e) => {
        setErrorMsg("");
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ALLOWED_MIME_TYPES.has(file.type)) {
            setErrorMsg("Unsupported file type. Allowed: JPG, PNG, WEBP, GIF, PDF, TXT, DOC/DOCX.");
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        const maxBytes = file.type.startsWith("image/")
            ? 5 * 1024 * 1024
            : 10 * 1024 * 1024;
        if (file.size > maxBytes) {
            setErrorMsg(
                file.type.startsWith("image/")
                    ? "Image size must be 5 MB or less."
                    : "Document size must be 10 MB or less."
            );
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        if (attachmentPreview) URL.revokeObjectURL(attachmentPreview);
        setAttachment(file);
        if (file.type.startsWith("image/")) {
            setAttachmentPreview(URL.createObjectURL(file));
        } else {
            setAttachmentPreview(null);
        }
    };

    const handleChange = (e) => {
        setMessage(e.target.value);
        if (errorMsg) setErrorMsg("");

        if (!roomId || !socket.connected) return;
        socket.emit("typing", { roomId });

        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(stopTyping, TYPING_IDLE_MS);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSending) return;

        if (!chatId) {
            setErrorMsg("Conversation not found.");
            return;
        }

        const trimmed = message.trim();
        if (!trimmed && !attachment) return;

        setErrorMsg("");

        // Send via multipart REST endpoint when a file attachment is included
        if (attachment) {
            setIsSending(true);
            try {
                const formData = new FormData();
                formData.append("attachment", attachment);
                if (trimmed) formData.append("message", trimmed);

                const res = await axios.post(
                    `${Base_URL}/msg/sendMsg/${chatId}`,
                    formData,
                    { withCredentials: true }
                );

                stopTyping();
                setMessage("");
                clearAttachment();
                if (res.data?.data) {
                    onMessageSent?.(res.data.data);
                }
            } catch (error) {
                // Keep text and file so user can retry without re-typing
                setErrorMsg(
                    error.response?.data?.message ||
                        "Failed to upload attachment. Please try again."
                );
            } finally {
                setIsSending(false);
            }
            return;
        }

        // Plain text message: send over Socket.IO with acknowledgement callback
        if (!socket.connected) {
            setErrorMsg("You appear to be offline. Reconnecting...");
            connectSocket();
            return;
        }

        setIsSending(true);
        let settled = false;

        const fallbackTimer = setTimeout(() => {
            if (!settled) {
                settled = true;
                setIsSending(false);
                setErrorMsg("Message send timed out. Please try again.");
            }
        }, 7000);

        socket.emit(
            "send-message",
            { chatId, message: trimmed, roomId },
            (ack) => {
                if (settled) return;
                settled = true;
                clearTimeout(fallbackTimer);
                setIsSending(false);

                if (ack?.ok) {
                    stopTyping();
                    setMessage("");
                    if (ack.message) onMessageSent?.(ack.message);
                } else {
                    // Preserve input text on failure
                    setErrorMsg(ack?.error || "Failed to send message. Please try again.");
                }
            }
        );
    };

    const canSend = (Boolean(message.trim()) || Boolean(attachment)) && !isSending;

    return (
        <div className="w-full space-y-2">
            {errorMsg && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                    <span className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errorMsg}
                    </span>
                    <button
                        type="button"
                        onClick={() => setErrorMsg("")}
                        className="p-0.5 rounded hover:bg-red-100 cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {attachment && (
                <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {attachmentPreview ? (
                            <img
                                src={attachmentPreview}
                                alt="Preview"
                                className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                        ) : (
                            <div className="w-10 h-10 rounded-lg bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                                <FileText className="w-5 h-5" />
                            </div>
                        )}
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-800 truncate">
                                {attachment.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                                {formatFileSize(attachment.size)}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={isSending}
                        onClick={clearAttachment}
                        aria-label="Remove attachment"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 w-full"
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,.doc,.docx"
                    onChange={handleFileSelect}
                    className="hidden"
                />

                <button
                    type="button"
                    disabled={isSending}
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach image or file"
                    aria-label="Attach image or file"
                    className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:text-violet-600 hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
                >
                    <Paperclip className="w-5 h-5" />
                </button>

                <input
                    type="text"
                    placeholder="Write a message..."
                    value={message}
                    onChange={handleChange}
                    disabled={isSending}
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-slate-100 border border-slate-200/80 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15 transition-all"
                />

                <button
                    type="submit"
                    disabled={!canSend}
                    aria-label="Send message"
                    className="shrink-0 w-10 h-10 md:w-auto md:px-4 md:py-2.5 flex items-center justify-center gap-1.5 rounded-full bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-xs"
                >
                    {isSending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <>
                            <Send className="w-4 h-4" />
                            <span className="hidden md:inline">Send</span>
                        </>
                    )}
                </button>
            </form>
        </div>
    );
}

export default SendMsg;
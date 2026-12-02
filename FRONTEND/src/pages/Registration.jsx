import React, { useState, useRef, useId, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Camera, User, Loader2, AlertCircle, MessageCircle } from "lucide-react";
import { login } from "../redux/auth/authSlice";
import { connectSocket } from "../socket";
import { Base_URL } from "../config";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function Registration() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const fileInputRef = useRef(null);

    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        phone: "",
        avatar: null,
    });
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const fullNameId = useId();
    const emailId = useId();
    const phoneId = useId();
    const avatarId = useId();

    useEffect(() => {
        return () => {
            if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        };
    }, [avatarPreview]);

    const handleAvatarChange = (e) => {
        setErrorMsg("");
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
            setErrorMsg("Avatar must be a JPG, PNG, or WEBP image.");
            return;
        }
        if (file.size > 3 * 1024 * 1024) {
            setErrorMsg("Avatar size must be 3 MB or less.");
            return;
        }

        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setFormData((prev) => ({ ...prev, avatar: file }));
        setAvatarPreview(URL.createObjectURL(file));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;

        const fullName = formData.fullName.trim();
        const email = formData.email.trim();
        const phone = formData.phone.trim().replace(/\s+/g, "");

        if (fullName.length < 2) {
            setErrorMsg("Full name must be at least 2 characters.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setErrorMsg("Please enter a valid email address.");
            return;
        }
        if (!/^\d{10,15}$/.test(phone)) {
            setErrorMsg("Phone number must be 10 to 15 digits.");
            return;
        }

        setLoading(true);
        setErrorMsg("");

        const data = new FormData();
        data.append("fullName", fullName);
        data.append("mail", email);
        data.append("phoneNum", phone);
        if (formData.avatar) {
            data.append("avatar", formData.avatar);
        }

        try {
            const res = await axios.post(`${Base_URL}/user/registration`, data, {
                withCredentials: true,
            });
            const user = res.data?.data?.user;
            if (user) {
                dispatch(login(user));
                sessionStorage.setItem("currentUser", JSON.stringify(user));
                connectSocket();
                navigate("/allcontacts");
            }
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message || "Failed to register account."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-dvh bg-slate-50 flex items-center justify-center px-4 py-10">
            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-violet-600 flex items-center justify-center shadow-sm mb-3">
                        <MessageCircle className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        MsgMe
                    </h1>
                </div>

                <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
                    <h2 className="text-lg font-bold text-slate-900 text-center">
                        Create your account
                    </h2>
                    <p className="text-sm text-slate-500 text-center mt-1 mb-6">
                        Sign up to start messaging in real time
                    </p>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Avatar uploader */}
                        <div className="flex flex-col items-center mb-2">
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-22 h-22 rounded-full overflow-hidden bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center hover:border-violet-500 transition-colors cursor-pointer"
                                >
                                    {avatarPreview ? (
                                        <img
                                            src={avatarPreview}
                                            alt="Avatar preview"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <User className="w-8 h-8 text-slate-400" />
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    aria-label="Upload photo"
                                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-violet-600 border-2 border-white flex items-center justify-center text-white shadow-xs hover:bg-violet-700 cursor-pointer"
                                >
                                    <Camera className="w-3.5 h-3.5" />
                                </button>

                                <input
                                    ref={fileInputRef}
                                    id={avatarId}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                />
                            </div>
                            <span className="text-xs text-slate-500 mt-2">
                                Profile photo (optional, max 3 MB)
                            </span>
                        </div>

                        <div>
                            <label
                                htmlFor={fullNameId}
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Full Name
                            </label>
                            <input
                                id={fullNameId}
                                type="text"
                                placeholder="e.g. Rahul Sharma"
                                value={formData.fullName}
                                onChange={(e) =>
                                    setFormData({ ...formData, fullName: e.target.value })
                                }
                                disabled={loading}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 transition-all"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor={emailId}
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Email Address
                            </label>
                            <input
                                id={emailId}
                                type="email"
                                placeholder="you@example.com"
                                value={formData.email}
                                onChange={(e) =>
                                    setFormData({ ...formData, email: e.target.value })
                                }
                                disabled={loading}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 transition-all"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor={phoneId}
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Phone Number
                            </label>
                            <input
                                id={phoneId}
                                type="tel"
                                inputMode="tel"
                                placeholder="10 to 15 digit number"
                                value={formData.phone}
                                onChange={(e) =>
                                    setFormData({ ...formData, phone: e.target.value })
                                }
                                disabled={loading}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 transition-all"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Creating Account...</span>
                                </>
                            ) : (
                                <span>Create Account</span>
                            )}
                        </button>
                    </form>

                    <div className="mt-6 pt-5 border-t border-slate-100 text-center">
                        <p className="text-slate-500 text-sm">
                            Already have an account?{" "}
                            <button
                                type="button"
                                onClick={() => navigate("/")}
                                className="text-violet-600 font-semibold hover:text-violet-700 hover:underline cursor-pointer"
                            >
                                Sign in
                            </button>
                        </p>
                    </div>
                </div>

                <p className="mt-6 text-xs text-slate-400 text-center">
                    © {new Date().getFullYear()} MsgMe • Private Real-Time Messaging
                </p>
            </div>
        </div>
    );
}

export default Registration;
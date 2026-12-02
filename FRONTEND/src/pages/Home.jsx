import React, { useState, useId } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Loader2, AlertCircle, Phone } from "lucide-react";
import { Base_URL } from "../config";

const showBypass = import.meta.env.VITE_ENABLE_BYPASS_LOGIN === "true";

function OtpSend() {
    const navigate = useNavigate();
    const phoneId = useId();

    const [phone, setPhone] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const handelOnSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;

        const cleaned = phone.trim().replace(/\s+/g, "");
        if (!/^\d{10,15}$/.test(cleaned)) {
            setErrorMsg("Please enter a valid 10 to 15 digit phone number.");
            return;
        }

        setLoading(true);
        setErrorMsg("");

        try {
            const res = await axios.post(
                `${Base_URL}/user/otpSend`,
                { phoneNum: cleaned },
                { withCredentials: true }
            );
            navigate(`/verify-otp/${cleaned}`, {
                state: {
                    phoneNum: cleaned,
                    infoMessage: res.data?.message || "OTP sent to your email.",
                },
            });
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message ||
                    "Failed to send OTP. Please check your phone number."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-dvh bg-slate-50 flex items-center justify-center px-4 py-10">
            <div className="w-full max-w-md">
                {/* Brand Mark */}
                <div className="flex flex-col items-center mb-7">
                    <div className="w-12 h-12 rounded-2xl bg-violet-600 flex items-center justify-center shadow-sm mb-3">
                        <MessageCircle className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        MsgMe
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Simple, secure 1:1 messaging
                    </p>
                </div>

                {/* Card */}
                <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
                    <h2 className="text-lg font-bold text-slate-900 text-center">
                        Sign in to your account
                    </h2>
                    <p className="text-sm text-slate-500 text-center mt-1 mb-6">
                        We&apos;ll send a one-time code to your registered email
                    </p>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handelOnSubmit} className="space-y-4">
                        <div>
                            <label
                                htmlFor={phoneId}
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Phone Number
                            </label>
                            <div className="relative">
                                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    id={phoneId}
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="Enter 10-digit phone number"
                                    value={phone}
                                    onChange={(e) => {
                                        setPhone(e.target.value);
                                        if (errorMsg) setErrorMsg("");
                                    }}
                                    disabled={loading}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 transition-all"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || !phone.trim()}
                            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Sending OTP...</span>
                                </>
                            ) : (
                                <span>Send Login Code</span>
                            )}
                        </button>
                    </form>

                    <div className="mt-6 pt-5 border-t border-slate-100 text-center">
                        <p className="text-slate-500 text-sm">
                            New to MsgMe?{" "}
                            <button
                                type="button"
                                onClick={() => navigate("/registration")}
                                className="text-violet-600 font-semibold hover:text-violet-700 hover:underline cursor-pointer"
                            >
                                Create an account
                            </button>
                        </p>
                    </div>
                </div>

                {showBypass && (
                    <button
                        type="button"
                        onClick={() => navigate("/byPass")}
                        className="w-full mt-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium text-sm hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        Dev Quick Entry (Bypass OTP)
                    </button>
                )}

                <p className="mt-6 text-xs text-slate-400 text-center">
                    © {new Date().getFullYear()} MsgMe • Private Real-Time Messaging
                </p>
            </div>
        </div>
    );
}

export default OtpSend;
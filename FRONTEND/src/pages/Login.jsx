import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { InputOtp } from "primereact/inputotp";
import { MessageCircle, ArrowLeft, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { login } from "../redux/auth/authSlice";
import { connectSocket } from "../socket";
import { Base_URL } from "../config";

function Login() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const location = useLocation();
    const { phoneNum } = useParams();

    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [cooldown, setCooldown] = useState(60);
    const [errorMsg, setErrorMsg] = useState("");
    const [infoMsg, setInfoMsg] = useState(
        location.state?.infoMessage || "Enter the 6-digit code sent to your email."
    );

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => {
            setCooldown((c) => (c > 0 ? c - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const handelOnSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;

        const otpStr = String(otp || "").trim();
        if (!/^\d{6}$/.test(otpStr)) {
            setErrorMsg("Please enter the complete 6-digit OTP.");
            return;
        }

        setLoading(true);
        setErrorMsg("");

        try {
            const res = await axios.post(
                `${Base_URL}/user/verifyOtp_login`,
                { phoneNum, otp: otpStr },
                { withCredentials: true }
            );

            const user = res.data?.data?.user;
            if (user) {
                dispatch(login(user));
                sessionStorage.setItem("currentUser", JSON.stringify(user));
                connectSocket();
                navigate("/allcontacts");
            }
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message || "Invalid OTP. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (resending || cooldown > 0) return;
        setResending(true);
        setErrorMsg("");

        try {
            const res = await axios.post(
                `${Base_URL}/user/otpSend`,
                { phoneNum },
                { withCredentials: true }
            );
            setInfoMsg(res.data?.message || "A new OTP has been sent to your email.");
            setCooldown(res.data?.data?.cooldownSeconds || 60);
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message || "Failed to resend OTP."
            );
        } finally {
            setResending(false);
        }
    };

    return (
        <div className="min-h-dvh bg-slate-50 flex items-center justify-center px-4 py-10">
            <style>{`
                .otp-light-theme .p-inputotp {
                    gap: 0.5rem;
                }
                .otp-light-theme .p-inputotp-input {
                    width: 2.65rem;
                    height: 3rem;
                    text-align: center;
                    font-size: 1.125rem;
                    font-weight: 600;
                    color: #0f172a;
                    background: #ffffff;
                    border: 1px solid #cbd5e1;
                    border-radius: 0.75rem;
                    transition: all 0.15s ease;
                }
                .otp-light-theme .p-inputotp-input:focus {
                    outline: none;
                    border-color: #7c3aed;
                    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.15);
                }
                @media (min-width: 640px) {
                    .otp-light-theme .p-inputotp-input {
                        width: 3rem;
                        height: 3.25rem;
                        font-size: 1.25rem;
                    }
                }
            `}</style>

            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-7">
                    <div className="w-12 h-12 rounded-2xl bg-violet-600 flex items-center justify-center shadow-sm mb-3">
                        <MessageCircle className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        MsgMe
                    </h1>
                </div>

                <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
                    <button
                        type="button"
                        onClick={() => navigate("/")}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-4 cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Change phone number
                    </button>

                    <h2 className="text-lg font-bold text-slate-900 text-center">
                        Verify OTP
                    </h2>
                    <p className="text-sm text-slate-500 text-center mt-1 mb-5">
                        Account: <span className="font-medium text-slate-700">{phoneNum}</span>
                    </p>

                    {infoMsg && !errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-violet-50 border border-violet-100 text-violet-700 text-xs flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{infoMsg}</span>
                        </div>
                    )}

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handelOnSubmit} className="space-y-5">
                        <div className="flex justify-center otp-light-theme">
                            <InputOtp
                                length={6}
                                integerOnly
                                value={otp}
                                onChange={(e) => {
                                    setOtp(e.value || "");
                                    if (errorMsg) setErrorMsg("");
                                }}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading || String(otp || "").length < 6}
                            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Verifying...</span>
                                </>
                            ) : (
                                <span>Verify &amp; Sign In</span>
                            )}
                        </button>
                    </form>

                    <div className="mt-5 text-center">
                        <button
                            type="button"
                            disabled={resending || cooldown > 0}
                            onClick={handleResendOtp}
                            className="text-xs font-semibold text-violet-600 hover:text-violet-700 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {resending
                                ? "Sending new code..."
                                : cooldown > 0
                                ? `Resend code in ${cooldown}s`
                                : "Resend verification code"}
                        </button>
                    </div>
                </div>

                <p className="mt-6 text-xs text-slate-400 text-center">
                    © {new Date().getFullYear()} MsgMe • Private Real-Time Messaging
                </p>
            </div>
        </div>
    );
}

export default Login;
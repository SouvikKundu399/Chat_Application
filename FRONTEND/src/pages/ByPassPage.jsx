import React, { useState } from "react";
import axios from "axios";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { getPhoneNum, getYourName, getEmail } from "./generate";
import { login } from "../redux/auth/authSlice";
import { connectSocket } from "../socket";
import { Base_URL } from "../config";

function ByPassPage() {
    const [yourName, setYourName] = useState(getYourName());
    const [phoneNum, setPhoneNum] = useState(getPhoneNum());
    const [email, setEmail] = useState(getEmail());
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const dispatch = useDispatch();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;

        setLoading(true);
        setErrorMsg("");

        try {
            const res = await axios.post(
                `${Base_URL}/user/bypassLogin`,
                { fullName: yourName, phoneNum, mail: email },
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
                error.response?.data?.message || "Bypass entry failed or is disabled."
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
                    <button
                        type="button"
                        onClick={() => navigate("/")}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-4 cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Login
                    </button>

                    <h2 className="text-lg font-bold text-slate-900 text-center">
                        Dev Quick Entry
                    </h2>
                    <p className="text-sm text-slate-500 text-center mt-1 mb-6">
                        Local development shortcut (disabled in production)
                    </p>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label
                                htmlFor="name"
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Name
                            </label>
                            <input
                                id="name"
                                type="text"
                                value={yourName}
                                onChange={(e) => setYourName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="phoneNum"
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Phone Number
                            </label>
                            <input
                                id="phoneNum"
                                type="text"
                                value={phoneNum}
                                onChange={(e) => setPhoneNum(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="email"
                                className="block text-sm font-medium text-slate-700 mb-1.5"
                            >
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Entering...</span>
                                </>
                            ) : (
                                <span>Enter Workspace</span>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default ByPassPage;
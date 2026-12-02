import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
    ArrowLeft,
    Search,
    UserPlus,
    Loader2,
    AlertCircle,
    MessageCircle,
} from "lucide-react";
import { Base_URL } from "../config";
import { setActiveTab, upsertConnection } from "../redux/auth/authSlice";
import Avatar from "../components/Avatar";

function AddNewContact() {
    const [phoneNum, setPhoneNum] = useState("");
    const [peerName, setPeerName] = useState("");
    const [foundUser, setFoundUser] = useState(null);
    const [searching, setSearching] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const navigate = useNavigate();
    const dispatch = useDispatch();

    const handleSearch = async () => {
        const cleaned = phoneNum.trim().replace(/\s+/g, "");
        if (!/^\d{10,15}$/.test(cleaned)) {
            setErrorMsg("Enter a valid 10 to 15 digit phone number to look up.");
            return;
        }

        setSearching(true);
        setErrorMsg("");
        setFoundUser(null);

        try {
            const res = await axios.post(
                `${Base_URL}/chat/peerName`,
                { mobileNumber: cleaned },
                { withCredentials: true }
            );
            const data = res.data?.data;
            setFoundUser({
                fullName: data?.peerName || "",
                avatar: data?.avatar || null,
            });
            if (!peerName.trim() && data?.peerName) {
                setPeerName(data.peerName);
            }
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message || "No user found with this phone number."
            );
        } finally {
            setSearching(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;

        const cleaned = phoneNum.trim().replace(/\s+/g, "");
        if (!/^\d{10,15}$/.test(cleaned)) {
            setErrorMsg("Please enter a valid 10 to 15 digit phone number.");
            return;
        }

        setSubmitting(true);
        setErrorMsg("");

        try {
            const res = await axios.post(
                `${Base_URL}/chat/addChat`,
                {
                    mobileNumber: cleaned,
                    peerName: peerName.trim(),
                },
                { withCredentials: true }
            );

            const connection = res.data?.data?.connection;
            if (connection) {
                dispatch(upsertConnection(connection));
            }
            dispatch(setActiveTab("contacts"));
            navigate("/allcontacts");
        } catch (error) {
            setErrorMsg(
                error.response?.data?.message || "Failed to add contact."
            );
        } finally {
            setSubmitting(false);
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
                        onClick={() => navigate("/allcontacts")}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-4 cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Chats &amp; Contacts
                    </button>

                    <h2 className="text-lg font-bold text-slate-900">
                        Add New Contact
                    </h2>
                    <p className="text-sm text-slate-500 mt-1 mb-6">
                        Look up a registered phone number and assign an optional custom nickname.
                    </p>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Phone Number
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="Enter 10-digit phone number"
                                    value={phoneNum}
                                    onChange={(e) => {
                                        setPhoneNum(e.target.value);
                                        if (errorMsg) setErrorMsg("");
                                    }}
                                    disabled={submitting}
                                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15"
                                />
                                <button
                                    type="button"
                                    onClick={handleSearch}
                                    disabled={searching || submitting}
                                    title="Find user"
                                    className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                    {searching ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Search className="w-4 h-4" />
                                    )}
                                    <span>Lookup</span>
                                </button>
                            </div>
                        </div>

                        {foundUser && (
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-violet-50/70 border border-violet-100">
                                <Avatar
                                    src={foundUser.avatar}
                                    name={foundUser.fullName}
                                    size="sm"
                                />
                                <div className="min-w-0">
                                    <p className="text-xs text-violet-700 font-medium">
                                        Account found
                                    </p>
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                        {foundUser.fullName}
                                    </p>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Custom Nickname{" "}
                                <span className="text-slate-400 font-normal">(optional)</span>
                            </label>
                            <input
                                type="text"
                                maxLength={50}
                                placeholder="e.g. Rahul College"
                                value={peerName}
                                onChange={(e) => setPeerName(e.target.value)}
                                disabled={submitting}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15"
                            />
                            <p className="text-[11px] text-slate-400 mt-1">
                                Only visible to you. Leave blank to use their account name.
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || !phoneNum.trim()}
                            className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Adding Contact...</span>
                                </>
                            ) : (
                                <>
                                    <UserPlus className="w-4 h-4" />
                                    <span>Add Contact</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default AddNewContact;
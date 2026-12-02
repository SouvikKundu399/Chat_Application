import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { Settings } from "lucide-react";
import { Base_URL } from "../config";
import { getCurrentUser } from "../redux/auth/authSlice";
import Avatar from "./Avatar";

function Profile({ compact = false }) {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const currentUser = useSelector((state) => state.auth.currentUser);
    const [loading, setLoading] = useState(!currentUser);

    useEffect(() => {
        if (currentUser) {
            setLoading(false);
            return;
        }

        axios
            .get(`${Base_URL}/user/getUser`, { withCredentials: true })
            .then((response) => {
                const user = response.data?.data?.user;
                if (user) {
                    dispatch(getCurrentUser(user));
                    sessionStorage.setItem("currentUser", JSON.stringify(user));
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, [currentUser, dispatch]);

    if (compact) {
        return (
            <button
                type="button"
                onClick={() => navigate("/UpdateProfile")}
                title="Edit Profile"
                className="flex items-center gap-2.5 min-w-0 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer text-left"
            >
                {loading ? (
                    <div className="w-9 h-9 rounded-full bg-slate-200 animate-pulse shrink-0" />
                ) : (
                    <Avatar
                        src={currentUser?.avatar}
                        name={currentUser?.fullName || "Me"}
                        size="sm"
                        isOnline={true}
                        showStatus={true}
                    />
                )}
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                        {loading ? "Loading..." : currentUser?.fullName || "My Profile"}
                    </p>
                    <p className="text-[11px] text-emerald-600 font-medium leading-tight">
                        Online
                    </p>
                </div>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={() => navigate("/UpdateProfile")}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100/80 transition-colors cursor-pointer text-left group"
        >
            {loading ? (
                <div className="w-11 h-11 rounded-full bg-slate-200 animate-pulse shrink-0" />
            ) : (
                <Avatar
                    src={currentUser?.avatar}
                    name={currentUser?.fullName || "Me"}
                    size="md"
                    isOnline={true}
                    showStatus={true}
                />
            )}

            <div className="flex-1 min-w-0">
                {loading ? (
                    <>
                        <div className="h-3.5 w-24 bg-slate-200 rounded animate-pulse mb-1.5" />
                        <div className="h-2.5 w-14 bg-slate-200 rounded animate-pulse" />
                    </>
                ) : (
                    <>
                        <p className="text-sm font-semibold text-slate-900 truncate">
                            {currentUser?.fullName || "Unnamed User"}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                            {currentUser?.phoneNum || "View profile"}
                        </p>
                    </>
                )}
            </div>

            <Settings className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors shrink-0" />
        </button>
    );
}

export default Profile;
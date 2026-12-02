import React, { useState } from "react";
import axios from "axios";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { logout } from "../redux/auth/authSlice";
import { disconnectSocket } from "../socket";
import { Base_URL } from "../config";
import ConfirmModal from "./ConfirmModal";

function Logout({ compact = false }) {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [showConfirm, setShowConfirm] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const performLogout = async () => {
        setIsLoggingOut(true);
        try {
            await axios.post(
                `${Base_URL}/user/logout`,
                {},
                { withCredentials: true }
            );
        } catch {
            // Even if token already expired on server, clear local session cleanly
        } finally {
            disconnectSocket();
            dispatch(logout());
            setIsLoggingOut(false);
            setShowConfirm(false);
            navigate("/");
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setShowConfirm(true)}
                title="Logout"
                className={
                    compact
                        ? "p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        : "w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-200 bg-white text-red-600 text-sm font-medium hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                }
            >
                <LogOut className="w-4 h-4 shrink-0" />
                {!compact && <span>Logout</span>}
            </button>

            <ConfirmModal
                isOpen={showConfirm}
                title="Log out of MsgMe?"
                message="You will be signed out of this session and appear offline to your contacts."
                confirmText="Log out"
                cancelText="Stay signed in"
                variant="danger"
                isLoading={isLoggingOut}
                onConfirm={performLogout}
                onCancel={() => setShowConfirm(false)}
            />
        </>
    );
}

export default Logout;
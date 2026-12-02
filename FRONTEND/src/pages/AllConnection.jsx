import React from "react";
import { MessageCircle, ShieldCheck, Lock } from "lucide-react";
import Sidebar from "../components/Sidebar";

function AllConnection() {
    return (
        <div className="h-dvh w-full flex bg-white overflow-hidden">
            {/* Left Sidebar: full width on mobile, fixed column on desktop */}
            <Sidebar className="w-full md:w-88 lg:w-96 shrink-0" />

            {/* Desktop Right Empty Panel */}
            <main className="hidden md:flex flex-1 flex-col items-center justify-center bg-slate-50 px-8 text-center">
                <div className="max-w-md">
                    <div className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-600 mx-auto mb-5 shadow-xs">
                        <MessageCircle className="w-8 h-8" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">
                        Welcome to MsgMe
                    </h2>
                    <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                        Select a conversation from the sidebar or switch to the{" "}
                        <span className="font-medium text-slate-700">Contacts</span>{" "}
                        tab to manage your connections and custom nicknames.
                    </p>

                    <div className="mt-6 flex items-center justify-center gap-4 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-emerald-500" />
                            Verified Sessions
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-4 h-4 text-violet-500" />
                            Private 1:1 Rooms
                        </span>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default AllConnection;
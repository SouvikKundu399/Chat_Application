import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  getChatId,
  getPeerUser,
  getSavedAs,
} from "../redux/auth/authSlice";
import Logout from "../components/Logout";
import Profile from "../components/Profile";

function AllConnection() {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const Base_URL = import.meta.env.VITE_BACKEND_URL;

  // ================= FETCH CONNECTIONS =================
  useEffect(() => {
    axios
      .get(`${Base_URL}/chat/getAllConnections`, {
        withCredentials: true,
      })
      .then((res) => setMembers(res.data.data))
      .catch((err) => {
        console.error(err);
        alert("Loading Problem");
      });
  }, []);

  // ================= REHYDRATE REDUX =================
  useEffect(() => {
    const peerUser = sessionStorage.getItem("peerUser");
    const chatId = sessionStorage.getItem("chatId");
    const savedAs = sessionStorage.getItem("savedAs");

    if (peerUser && chatId) {
      try {
        dispatch(getPeerUser(JSON.parse(peerUser)));
        dispatch(getChatId(chatId));
        dispatch(getSavedAs(savedAs || ""));
      } catch (err) {
        console.error(err);

        sessionStorage.removeItem("peerUser");
        sessionStorage.removeItem("chatId");
        sessionStorage.removeItem("savedAs");
      }
    }
  }, [dispatch]);

  // ================= CLICK CONTACT =================
  const handleClick = (member) => {
    dispatch(getPeerUser(member.user));
    dispatch(getChatId(member.chatId));
    dispatch(getSavedAs(member.savedAs || member.user?.fullName || ""));

    sessionStorage.setItem("peerUser", JSON.stringify(member.user));
    sessionStorage.setItem("chatId", member.chatId);
    sessionStorage.setItem(
      "savedAs",
      member.savedAs || member.user?.fullName || ""
    );

    navigate(`/chat/${member.chatId}`);
  };

  // ================= SEARCH =================
  const filteredMembers = members.filter((member) => {
    const name = member.savedAs || member.user?.fullName || "";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  // ================= FORMAT TIME =================
  const formatTime = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="h-screen w-full flex bg-[#170f28] relative overflow-hidden">

      {/* ===== AMBIENT VIOLET GLOW ===== */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-150 h-150 bg-purple-600/30 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-100 h-100 bg-violet-500/20 rounded-full blur-[100px]" />
      </div>

      {/* ================= LEFT SIDEBAR (desktop only) ================= */}
      <aside className="hidden md:flex relative z-10 w-64 h-full bg-[#241a3d]/95 backdrop-blur border-r border-purple-400/20 flex-col items-center px-6 py-8 shrink-0">
        <Profile />

        <div className="w-full mt-auto flex flex-col gap-3">
          <button
            onClick={() => navigate("/addNewContact")}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-linear-to-r from-purple-500 to-fuchsia-500 text-white font-semibold hover:from-purple-600 hover:to-fuchsia-600 transition"
          >
            <span className="text-lg leading-none">+</span>
            Add New
          </button>

          <Logout />
        </div>
      </aside>

      {/* ================= CONTACT LIST ================= */}
      <section className="relative z-10 w-full md:w-96 h-full bg-[#2c2049]/90 backdrop-blur md:border-r border-purple-400/20 flex flex-col shrink-0">

        {/* Header */}
        <div className="px-4 md:px-5 py-4 md:py-5 border-b border-purple-400/20 relative">

          {/* Mobile top row: avatar + title + menu */}
          <div className="md:hidden flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-linear-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center text-white text-sm font-bold">
                {(() => {
                  const cu = JSON.parse(sessionStorage.getItem("currentUser") || "{}");
                  return cu?.avatar
                    ? <img src={cu.avatar} alt="Me" className="w-full h-full object-cover" />
                    : (cu?.fullName?.charAt(0)?.toUpperCase() || "U");
                })()}
              </div>
              <span className="text-sm font-semibold text-white">Chats</span>
            </div>

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-2 rounded-full hover:bg-white/10 active:bg-white/15 text-gray-200 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {/* Mobile dropdown menu */}
          {mobileMenuOpen && (
            <div className="md:hidden absolute right-4 top-14 z-20 w-56 rounded-xl bg-[#241a3d] border border-purple-400/20 shadow-xl shadow-purple-950/40 p-3 flex flex-col gap-2">
              <div className="pb-2 border-b border-purple-400/20">
                <Profile />
              </div>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/addNewContact");
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-linear-to-r from-purple-500 to-fuchsia-500 text-white text-sm font-semibold hover:from-purple-600 hover:to-fuchsia-600 transition"
              >
                <span className="text-lg leading-none">+</span>
                Add New
              </button>

              <Logout />
            </div>
          )}

          {/* Search bar */}
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 border border-purple-400/20">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-4 h-4 text-purple-300/60 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
              />
            </svg>

            <input
              type="text"
              placeholder="Search messages or users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-base md:text-sm text-gray-100 placeholder-purple-300/50 focus:outline-none"
            />
          </div>
        </div>

        {/* ================= CONTACTS ================= */}
        <div className="flex-1 overflow-y-auto">
          {filteredMembers.length > 0 ? (
            filteredMembers.map((member) => (
              <div
                key={member.chatId}
                onClick={() => handleClick(member)}
                className="flex items-center gap-3 px-4 md:px-5 py-3.5 cursor-pointer border-b border-purple-400/10 hover:bg-white/5 active:bg-white/10 transition"
              >
                {/* Avatar */}
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-linear-to-br from-purple-500 to-fuchsia-500 text-white flex items-center justify-center font-bold">
                  {member.user?.avatar ? (
                    <img
                      src={member.user.avatar}
                      alt={member.user?.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>
                      {(member.savedAs || member.user?.fullName)
                        ?.charAt(0)
                        ?.toUpperCase()}
                    </span>
                  )}
                </div>

                {/* Name + Last Message */}
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <p className="font-semibold text-gray-100 truncate">
                      {member.savedAs || member.user?.fullName}
                    </p>

                    <span className="text-xs text-purple-300/60 ml-2 shrink-0">
                      {formatTime(member.lastMessage?.sentAt)}
                    </span>
                  </div>

                  <p className="text-sm text-purple-200/50 truncate">
                    {member.lastMessage?.text ||
                      member.user?.phoneNum ||
                      "No messages yet"}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-purple-300/50 text-sm mt-6">
              No contacts found
            </p>
          )}
        </div>
      </section>

      {/* ================= RIGHT PANEL (desktop only placeholder) ================= */}
      <div className="relative z-10 hidden md:flex flex-1 items-center justify-center">
        <p className="text-purple-200/40 text-lg">
          Select a contact to start chatting
        </p>
      </div>
    </div>
  );
}

export default AllConnection;
import React, { use, useEffect, useState } from 'react'
import { useNavigate } from "react-router-dom"
import axios from 'axios'
import SendMsg from '../components/SendMsg'
import { socket } from '../socket'
import { getRoomId } from '../redux/auth/authSlice.js'
import { useDispatch } from 'react-redux'

function Chat() {
  const chatId = sessionStorage.getItem("chatId")
  const navigate = useNavigate()
  const Base_URL = import.meta.env.VITE_BACKEND_URL
  const dispatch = useDispatch();

  const [allChat, setAllChat] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState("")


  const generateRoomId = (chatId) => {
    dispatch(getRoomId(chatId));
    sessionStorage.setItem("roomId", chatId);
    return chatId;
  };
  const roomId = generateRoomId(chatId)

  const currentUser = JSON.parse(sessionStorage.getItem("currentUser"))
  const peerUser = JSON.parse(sessionStorage.getItem("peerUser"))
  const memberName = sessionStorage.getItem("savedAs")

  const formatTime = (date) => {
    if (!date) return ""
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  useEffect(() => {
    const handleNewMsg = (newMsg) => {
      try {
        console.log(newMsg)
        setAllChat((prev) => [...prev, newMsg])
      } catch (error) {
        console.error("Error handling new message:", error)
      }
    }

    const handelDeleteMsg = (deletedMsgId) => {
      try {
        setAllChat((prevMsg) =>
          prevMsg.filter((msg) => msg._id !== deletedMsgId)
        )
      } catch (error) {
        console.error("Error handling delete message:", error)
      }
    }

    const handleUpdateMsg = ({ editMessage, msgID }) => {
      try {
        setAllChat((prevMsg) =>
          prevMsg.map((msg) => (msg._id === msgID ? editMessage : msg))
        )
        setEditingId(null)
        setEditText("")
      } catch (error) {
        console.error("Error handling update message:", error)
      }
    }

    socket.emit("join-room", roomId)

    socket.on("new-message", handleNewMsg)
    socket.on("deleted-msgId", handelDeleteMsg)
    socket.on("updated-msg", handleUpdateMsg)

    handelAllChat()

    return () => {
      socket.emit("leave-room", roomId)
      socket.off("new-message", handleNewMsg)
      socket.off("deleted-msgId", handelDeleteMsg)
      socket.off("updated-msg", handleUpdateMsg)
    }
  }, [chatId, roomId])

  const handelAllChat = () => {
    axios.post(
      `${Base_URL}/msg/getMsg/${chatId}`,
      {},
      { withCredentials: true }
    )
      .then((res) => {
        setAllChat(res.data.data)
      })
      .catch(() => alert("Sorry Failed to Fetch Your Info"))
  }

  const handelDelete = (msgId) => {
    socket.emit("delete-message", { msgId, roomId })
  }

  const handelUpdateClick = (chat) => {
    setEditingId(chat._id)
    setEditText(chat.message)
  }

  const handelUpdateSubmit = () => {
    if (!editText.trim()) return
    socket.emit("edit-msg", { editingId, editText, roomId })
  }

  const handelCancel = () => {
    setEditingId(null)
    setEditText("")
  }

  const formatDateLabel = (dateStr) => {
    const msgDate = new Date(dateStr)
    const today = new Date()
    const yesterday = new Date()
    yesterday.setDate(today.getDate() - 1)

    if (msgDate.toDateString() === today.toDateString()) return "Today"
    if (msgDate.toDateString() === yesterday.toDateString()) return "Yesterday"

    return msgDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-[#170f28] overflow-hidden">

      {/* ===== AMBIENT VIOLET GLOW ===== */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-150 h-150 bg-purple-600/30 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-100 h-100 bg-violet-500/20 rounded-full blur-[100px]" />
      </div>

      {/* ================= HEADER ================= */}
      <div className="relative z-10 w-full bg-[#241a3d]/95 backdrop-blur border-b border-purple-400/20 px-3 md:px-5 py-3 flex items-center gap-2.5 md:gap-3 shrink-0 shadow-lg shadow-purple-950/30">

        {/* Back button — always visible, returns to contacts list */}
        <button
          onClick={() => navigate("/allcontacts")}
          className="-ml-1 p-1.5 rounded-full hover:bg-white/10 active:bg-white/15 text-gray-200 transition-colors shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {peerUser?.avatar
          ?
          <img
            src={peerUser?.avatar}
            alt={memberName || "User avatar"}
            className="w-9 h-9 md:w-11 md:h-11 rounded-full object-cover ring-2 ring-purple-400/40 shrink-0"
          />
          :
          <div className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-linear-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center font-bold text-white text-sm ring-2 ring-purple-400/40 shrink-0">
            {memberName?.charAt(0)?.toUpperCase() || "?"}
          </div>
        }

        <div className="min-w-0 flex-1">
          <h2 className="text-sm md:text-[15px] font-semibold text-white tracking-wide truncate leading-tight">
            {memberName}
          </h2>
          <p className="text-[11px] md:text-xs text-emerald-400 truncate flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block shrink-0" />
            Online
          </p>
        </div>

        <button className="p-2 rounded-full hover:bg-white/10 active:bg-white/15 text-gray-200 transition-colors shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v.01M12 12v.01M12 18v.01" />
          </svg>
        </button>
      </div>

      {/* ================= CHAT AREA ================= */}
      <div className="relative z-10 flex-1 w-full overflow-y-auto px-3 md:px-8 py-3 md:py-4 space-y-1.5">
        {allChat.length === 0 && (
          <div className="h-full w-full flex items-center justify-center px-6 text-center">
            <p className="text-purple-200/50 text-sm">No messages yet — say hello 👋</p>
          </div>
        )}

        {allChat.map((chat, index) => {

          const isMe = String(chat.senderId) === String(currentUser._id)
          const currentDate = new Date(chat.createdAt).toDateString()
          const prevDate =
            index > 0
              ? new Date(allChat[index - 1].createdAt).toDateString()
              : null
          const showDateSeparator = currentDate !== prevDate

          return (
            <React.Fragment key={chat._id}>

              {showDateSeparator && (
                <div className="w-full flex justify-center my-3 md:my-4 sticky top-1 z-1">
                  <span className="px-3 py-1 rounded-full bg-[#2c2049]/90 backdrop-blur border border-purple-400/20 text-[10px] md:text-[11px] font-medium text-purple-200 shadow-sm uppercase tracking-wide">
                    {formatDateLabel(chat.createdAt)}
                  </span>
                </div>
              )}

              <div className={`w-full flex items-center gap-1.5 ${isMe ? "justify-end" : "justify-start"}`}>

                {isMe && editingId !== chat._id && (
                  <div className="flex items-center gap-1 shrink-0 order-1">
                    <button
                      onClick={() => handelUpdateClick(chat)}
                      aria-label="Edit message"
                      className="p-1.5 rounded-full text-purple-300/70 hover:text-purple-200 hover:bg-white/10 active:bg-white/15 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>

                    <button
                      onClick={() => handelDelete(chat._id)}
                      aria-label="Delete message"
                      className="p-1.5 rounded-full text-purple-300/70 hover:text-red-400 hover:bg-white/10 active:bg-white/15 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9.5 4h5a1 1 0 011 1v2H8.5V5a1 1 0 011-1z" />
                      </svg>
                    </button>
                  </div>
                )}

                <div
                  className={`
                    group relative max-w-[88%] sm:max-w-[75%] md:max-w-[55%] px-3.5 py-2.5 shadow-md order-2
                    ${isMe
                      ? "bg-linear-to-br from-purple-500 to-fuchsia-500 text-white rounded-2xl rounded-br-md"
                      : "bg-[#2c2049] border border-purple-400/20 text-gray-100 rounded-2xl rounded-bl-md"
                    }
                  `}
                >
                  {editingId === chat._id ? (
                    <div className="space-y-2 min-w-45">
                      <input
                        type="text"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/25 border border-purple-300/30 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-300 text-base md:text-sm"
                      />

                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={handelUpdateSubmit}
                          className="text-xs px-3 py-1.5 rounded-full bg-white text-purple-700 font-semibold hover:bg-purple-50 active:bg-purple-100 transition-colors"
                        >
                          Save
                        </button>

                        <button
                          onClick={handelCancel}
                          className="text-xs px-3 py-1.5 rounded-full bg-black/25 hover:bg-black/35 active:bg-black/45 text-white font-medium transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-[15px] leading-relaxed wrap-break-words">
                        {chat.message}
                      </p>

                      <div className={`flex justify-end items-center mt-1 text-[10.5px] ${isMe ? "text-purple-100/80" : "text-purple-300/60"}`}>
                        <span>{formatTime(chat.createdAt)}</span>
                      </div>
                    </>
                  )}
                </div>

              </div>

            </React.Fragment>
          )
        })}
      </div>

      {/* ================= INPUT BAR ================= */}
      <div className="relative z-10 w-full bg-[#241a3d]/95 backdrop-blur px-2 md:px-4 py-2.5 md:py-3 border-t border-purple-400/20 shrink-0">
        <SendMsg
          roomId={roomId}
          chatId={chatId}
        />
      </div>

    </div>
  )
}

export default Chat
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate } from "react-router-dom"
import axios from 'axios'
import SendMsg from '../components/SendMsg'
import { socket } from '../socket'
import { getRoomId } from '../redux/auth/authSlice.js'
import { useDispatch } from 'react-redux'

// Safely parse a JSON value from sessionStorage without throwing on bad/missing data
const readSessionJSON = (key) => {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch (error) {
    console.error(`Failed to parse sessionStorage["${key}"]:`, error)
    return null
  }
}

function Chat() {
  const navigate = useNavigate()
  const Base_URL = import.meta.env.VITE_BACKEND_URL
  const dispatch = useDispatch()

  // Read chatId once — if it's ever missing we bail out below instead of
  // silently rendering a broken chat screen.
  const [chatId] = useState(() => sessionStorage.getItem("chatId"))
  const roomId = chatId

  // currentUser / peerUser / memberName only need to be read once on mount;
  // reading + JSON.parsing sessionStorage on every render was wasted work
  // and would throw if the stored value was ever malformed.
  const [currentUser] = useState(() => readSessionJSON("currentUser"))
  const [peerUser] = useState(() => readSessionJSON("peerUser"))
  const [memberName] = useState(() => sessionStorage.getItem("savedAs"))

  const [allChat, setAllChat] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState("")
  const [isLoading, setIsLoading] = useState(true)

  // Presence + typing state for the person we're chatting with.
  const [peerStatus, setPeerStatus] = useState({
    isOnline: peerUser?.status === "online",
    lastSeen: peerUser?.lastSeen ?? null,
  })
  const [isPeerTyping, setIsPeerTyping] = useState(false)

  const chatEndRef = useRef(null)
  const isTabVisibleRef = useRef(document.visibilityState === "visible")

  const formatTime = (date) => {
    if (!date) return ""
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })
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

  // "Last seen 2 minutes ago" / "Last seen 3:45 PM" style label.
  const formatLastSeen = (date) => {
    if (!date) return "Offline"
    const diffMs = Date.now() - new Date(date).getTime()
    const diffMins = Math.floor(diffMs / 60000)

    if (diffMins < 1) return "Last seen just now"
    if (diffMins < 60) return `Last seen ${diffMins}m ago`
    return `Last seen ${formatTime(date)}`
  }

  const handelAllChat = useCallback(() => {
    if (!chatId) return
    setIsLoading(true)
    axios
      .post(`${Base_URL}/msg/getMsg/${chatId}`, {}, { withCredentials: true })
      .then((res) => {
        setAllChat(res.data.data || [])
      })
      .catch((error) => {
        console.error("Failed to fetch chat history:", error)
        alert("Sorry, failed to fetch your info")
      })
      .finally(() => setIsLoading(false))
  }, [Base_URL, chatId])

  // Guard: if the required identifiers are missing, don't try to stand up a
  // socket room with undefined values — send the user back instead.
  useEffect(() => {
    if (!chatId || !currentUser) {
      navigate("/allcontacts")
    }
  }, [chatId, currentUser, navigate])

  // Register redux room id once, instead of dispatching on every render.
  useEffect(() => {
    if (!roomId) return
    dispatch(getRoomId(roomId))
    sessionStorage.setItem("roomId", roomId)
  }, [dispatch, roomId])

  // Track tab visibility so we only auto mark-as-seen when the user is
  // actually looking at the chat, and correctly re-sync on refocus.
  useEffect(() => {
    const handleVisibilityChange = () => {
      const visible = document.visibilityState === "visible"
      isTabVisibleRef.current = visible
      if (visible && chatId && roomId) {
        socket.emit("mark-seen", { chatId, roomId })
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [chatId, roomId])

  // Presence: ask for the peer's live status the moment the chat opens
  // (covers the case where they came online after our sessionStorage copy
  // of peerUser was last saved), then stay in sync via broadcast events.
  useEffect(() => {
    if (!peerUser?._id) return

    const handleUserStatus = ({ userId, status, lastSeen }) => {
      if (String(userId) !== String(peerUser._id)) return
      setPeerStatus({
        isOnline: status === "online",
        lastSeen: lastSeen ?? null,
      })
    }

    socket.on("user-status", handleUserStatus)
    socket.emit("get-status", { userId: peerUser._id })

    return () => socket.off("user-status", handleUserStatus)
  }, [peerUser?._id])

  // Typing indicator: listen for the peer's typing/stop-typing events for
  // this specific room only.
  useEffect(() => {
    if (!roomId || !peerUser?._id) return

    const handleUserTyping = ({ userId, roomId: incomingRoomId }) => {
      if (incomingRoomId !== roomId || String(userId) !== String(peerUser._id)) return
      setIsPeerTyping(true)
    }

    const handleUserStopTyping = ({ userId, roomId: incomingRoomId }) => {
      if (incomingRoomId !== roomId || String(userId) !== String(peerUser._id)) return
      setIsPeerTyping(false)
    }

    socket.on("user-typing", handleUserTyping)
    socket.on("user-stop-typing", handleUserStopTyping)

    return () => {
      socket.off("user-typing", handleUserTyping)
      socket.off("user-stop-typing", handleUserStopTyping)
    }
  }, [roomId, peerUser?._id])

  useEffect(() => {
    if (!chatId || !roomId || !currentUser) return

    const handleNewMsg = (newMsg) => {
      try {
        setAllChat((prev) => {
          // Guard against duplicate delivery of the same message
          if (prev.some((msg) => msg._id === newMsg._id)) return prev
          return [...prev, newMsg]
        })

        const isFromMe = String(newMsg.senderId) === String(currentUser._id)

        // If the chat is open and visible right now, the incoming message
        // is effectively seen immediately — no separate "delivered" state.
        if (!isFromMe && isTabVisibleRef.current) {
          socket.emit("mark-seen", { chatId, roomId })
        }
      } catch (error) {
        console.error("Error handling new message:", error)
      }
    }

    const handleDeleteMsg = (deletedMsgId) => {
      setAllChat((prev) => prev.filter((msg) => msg._id !== deletedMsgId))
      // If the message being edited was just deleted, close the editor
      // instead of leaving it open against a message that no longer exists.
      setEditingId((prevId) => (prevId === deletedMsgId ? null : prevId))
    }

    const handleUpdateMsg = ({ editMessage, msgID }) => {
      setAllChat((prev) =>
        prev.map((msg) => (msg._id === msgID ? editMessage : msg))
      )
      setEditingId(null)
      setEditText("")
    }

    const handleMessageStatus = ({ messageId, status }) => {
      setAllChat((prev) =>
        prev.map((msg) =>
          String(msg._id) === String(messageId) ? { ...msg, status } : msg
        )
      )
    }

    const handleBulkMessageStatus = ({ messageIds, status }) => {
      const idSet = new Set(messageIds.map(String))
      setAllChat((prev) =>
        prev.map((msg) => (idSet.has(String(msg._id)) ? { ...msg, status } : msg))
      )
    }

    // Register listeners first, then join the room, so no event can be
    // missed in the gap between joining and attaching handlers.
    socket.on("new-message", handleNewMsg)
    socket.on("deleted-msgId", handleDeleteMsg)
    socket.on("updated-msg", handleUpdateMsg)
    socket.on("message-status", handleMessageStatus)
    socket.on("message-status-bulk", handleBulkMessageStatus)

    socket.emit("join-room", roomId)
    socket.emit("mark-seen", { chatId, roomId })

    handelAllChat()

    return () => {
      socket.emit("leave-room", roomId)

      socket.off("new-message", handleNewMsg)
      socket.off("deleted-msgId", handleDeleteMsg)
      socket.off("updated-msg", handleUpdateMsg)
      socket.off("message-status", handleMessageStatus)
      socket.off("message-status-bulk", handleBulkMessageStatus)
    }
  }, [chatId, roomId, currentUser, handelAllChat])

  // Keep the latest message in view as new ones arrive.
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [allChat.length])

  const handelDelete = useCallback(
    (msgId) => {
      if (!msgId || !roomId) return
      socket.emit("delete-message", { msgId, roomId })
    },
    [roomId]
  )

  const handelUpdateClick = useCallback((chat) => {
    setEditingId(chat._id)
    setEditText(chat.message)
  }, [])

  const handelCancel = useCallback(() => {
    setEditingId(null)
    setEditText("")
  }, [])

  const handelUpdateSubmit = useCallback(() => {
    const trimmed = editText.trim()
    if (!trimmed || !editingId || !roomId) return

    const originalMsg = allChat.find((msg) => msg._id === editingId)
    // Skip the round trip entirely if nothing actually changed.
    if (originalMsg && originalMsg.message === trimmed) {
      handelCancel()
      return
    }

    socket.emit("edit-msg", { editingId, editText: trimmed, roomId })
  }, [editText, editingId, roomId, allChat, handelCancel])

  const handleEditKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handelUpdateSubmit()
    } else if (e.key === "Escape") {
      handelCancel()
    }
  }

  // Precompute "show date separator" per message once per render instead of
  // re-deriving isMe/date comparisons inline in the middle of JSX.
  const chatWithMeta = useMemo(() => {
    return allChat.map((chat, index) => {
      const currentDate = new Date(chat.createdAt).toDateString()
      const prevDate =
        index > 0 ? new Date(allChat[index - 1].createdAt).toDateString() : null

      return {
        ...chat,
        isMe: String(chat.senderId) === String(currentUser?._id),
        showDateSeparator: currentDate !== prevDate,
      }
    })
  }, [allChat, currentUser])

  if (!chatId || !currentUser) return null

  return (
    <div className="fixed inset-0 flex flex-col bg-[#170f28] overflow-hidden">

      {/* ===== AMBIENT VIOLET GLOW ===== */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-150 h-150 bg-purple-600/30 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-100 h-100 bg-violet-500/20 rounded-full blur-[100px]" />
      </div>

      {/* ================= HEADER ================= */}
      <div className="relative z-10 w-full bg-[#241a3d]/95 backdrop-blur border-b border-purple-400/20 px-3 md:px-5 py-3 flex items-center gap-2.5 md:gap-3 shrink-0 shadow-lg shadow-purple-950/30">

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
          <p className={`text-[11px] md:text-xs truncate flex items-center gap-1.5 ${isPeerTyping || peerStatus.isOnline ? "text-emerald-400" : "text-purple-300/50"}`}>
            <span className={`w-1.5 h-1.5 rounded-full inline-block shrink-0 ${isPeerTyping || peerStatus.isOnline ? "bg-emerald-400" : "bg-purple-300/40"}`} />
            {isPeerTyping ? "typing..." : peerStatus.isOnline ? "Online" : formatLastSeen(peerStatus.lastSeen)}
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
        {!isLoading && chatWithMeta.length === 0 && (
          <div className="h-full w-full flex items-center justify-center px-6 text-center">
            <p className="text-purple-200/50 text-sm">No messages yet — say hello 👋</p>
          </div>
        )}

        {chatWithMeta.map((chat) => {
          const { isMe, showDateSeparator } = chat
          const isEditingThis = editingId === chat._id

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

                {isMe && !isEditingThis && (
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
                  {isEditingThis ? (
                    <div className="space-y-2 min-w-45">
                      <input
                        type="text"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        className="w-full px-3 py-2 rounded-lg bg-black/25 border border-purple-300/30 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-300 text-base md:text-sm"
                      />

                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={handelUpdateSubmit}
                          disabled={!editText.trim()}
                          className="text-xs px-3 py-1.5 rounded-full bg-white text-purple-700 font-semibold hover:bg-purple-50 active:bg-purple-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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

                      <div className={`flex justify-end items-center gap-1.5 mt-1 text-[10.5px] ${isMe ? "text-purple-100/80" : "text-purple-300/60"}`}>
                        <span>{formatTime(chat.createdAt)}</span>

                        {isMe && chat.status && (
                          <span className="flex items-center gap-0.5">
                            {chat.status === "seen" ? (
                              <>
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M1 13l4 4L15 7" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 13l4 4L22 7" />
                                </svg>
                                <span className="text-emerald-300 font-medium">Seen</span>
                              </>
                            ) : (
                              <>
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-purple-200/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                                <span className="text-purple-200/60 font-medium">Sent</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>

              </div>

            </React.Fragment>
          )
        })}

        <div ref={chatEndRef} />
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
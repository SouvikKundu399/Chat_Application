import React, { useState, useEffect, useRef } from 'react'
import { socket } from '../socket'

const TYPING_IDLE_MS = 2000

function SendMsg({ roomId: roomIdProp, chatId: chatIdProp }) {
  const [message, setMessage] = useState("")
  const typingTimeoutRef = useRef(null)

  // Fall back to sessionStorage without mutating the incoming props directly
  // (reassigning a function parameter works but is easy to accidentally
  // shadow/break later — deriving a separate value is clearer).
  const roomId = roomIdProp || sessionStorage.getItem("roomId")
  const chatId = chatIdProp || sessionStorage.getItem("chatId")

  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }
  }, []);

  // If this component unmounts mid-type (user navigates away, chat closes),
  // make sure the peer's "typing..." indicator doesn't get stuck on forever.
  useEffect(() => {
    return () => {
      clearTimeout(typingTimeoutRef.current)
      if (roomId) socket.emit("stop-typing", { roomId })
    }
  }, [roomId])

  const stopTyping = () => {
    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = null
    if (roomId) socket.emit("stop-typing", { roomId })
  }

  const handleChange = (e) => {
    setMessage(e.target.value)

    if (!roomId) return

    socket.emit("typing", { roomId })

    // Debounce: only fire stop-typing after the user's actually paused,
    // not on every keystroke.
    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(stopTyping, TYPING_IDLE_MS)
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    if (!chatId) {
      alert("Member not found")
      return
    }

    if (!message.trim()) {
      return
    }

    try {
      socket.emit("send-message", {
        chatId,
        message,
        roomId
      })
      stopTyping()
      setMessage("")
    } catch (error) {
      console.error('Error sending message:', error)
      alert("Failed to send message")
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 w-full"
    >
      {/* Input */}
      <input
        type="text"
        placeholder="Type a message"
        value={message}
        onChange={handleChange}
        className="
          flex-1 px-4 py-2.5 md:py-2.5
          rounded-full bg-white/5 border border-white/15
          text-white placeholder-gray-500
          text-base md:text-sm
          focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent
        "
      />

      {/* Send Button */}
      <button
        type="submit"
        disabled={!message.trim()}
        className="
          shrink-0 w-11 h-11 md:w-auto md:h-auto md:px-5 md:py-2.5
          flex items-center justify-center
          rounded-full
          bg-linear-to-r from-purple-600 to-purple-500
          text-white font-semibold text-sm
          hover:from-purple-700 hover:to-purple-600
          active:from-purple-800 active:to-purple-700
          disabled:opacity-40 disabled:cursor-not-allowed
          transition
        "
      >
        {/* Icon on mobile, text on desktop */}
        <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 md:hidden" fill="currentColor" viewBox="0 0 24 24">
          <path d="M3.4 20.4l17.45-8.5a1 1 0 000-1.8L3.4 1.6a1 1 0 00-1.4 1.1L4.5 11H14a1 1 0 010 2H4.5L2 19.3a1 1 0 001.4 1.1z" />
        </svg>
        <span className="hidden md:inline">Send</span>
      </button>
    </form>
  )
}

export default SendMsg
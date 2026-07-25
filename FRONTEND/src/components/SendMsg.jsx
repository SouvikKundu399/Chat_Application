import React, { useState,useEffect } from 'react'
import { socket } from '../socket'

function SendMsg({ roomId, chatId }) {
  const [message, setMessage] = useState("")

  useEffect(() => {

    if (!socket.connected) {
      socket.connect();
      
    }
  }, []);
  if(!roomId) roomId = sessionStorage.getItem("roomId");
  if(!chatId) chatId = sessionStorage.getItem("chatId")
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
        onChange={(e) => setMessage(e.target.value)}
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
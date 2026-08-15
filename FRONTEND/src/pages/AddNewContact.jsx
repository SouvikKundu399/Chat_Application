import React, { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

function AddNewContact() {
  const [phoneNum, setPhoneNum] = useState("")
  const [peerName, setpeerName] = useState("")
  const navigate = useNavigate()
  const Base_URL = import.meta.env.VITE_BACKEND_URL

  const handleSubmit = (e) => {
    e.preventDefault()

    axios.post(
      `${Base_URL}/chat/addChat`,
      { 
        mobileNumber: phoneNum,
        peerName: peerName
      },
      
      { withCredentials: true }
    )
      .then(() => {
        alert("Contact Added Successfully")
        
        navigate("/allcontacts")
      })
      .catch(() => {
        alert("Error in adding contact")
      })
  }
  const handleSearch = (e) => {
    e.preventDefault()

    axios.post(
      `${Base_URL}/chat/peerName`,
      { mobileNumber: phoneNum },
      { withCredentials: true }
    )
      .then((response) => {
        console.log("Peer Name: ", response.data.data)
        setpeerName(response.data.data.peerName)
      })
      .catch(() => {
        alert("No user found with this number")
      })
  }

  return (
    <div className="w-full min-h-dvh bg-[#0a0a12] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10 relative overflow-hidden">

      {/* Ambient gradient glow — fluid size, never overflows small screens */}
      <div
        className="absolute -top-16 left-1/2 -translate-x-1/2 rounded-full blur-3xl opacity-30 pointer-events-none bg-linear-to-br from-purple-600 via-violet-600 to-indigo-700"
        style={{ width: 'clamp(260px, 60vw, 600px)', height: 'clamp(260px, 60vw, 600px)' }}
      ></div>

      <div className="w-full max-w-md relative z-10">

        {/* Brand mark */}
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-linear-to-br from-purple-500 to-violet-700 flex items-center justify-center shadow-lg shadow-purple-900/50 mb-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-6 h-6 sm:w-8 sm:h-8"
            >
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-linear-to-r from-purple-400 to-violet-400 bg-clip-text text-transparent">
            Msg Me
          </h1>
        </div>

        {/* Card */}
        <div className="w-full bg-[#15151f]/90 backdrop-blur-xl border border-white/10 rounded-2xl sm:rounded-3xl shadow-xl p-6 sm:p-8 lg:p-10">

          {/* Header */}
          <h2 className="text-lg sm:text-2xl font-bold text-white mb-1 text-center">
            Add New Contact
          </h2>
          <p className="text-gray-400 text-sm sm:text-base text-center mb-6 sm:mb-8">
            Enter a phone number to start chatting
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Phone Number
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="tel"
                  placeholder="Enter phone number"
                  value={phoneNum}
                  onChange={(e) => setPhoneNum(e.target.value)}
                  className="
        flex-1 min-w-0 px-4 py-2.5 sm:py-3
        text-sm sm:text-base
        bg-white/5 border border-white/15 rounded-full
        text-white placeholder-gray-500
        focus:outline-none focus:ring-2 focus:ring-purple-500/60 focus:border-purple-500
        transition-all duration-200
      "
                />

                <button
                  type="button"
                  onClick={handleSearch}
                  className="
        shrink-0 flex items-center justify-center
        w-11 h-11 sm:w-12 sm:h-12
        bg-white/5 border border-white/15 rounded-full
        text-gray-300 hover:text-white hover:bg-white/10
        focus:outline-none focus:ring-2 focus:ring-purple-500/60 focus:border-purple-500
        transition-all duration-200
      "
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-5 h-5"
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
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Peer Name
              </label>
              <input
                type="text"
                inputMode="tel"
                value={peerName}
                onChange={(e) => setpeerName(e.target.value)}
                className="
                  w-full min-w-0 px-4 py-2.5 sm:py-3
                  text-sm sm:text-base
                  bg-white/5 border border-white/15 rounded-full
                  text-white placeholder-gray-500
                  focus:outline-none focus:ring-2 focus:ring-purple-500/60 focus:border-purple-500
                  transition-all duration-200
                "
              />
            </div>

            <button
              type="submit"
              className="
                w-full py-2.5 sm:py-3 lg:py-3.5 rounded-full
                bg-linear-to-r from-purple-600 to-violet-600 text-white
                font-semibold text-sm sm:text-base
                hover:opacity-90 hover:shadow-lg hover:shadow-purple-900/50
                active:scale-[0.97]
                transition-all duration-200 ease-out
                shadow-md shadow-purple-900/40
                cursor-pointer
              "
            >
              Add Contact
            </button>
          </form>

          {/* Back Button */}
          <button
            onClick={() => navigate("/allcontacts")}
            className="
              w-full mt-4 py-2.5 sm:py-3 rounded-full
              border border-white/15 bg-white/5
              text-gray-200 font-medium text-sm sm:text-base
              hover:bg-white/10 active:scale-[0.97]
              transition-all duration-200 ease-out
              cursor-pointer
            "
          >
            View All Contacts
          </button>

        </div>

        {/* Bottom footer */}
        <p className="mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center px-2 wrap-break-words">
          © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
        </p>
      </div>

    </div>
  )
}

export default AddNewContact
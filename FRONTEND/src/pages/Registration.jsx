import React, { useState, useRef } from 'react'
import { nanoid } from 'nanoid'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { login } from '../redux/auth/authSlice'
import { useDispatch } from "react-redux"
import { socket } from '../socket'

function Registration() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const Base_URL = import.meta.env.VITE_BACKEND_URL
  const fileInputRef = useRef(null)

  const [formData, setFormData] = useState({
    fullName: '',
    userName: '',
    email: '',
    phone: '',
    description: '',
    avatar: null
  })

  const [avatarPreview, setAvatarPreview] = useState(null)

  const fullNameId = nanoid()
  const userNameId = nanoid()
  const emailId = nanoid()
  const phoneId = nanoid()
  const descriptionId = nanoid()
  const avatarId = nanoid()

  const handleAvatarChange = (e) => {
    const file = e.target.files[0]
    setFormData({ ...formData, avatar: file })
    if (file) {
      setAvatarPreview(URL.createObjectURL(file))
    } else {
      setAvatarPreview(null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const data = new FormData()

    data.append("fullName", formData.fullName)
    data.append("userName", formData.userName)
    data.append("mail", formData.email)
    data.append("phoneNum", formData.phone)
    data.append("description", formData.description)
    data.append("avatar", formData.avatar)

    try {
      const res = await axios.post(
        `${Base_URL}/user/registration`,
        data,
        { withCredentials: true }
      )

      alert("User Registered Successfully!")
      dispatch(login(res.data.data.user))
      sessionStorage.setItem("currentUser", JSON.stringify(res.data.data.user))
      socket.connect()
      navigate('/allcontacts')

    } catch (error) {
      console.error("Error :", error.response?.data || error)
      alert(error.response?.data?.message || "Failed to register")
    }
  }

  return (
    <div className="w-full min-h-dvh bg-[#0a0a12] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10 relative overflow-hidden">

      {/* Ambient gradient glow — fluid size, never overflows small screens */}
      <div
        className="absolute -top-16 left-1/2 -translate-x-1/2 rounded-full blur-3xl opacity-30 pointer-events-none bg-linear-to-br from-purple-600 via-violet-600 to-indigo-700"
        style={{ width: 'clamp(260px, 60vw, 600px)', height: 'clamp(260px, 60vw, 600px)' }}
      ></div>

      <div className="w-full max-w-lg relative z-10">

        {/* Brand mark */}
        

        {/* Card */}
        <div className="w-full bg-[#15151f]/90 backdrop-blur-xl border border-white/10 rounded-2xl sm:rounded-3xl shadow-xl p-6 sm:p-8 lg:p-10">

          {/* Header */}
          <h2 className="text-lg sm:text-2xl font-bold text-white mb-1 text-center">
            Create Account
          </h2>
          <p className="text-gray-400 text-sm sm:text-base text-center mb-6 sm:mb-8">
            Register to start chatting
          </p>

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">

            {/* Avatar uploader */}
            <div className="flex flex-col items-center mb-2">
              <label htmlFor={avatarId} className="block text-sm font-medium text-gray-300 mb-3">
                Profile Photo
              </label>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="
                    w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden
                    bg-white/5 border-2 border-dashed border-white/20
                    flex items-center justify-center
                    hover:border-purple-500/60 hover:bg-white/10
                    transition-all duration-200
                    cursor-pointer
                  "
                >
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Avatar preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-8 h-8 sm:w-9 sm:h-9 text-gray-500"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                </button>

                {/* Camera icon badge */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="
                    absolute bottom-0 right-0
                    w-8 h-8 sm:w-9 sm:h-9 rounded-full
                    bg-linear-to-br from-purple-600 to-violet-600
                    border-2 border-[#15151f]
                    flex items-center justify-center
                    shadow-md shadow-purple-900/50
                    hover:opacity-90 active:scale-95
                    transition-all duration-200
                    cursor-pointer
                  "
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 sm:w-4.5 sm:h-4.5"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </button>

                <input
                  ref={fileInputRef}
                  id={avatarId}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              {formData.avatar && (
                <p className="text-xs text-gray-500 mt-2 max-w-50 truncate">
                  {formData.avatar.name}
                </p>
              )}
            </div>

            {/* Full Name */}
            <div>
              <label htmlFor={fullNameId} className="block text-sm font-medium text-gray-300 mb-1.5">
                Full Name
              </label>
              <input
                id={fullNameId}
                type="text"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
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


            {/* Email */}
            <div>
              <label htmlFor={emailId} className="block text-sm font-medium text-gray-300 mb-1.5">
                Email
              </label>
              <input
                id={emailId}
                type="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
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

            {/* Phone */}
            <div>
              <label htmlFor={phoneId} className="block text-sm font-medium text-gray-300 mb-1.5">
                Phone Number
              </label>
              <input
                id={phoneId}
                type="text"
                inputMode="tel"
                placeholder="Enter phone number"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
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

            

            {/* Submit */}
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
              Register
            </button>

          </form>

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm mb-1.5">Already have an account?</p>
            <button
              onClick={() => navigate("/login")}
              className="text-purple-400 font-medium text-sm sm:text-base hover:text-purple-300 hover:underline transition-colors duration-200 cursor-pointer"
            >
              Login
            </button>
          </div>

        </div>

        {/* Bottom footer */}
        <p className="mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center px-2 wrap-break-words">
          © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
        </p>
      </div>

    </div>
  )
}

export default Registration
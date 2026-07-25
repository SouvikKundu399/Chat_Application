import React, { useState } from 'react'
import axios from 'axios'
import { getPhoneNum, getYourName, getEmail } from './generate'
import { useDispatch } from 'react-redux'
import { login } from '../redux/auth/authSlice'
import { socket } from '../socket'
import { useNavigate } from 'react-router-dom'

function ByPassPage() {
    const [yourName, setYourName] = useState(getYourName())
    const [phoneNum, setPhoneNum] = useState(getPhoneNum())
    const [email, setEmail] = useState(getEmail())
    const dispatch = useDispatch()
    const navigate = useNavigate()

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
                        Quick Entry
                    </h2>
                    <p className="text-gray-400 text-sm sm:text-base text-center mb-6 sm:mb-8">
                        Bypass OTP for testing
                    </p>

                    {/* Form */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            const user = { fullName: yourName, phoneNum: phoneNum, mail: email }
                            axios.post(
                                `${import.meta.env.VITE_BACKEND_URL}/user/bypassLogin`,
                                user,
                                { withCredentials: true }
                            )
                            .then((res) => {
                                dispatch(login(user))
                                sessionStorage.setItem("currentUser", JSON.stringify(res.data.data.user))
                                socket.connect()
                                alert("User Logged In Successfully!")
                                navigate(`/allcontacts`)
                            })
                            .catch((error) => {
                                console.error("Error: ", error.response?.data || error)
                                alert(error.response?.data?.message || "Failed to login")
                            })
                        }}
                        className="space-y-4 sm:space-y-5"
                    >

                        <div>
                            <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-1.5">
                                Name
                            </label>
                            <input
                                id="name"
                                type="text"
                                value={yourName}
                                onChange={(e) => setYourName(e.target.value)}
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

                        <div>
                            <label htmlFor="phoneNum" className="block text-sm font-medium text-gray-300 mb-1.5">
                                Phone Number
                            </label>
                            <input
                                id="phoneNum"
                                type="text"
                                value={phoneNum}
                                onChange={(e) => setPhoneNum(e.target.value)}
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
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1.5">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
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
                            Entry
                        </button>

                    </form>

                </div>

                {/* Bottom footer */}
                <p className="mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center px-2 wrap-break-words">
                    © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
                </p>
            </div>
        </div>
    );
}

export default ByPassPage
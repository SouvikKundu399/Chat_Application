import React, { useState } from 'react'
import { nanoid } from 'nanoid'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

function OtpSend() {
    const navigate = useNavigate()
    const Base_URL = import.meta.env.VITE_BACKEND_URL

    const [phone, setPhone] = useState('')
    const phoneId = nanoid()

    const handelOnSubmit = async (e) => {
        e.preventDefault()
        try {
            const res = await axios.post(
                `${Base_URL}/user/otpSend`,
                { phoneNum: phone },
                { withCredentials: true }
            )
            alert(`${res.data.message}`)
            navigate(`/verify-otp/${phone}`, { state: { phoneNum: phone } })
        } catch (error) {
            console.error("Error:", error.response?.data || error)
            alert(error.response?.data?.message || "Failed to login")
        }
    }

    return (
        <div className="min-h-screen bg-[#0a0a12] flex items-center justify-center px-4 sm:px-6 lg:px-8 relative overflow-hidden">

            {/* Ambient gradient glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-150 h-150 bg-linear-to-br from-purple-600 via-violet-600 to-indigo-700 rounded-full blur-3xl opacity-30 pointer-events-none"></div>

            <div className="w-full max-w-sm sm:max-w-md lg:max-w-lg relative z-10">

                {/* Brand mark */}
                <div className="flex flex-col items-center mb-6 sm:mb-8">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-linear-to-br from-purple-500 to-violet-700 flex items-center justify-center shadow-lg shadow-purple-900/50 mb-3">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="white"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-7 h-7 sm:w-8 sm:h-8"
                        >
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                        </svg>
                    </div>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-linear-to-r from-purple-400 to-violet-400 bg-clip-text text-transparent">
                        Msg Me
                    </h1>
                </div>

                {/* Card */}
                <div className="w-full bg-[#15151f]/90 backdrop-blur-xl border border-white/10 rounded-2xl shadow-xl p-6 sm:p-8 lg:p-10">

                    {/* Header */}
                    <h2 className="text-xl sm:text-2xl font-bold text-white mb-1 text-center">
                        Welcome Back
                    </h2>
                    <p className="text-gray-400 text-sm sm:text-base text-center mb-6 sm:mb-8">
                        Login to continue
                    </p>

                    {/* Form */}
                    <form onSubmit={handelOnSubmit} className="space-y-5">

                        <div>
                            <label htmlFor={phoneId} className="block text-sm font-medium text-gray-300 mb-1.5">
                                Phone Number
                            </label>
                            <input
                                id={phoneId}
                                type="text"
                                placeholder=""
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                className="
                  w-full px-4 py-2.5 sm:py-3
                  bg-white/5 border border-white/15 rounded-full
                  text-white placeholder-gray-500
                  focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500
                  transition
                "
                            />
                        </div>

                        <button
                            type="submit"
                            className="
                w-full py-2.5 sm:py-3 lg:py-3.5 rounded-full
                bg-linear-to-r from-purple-600 to-violet-600 text-white
                font-semibold text-sm sm:text-base
                hover:opacity-90 active:scale-[0.98] transition-all duration-200
                shadow-md shadow-purple-900/40
              "
                        >
                            Login
                        </button>

                    </form>

                    {/* Footer — create account */}
                    <div className="mt-6 text-center">
                        <p className="text-gray-500 text-sm mb-1.5">New here?</p>
                        <button
                            onClick={() => navigate("/registration")}
                            className="text-purple-400 font-medium hover:text-purple-300 hover:underline transition"
                        >
                            Create an account
                        </button>
                    </div>

                </div>

                {/* Bottom footer */}
                <p className="mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center">
                    © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
                </p>

                <button 
                    className="
                    w-full py-2.5 sm:py-3 lg:py-3.5 rounded-full p
                    bg-linear-to-r from-purple-600 to-violet-600 text-white
                    font-semibold text-sm sm:text-base
                    hover:opacity-90 active:scale-[0.98] transition-all duration-200
                    shadow-md shadow-purple-900/40
                    my-4"
                    onClick={() => navigate("/byPass")}
                >
                    By Pass OTP
                </button>
            </div>
            <div>
            </div>
        </div>
    );
}

export default OtpSend
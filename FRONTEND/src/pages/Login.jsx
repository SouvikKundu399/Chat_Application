import React, { useState } from 'react'
import { nanoid } from 'nanoid'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { login } from '../redux/auth/authSlice'
import { useDispatch } from "react-redux"
import { socket } from '../socket'
import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { InputOtp } from 'primereact/inputotp';

function Login() {
    const navigate = useNavigate()
    const dispatch = useDispatch()
    const Base_URL = import.meta.env.VITE_BACKEND_URL
    const [otp, setOtp] = useState('')
    const { phoneNum } = useParams(); // route param

    const phoneId = nanoid()
    const handelOnSubmit = async (e) => {
        e.preventDefault()
        try {
            const res = await axios.post(
                `${Base_URL}/user/verifyOtp_login`,
                {
                    phoneNum: phoneNum,
                    otp: otp,
                },
                { withCredentials: true }
            )

            dispatch(login(res.data.data.user))
            sessionStorage.setItem("currentUser", JSON.stringify(res.data.data.user))
            console.log("User Logged In Successfully: ", res.data.data)
            socket.connect()
            alert("User Logged In Successfully!")
            navigate(`/allcontacts`)

        } catch (error) {
            console.error("Error: ", error.response?.data || error)
            alert(error.response?.data?.message || "Failed to login")
        }
    }

    return (
        <div className="w-full min-h-dvh bg-[#0a0a12] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10 relative overflow-hidden">

            {/* Scoped overrides for PrimeReact's InputOtp so it matches the dark theme */}
            <style>{`
                .otp-dark-theme .p-inputotp {
                    gap: 0.5rem;
                }
                .otp-dark-theme .p-inputotp-input {
                    width: 2.75rem;
                    height: 3rem;
                    text-align: center;
                    font-size: 1.125rem;
                    font-weight: 600;
                    color: #ffffff;
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.15);
                    border-radius: 0.75rem;
                    transition: all 0.2s ease;
                }
                .otp-dark-theme .p-inputotp-input:focus {
                    outline: none;
                    border-color: #a855f7;
                    box-shadow: 0 0 0 2px rgba(168, 85, 247, 0.4);
                }
                @media (min-width: 640px) {
                    .otp-dark-theme .p-inputotp-input {
                        width: 3rem;
                        height: 3.25rem;
                        font-size: 1.25rem;
                    }
                }
            `}</style>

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
                        OTP Verification
                    </h2>
                    <p className="text-gray-400 text-sm sm:text-base text-center mb-6 sm:mb-8">
                        Enter the code we sent you
                    </p>

                    {/* Form */}
                    <form onSubmit={handelOnSubmit} className="space-y-5 sm:space-y-6">

                        <div>
                            <label htmlFor={phoneId} className="block text-sm font-medium text-gray-300 mb-3 text-center">
                                Enter OTP
                            </label>
                            <div className="flex justify-center otp-dark-theme">
                                <InputOtp
                                    length={6}
                                    value={otp}
                                    onChange={(e) => setOtp(e.value)}
                                />
                            </div>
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
                            Verify
                        </button>

                    </form>

                    {/* Footer */}
                    <div className="mt-6 text-center">
                        <p className="text-gray-500 text-sm mb-1.5">New here?</p>
                        <button
                            onClick={() => navigate("/registration")}
                            className="text-purple-400 font-medium text-sm sm:text-base hover:text-purple-300 hover:underline transition-colors duration-200 cursor-pointer"
                        >
                            Create an account
                        </button>
                    </div>

                </div>

                {/* Bottom footer */}
                <p className="mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center px-2 wrap-break-words">
                    © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
                </p>
            </div>
        </div>
    );
}

export default Login
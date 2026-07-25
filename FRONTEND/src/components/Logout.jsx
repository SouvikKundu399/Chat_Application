import React from 'react'
import axios from 'axios'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { logout } from '../redux/auth/authSlice'
import { socket } from '../socket'

function Logout() {
    const navigate = useNavigate()
    const dispatch = useDispatch()

    const handleLogout = async (e) => {
        e.preventDefault()
        try {
            await axios.post(
                `${import.meta.env.VITE_BACKEND_URL}/user/logout`,
                {},
                { withCredentials: true }
            )
            socket.disconnect();
            dispatch(logout())
            navigate("/")
        } catch {
            alert("Logout Unsuccessful")
        }
    }

    return (
        <div
            onClick={handleLogout}
            className="
                flex items-center justify-center gap-2 py-3
                rounded-full
                bg-white/5 border border-white/10
                cursor-pointer
                text-red-400
                hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-300
                transition
            "
        >
            <span className="text-base leading-none">⎋</span>
            <span className="text-sm font-semibold">Logout</span>
        </div>
    )
}

export default Logout
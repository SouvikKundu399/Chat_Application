import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

function Profile() {
  const navigate = useNavigate()
  const [profileData, setProfileData] = React.useState({})
  const [loading, setLoading] = React.useState(true)
  const Base_URL = import.meta.env.VITE_BACKEND_URL

  useEffect(() => {
    axios.get(`${Base_URL}/user/getUser`, { withCredentials: true })
      .then((response) => {
        console.log("Profile Data: ", response.data.data)
        setProfileData(response.data.data)
      })
      .catch(() => {
        alert("Error in fetching profile data")
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div
      onClick={() => navigate("/UpdateProfile")}
      className="
        flex flex-col items-center gap-3
        cursor-pointer
        transition-all duration-200
        group
      "
    >
      {/* Avatar */}
      <div
        className="
          w-24 h-24 rounded-full shrink-0
          bg-linear-to-br from-purple-700 to-purple-500
          text-white
          flex items-center justify-center
          text-3xl font-bold
          overflow-hidden
          ring-4 ring-white/5 group-hover:ring-purple-400/40
          shadow-lg shadow-purple-900/30
          transition-all duration-200
        "
      >
        {loading ? (
          <div className="w-full h-full animate-pulse bg-white/10" />
        ) : profileData.user?.avatar ? (
          <img
            src={profileData.user.avatar}
            alt={profileData.user?.fullName || "Avatar"}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{profileData.user?.fullName?.charAt(0)?.toUpperCase() || "?"}</span>
        )}
      </div>

      {/* Text */}
      <div className="flex flex-col items-center">
        {loading ? (
          <>
            <span className="h-4 w-28 bg-white/10 rounded animate-pulse mb-2" />
            <span className="h-3 w-16 bg-white/5 rounded animate-pulse" />
          </>
        ) : (
          <>
            <span className="text-base font-semibold text-gray-100">
              {profileData.user?.fullName || "Unnamed User"}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-green-400 mt-1">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              Online
            </span>
          </>
        )}
      </div>
    </div>
  )
}

export default Profile
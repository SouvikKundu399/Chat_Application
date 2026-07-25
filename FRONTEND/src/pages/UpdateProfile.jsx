import React, { useState, useEffect, useRef } from 'react'
import { nanoid } from 'nanoid'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { styles } from '../styles/UpdateProfile.styles.js'

function UpdateProfile() {
  const [detail, setDetail] = useState({})
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const navigate = useNavigate()
  const Base_URL = import.meta.env.VITE_BACKEND_URL
  const fileInputRef = useRef(null)
  const avatarId = nanoid()

  useEffect(() => {
    handleProfile()
  }, [])

  // Show the user's existing avatar once fetched, unless they've already picked a new local file
  useEffect(() => {
    if (detail.avatar && !avatarFile) {
      setAvatarPreview(detail.avatar)
    }
  }, [detail.avatar])

  const handleAvatarChange = (e) => {
    const file = e.target.files[0]
    setAvatarFile(file)
    if (file) {
      setAvatarPreview(URL.createObjectURL(file))
    } else {
      setAvatarPreview(detail.avatar || null)
    }
  }

  const handleProfile = () => {
    axios.get(`${Base_URL}/user/getUser`, {
      withCredentials: true
    })
      .then(res => {
        setDetail(res.data.data.user)
      })
      .catch(() => {
        alert("Sorry Failed to Fetch Your Info")
      })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      await axios.put(
        `${Base_URL}/user/update`,
        {
          fullName: detail.fullName,
          phoneNum: detail.phoneNum,
          mail: detail.mail
        },
        { withCredentials: true }
      )

      // Update avatar separately, only if a new file was picked
      if (avatarFile) {
        const formData = new FormData()
        formData.append("avatar", avatarFile)

        await axios.put(
          `${Base_URL}/user/update/avatar`,
          formData,
          { withCredentials: true }
        )
      }

      alert("Profile Updated Successfully")
      navigate("/allcontacts")
    } catch {
      alert("Sorry Failed to Update Your Info")
    }
  }

  return (
    <div className={styles.page}>

      {/* Ambient gradient glow — fluid size, never overflows small screens */}
      <div
        className={styles.glow}
        style={{ width: 'clamp(260px, 60vw, 600px)', height: 'clamp(260px, 60vw, 600px)' }}
      ></div>

      <div className={styles.wrapper}>

        {/* Card */}
        <div className={styles.card}>

          {/* Header */}
          <div className={styles.header}>
            <h1 className={styles.title}>
              Update Profile
            </h1>
            <button
              onClick={() => navigate("/allcontacts")}
              className={styles.allContactsBtn}
            >
              All Contacts
            </button>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>

            {/* Avatar uploader */}
            <div className={styles.avatarSection}>
              <label htmlFor={avatarId} className={styles.avatarLabel}>
                Profile Photo
              </label>

              <div className={styles.avatarWrapper}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={styles.avatarButton}
                >
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Avatar preview"
                      className={styles.avatarImg}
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
                      className={styles.avatarPlaceholderIcon}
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
                  className={styles.cameraBadge}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={styles.cameraIcon}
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
                  className={styles.fileInput}
                />
              </div>

              {avatarFile && (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => {
                    setAvatarFile(null)
                    setAvatarPreview(detail.avatar || null)
                  }}
                >
                  Remove
                </button>
              )}
            </div>

            {/* Full Name */}
            <div>
              <label className={styles.fieldLabel}>
                Full Name
              </label>
              <input
                type="text"
                value={detail.fullName || ""}
                onChange={(e) => setDetail({ ...detail, fullName: e.target.value })}
                className={styles.input}
              />
            </div>

            {/* Email */}
            <div>
              <label className={styles.fieldLabel}>
                Email
              </label>
              <input
                type="text"
                value={detail.mail || ""}
                onChange={(e) => setDetail({ ...detail, mail: e.target.value })}
                className={styles.input}
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className={styles.fieldLabel}>
                Phone Number
              </label>
              <input
                type="text"
                inputMode="tel"
                value={detail.phoneNum || ""}
                onChange={(e) => setDetail({ ...detail, phoneNum: e.target.value })}
                className={styles.input}
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              className={styles.submitBtn}
            >
              Save Changes
            </button>

          </form>

        </div>

        {/* Bottom footer */}
        <p className={styles.footer}>
          © {new Date().getFullYear()} Msg Me • Secure Messaging Platform
        </p>
      </div>

    </div>
  )
}

export default UpdateProfile
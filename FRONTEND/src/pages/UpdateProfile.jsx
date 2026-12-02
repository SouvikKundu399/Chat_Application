import React, { useState, useEffect, useRef, useId } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Camera, User, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { styles } from "../styles/UpdateProfile.styles.js";
import { Base_URL } from "../config.js";
import { getCurrentUser } from "../redux/auth/authSlice.js";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function UpdateProfile() {
    const [detail, setDetail] = useState({});
    const [avatarFile, setAvatarFile] = useState(null);
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    const navigate = useNavigate();
    const dispatch = useDispatch();
    const fileInputRef = useRef(null);
    const avatarId = useId();

    useEffect(() => {
        axios
            .get(`${Base_URL}/user/getUser`, { withCredentials: true })
            .then((res) => {
                const user = res.data?.data?.user || {};
                setDetail(user);
                if (user.avatar) setAvatarPreview(user.avatar);
            })
            .catch((err) => {
                if (err.response?.status === 401) {
                    navigate("/");
                    return;
                }
                setErrorMsg(
                    err.response?.data?.message || "Failed to load your profile."
                );
            })
            .finally(() => setLoading(false));
    }, [navigate]);

    useEffect(() => {
        return () => {
            if (avatarPreview && avatarPreview.startsWith("blob:")) {
                URL.revokeObjectURL(avatarPreview);
            }
        };
    }, [avatarPreview]);

    const handleAvatarChange = (e) => {
        setErrorMsg("");
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
            setErrorMsg("Avatar must be a JPG, PNG, or WEBP image.");
            return;
        }
        if (file.size > 3 * 1024 * 1024) {
            setErrorMsg("Avatar image size must be 3 MB or less.");
            return;
        }

        if (avatarPreview && avatarPreview.startsWith("blob:")) {
            URL.revokeObjectURL(avatarPreview);
        }
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (saving) return;

        setSaving(true);
        setErrorMsg("");
        setSuccessMsg("");

        try {
            let updatedUser = null;

            const infoRes = await axios.put(
                `${Base_URL}/user/update`,
                {
                    fullName: detail.fullName,
                    phoneNum: detail.phoneNum,
                    mail: detail.mail,
                },
                { withCredentials: true }
            );
            updatedUser = infoRes.data?.data?.user;

            if (avatarFile) {
                const formData = new FormData();
                formData.append("avatar", avatarFile);

                const avatarRes = await axios.put(
                    `${Base_URL}/user/update/avatar`,
                    formData,
                    { withCredentials: true }
                );
                updatedUser = avatarRes.data?.data?.user || updatedUser;
            }

            if (updatedUser) {
                dispatch(getCurrentUser(updatedUser));
                sessionStorage.setItem("currentUser", JSON.stringify(updatedUser));
                setDetail(updatedUser);
                setAvatarFile(null);
            }

            setSuccessMsg("Profile updated successfully.");
            setTimeout(() => navigate("/allcontacts"), 600);
        } catch (err) {
            setErrorMsg(
                err.response?.data?.message || "Failed to update your profile."
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className={styles.page}>
            <div className={styles.wrapper}>
                <div className={styles.card}>
                    <div className={styles.header}>
                        <h1 className={styles.title}>Profile Settings</h1>
                        <button
                            type="button"
                            onClick={() => navigate("/allcontacts")}
                            className={styles.allContactsBtn}
                        >
                            Back to Chats
                        </button>
                    </div>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{successMsg}</span>
                        </div>
                    )}

                    {loading ? (
                        <div className="py-12 flex flex-col items-center gap-2 text-slate-400">
                            <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
                            <span className="text-xs">Loading profile...</span>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className={styles.form}>
                            <div className={styles.avatarSection}>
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
                                            <User className={styles.avatarPlaceholderIcon} />
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        aria-label="Change avatar"
                                        className={styles.cameraBadge}
                                    >
                                        <Camera className={`${styles.cameraIcon} text-white`} />
                                    </button>

                                    <input
                                        ref={fileInputRef}
                                        id={avatarId}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleAvatarChange}
                                        className={styles.fileInput}
                                    />
                                </div>

                                <label htmlFor={avatarId} className={styles.avatarLabel}>
                                    Click to upload new photo (max 3 MB)
                                </label>

                                {avatarFile && (
                                    <button
                                        type="button"
                                        className={styles.removeBtn}
                                        onClick={() => {
                                            setAvatarFile(null);
                                            setAvatarPreview(detail.avatar || null);
                                        }}
                                    >
                                        Discard new photo
                                    </button>
                                )}
                            </div>

                            <div>
                                <label className={styles.fieldLabel}>Full Name</label>
                                <input
                                    type="text"
                                    value={detail.fullName || ""}
                                    onChange={(e) =>
                                        setDetail({ ...detail, fullName: e.target.value })
                                    }
                                    disabled={saving}
                                    className={styles.input}
                                />
                            </div>

                            <div>
                                <label className={styles.fieldLabel}>Email</label>
                                <input
                                    type="email"
                                    value={detail.mail || ""}
                                    onChange={(e) =>
                                        setDetail({ ...detail, mail: e.target.value })
                                    }
                                    disabled={saving}
                                    className={styles.input}
                                />
                            </div>

                            <div>
                                <label className={styles.fieldLabel}>Phone Number</label>
                                <input
                                    type="tel"
                                    inputMode="tel"
                                    value={detail.phoneNum || ""}
                                    onChange={(e) =>
                                        setDetail({ ...detail, phoneNum: e.target.value })
                                    }
                                    disabled={saving}
                                    className={styles.input}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={saving}
                                className={styles.submitBtn}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Saving Changes...</span>
                                    </>
                                ) : (
                                    <span>Save Changes</span>
                                )}
                            </button>
                        </form>
                    )}
                </div>

                <p className={styles.footer}>
                    © {new Date().getFullYear()} MsgMe • Private Real-Time Messaging
                </p>
            </div>
        </div>
    );
}

export default UpdateProfile;
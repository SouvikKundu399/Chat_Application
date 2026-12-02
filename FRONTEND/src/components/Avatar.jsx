import React from "react";

const SIZE_CLASSES = {
    xs: "w-7 h-7 text-xs",
    sm: "w-9 h-9 text-sm",
    md: "w-11 h-11 text-sm",
    lg: "w-14 h-14 text-lg",
    xl: "w-20 h-20 text-2xl",
};

const DOT_CLASSES = {
    xs: "w-2 h-2 border",
    sm: "w-2.5 h-2.5 border-[1.5px]",
    md: "w-3 h-3 border-2",
    lg: "w-3.5 h-3.5 border-2",
    xl: "w-4 h-4 border-2",
};

function Avatar({
    src,
    name = "User",
    size = "md",
    isOnline = false,
    showStatus = false,
    className = "",
}) {
    const initial = (name || "?").trim().charAt(0).toUpperCase();
    const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
    const dotCls = DOT_CLASSES[size] || DOT_CLASSES.md;

    return (
        <div className={`relative inline-flex shrink-0 ${className}`}>
            <div
                className={`${sizeCls} rounded-full overflow-hidden bg-[#6366F1]/15 border border-[#6366F1]/30 text-[#A5B4FC] font-semibold flex items-center justify-center select-none`}
            >
                {src ? (
                    <img
                        src={src}
                        alt={name}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <span>{initial}</span>
                )}
            </div>

            {showStatus && (
                <span
                    title={isOnline ? "Online" : "Offline"}
                    className={`absolute bottom-0 right-0 rounded-full border-[#191C24] ${dotCls} ${
                        isOnline ? "bg-emerald-400" : "bg-gray-500"
                    }`}
                />
            )}
        </div>
    );
}

export default Avatar;

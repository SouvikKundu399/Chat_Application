import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

function ConfirmModal({
    isOpen,
    title = "Confirm Action",
    message = "Are you sure you want to continue?",
    confirmText = "Confirm",
    cancelText = "Cancel",
    variant = "danger", // "danger" | "primary"
    isLoading = false,
    onConfirm,
    onCancel,
}) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !isLoading) onCancel?.();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, isLoading, onCancel]);

    if (!isOpen) return null;

    const confirmBtnCls =
        variant === "danger"
            ? "bg-red-500/90 hover:bg-red-500 text-white focus:ring-red-500/40"
            : "bg-[#6366F1] hover:bg-[#5558E6] text-white focus:ring-[#6366F1]/40";

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[3px] px-4"
            onClick={() => !isLoading && onCancel?.()}
        >
            <div
                className="w-full max-w-sm rounded-xl bg-[#20242E] border border-white/[0.08] shadow-2xl shadow-black/50 p-5"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                                variant === "danger"
                                    ? "bg-red-500/15 text-red-400"
                                    : "bg-[#6366F1]/15 text-[#818CF8]"
                            }`}
                        >
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-semibold text-[#F3F4F6]">
                            {title}
                        </h3>
                    </div>
                    <button
                        type="button"
                        disabled={isLoading}
                        onClick={onCancel}
                        aria-label="Close modal"
                        className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <p className="mt-3 text-sm text-[#9CA3AF] leading-relaxed">
                    {message}
                </p>

                <div className="mt-5 flex items-center justify-end gap-2.5">
                    <button
                        type="button"
                        disabled={isLoading}
                        onClick={onCancel}
                        className="px-4 py-2 rounded-lg text-sm font-medium text-[#F3F4F6] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.06] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        disabled={isLoading}
                        onClick={onConfirm}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 disabled:opacity-50 cursor-pointer ${confirmBtnCls}`}
                    >
                        {isLoading ? "Please wait..." : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmModal;

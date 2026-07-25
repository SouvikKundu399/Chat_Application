// Centralized Tailwind class strings for UpdateProfile.jsx
// Keeping these here makes the component logic file easier to read
// and lets you tweak visual styling without touching component logic.

export const styles = {
    page:
        "w-full min-h-dvh bg-[#0a0a12] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10 relative overflow-hidden",

    glow:
        "absolute -top-16 left-1/2 -translate-x-1/2 rounded-full blur-3xl opacity-30 pointer-events-none bg-linear-to-br from-purple-600 via-violet-600 to-indigo-700",

    wrapper: "w-full max-w-lg relative z-10",

    card:
        "w-full bg-[#15151f]/90 backdrop-blur-xl border border-white/10 rounded-2xl sm:rounded-3xl shadow-xl p-6 sm:p-8 lg:p-10",

    header: "flex items-center justify-between mb-6 sm:mb-8",
    title: "text-lg sm:text-2xl font-bold text-white",
    allContactsBtn:
        "text-purple-400 font-medium text-sm sm:text-base hover:text-purple-300 hover:underline transition-colors duration-200 cursor-pointer",

    form: "space-y-4 sm:space-y-5",

    avatarSection: "flex flex-col items-center mb-2",
    avatarLabel: "block text-sm font-medium text-gray-300 mb-3",
    avatarWrapper: "relative",

    avatarButton:
        "w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-white/5 border-2 border-dashed border-white/20 flex items-center justify-center hover:border-purple-500/60 hover:bg-white/10 transition-all duration-200 cursor-pointer",

    avatarImg: "w-full h-full object-cover",
    avatarPlaceholderIcon: "w-8 h-8 sm:w-9 sm:h-9 text-gray-500",

    cameraBadge:
        "absolute bottom-0 right-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-linear-to-br from-purple-600 to-violet-600 border-2 border-[#15151f] flex items-center justify-center shadow-md shadow-purple-900/50 hover:opacity-90 active:scale-95 transition-all duration-200 cursor-pointer",
    cameraIcon: "w-4 h-4 sm:w-4.5 sm:h-4.5",

    fileInput: "hidden",

    removeBtn:
        "mt-3 px-4 py-1.5 rounded-full border border-red-500/40 bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 hover:border-red-500/60 active:scale-95 transition-all duration-200 cursor-pointer",

    fieldLabel: "block text-sm font-medium text-gray-300 mb-1.5",
    input:
        "w-full min-w-0 px-4 py-2.5 sm:py-3 text-sm sm:text-base bg-white/5 border border-white/15 rounded-full text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/60 focus:border-purple-500 transition-all duration-200",

    submitBtn:
        "w-full py-2.5 sm:py-3 lg:py-3.5 mt-2 rounded-full bg-linear-to-r from-purple-600 to-violet-600 text-white font-semibold text-sm sm:text-base hover:opacity-90 hover:shadow-lg hover:shadow-purple-900/50 active:scale-[0.97] transition-all duration-200 ease-out shadow-md shadow-purple-900/40 cursor-pointer",

    footer: "mt-5 sm:mt-6 text-xs sm:text-sm text-gray-500 text-center px-2 wrap-break-words",
}
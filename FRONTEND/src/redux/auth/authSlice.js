import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    isLoggedIn: false,
    chatId: null,
    currentUser: null,
    peerUser: null,
    savedAs: null,
    roomId: null
};

const authSlice = createSlice({
    name: "auth",
    initialState,

    reducers: {
        login: (state, action) => {
            state.isLoggedIn = true;
            state.currentUser = action.payload;
        },

        logout: (state) => {
            state.isLoggedIn = false;
            state.chatId = null;
            state.currentUser = null;
            state.peerUser = null;
            state.savedAs = null;
        },

        getChatId: (state, action) => {
            state.chatId = action.payload;
        },

        getCurrentUser: (state, action) => {
            state.currentUser = action.payload;
        },

        getPeerUser: (state, action) => {
            state.peerUser = action.payload;
        },

        getSavedAs: (state, action) => {
            state.savedAs = action.payload;
        },

        getRoomId: (state, action) => {
            state.roomId = action.payload;
        },
    },
});

export const {
    isLoggedIn,
    chatId,
    currentUser,
    peerUser,
    savedAs,
    roomId,
    login,
    logout,
    getChatId,
    getCurrentUser,
    getPeerUser,
    getSavedAs,
    getRoomId,
} = authSlice.actions;

export default authSlice.reducer;
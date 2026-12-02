import router from "express";
import {
    addChat,
    getPeerName,
    getAllConnections,
    updateContactNickname,
} from "../controllers/chat.controller.js";
import authentication from "../middlewares/authentication.middleware.js";

const chatRouter = router.Router();

chatRouter.route("/addChat").post(authentication, addChat);

chatRouter.route("/peerName").post(authentication, getPeerName);

chatRouter.route("/getAllConnections").get(authentication, getAllConnections);

chatRouter.route("/nickname/:chatId").put(authentication, updateContactNickname);

export default chatRouter;
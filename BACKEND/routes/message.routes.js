import router from "express";
import {
    sendMsgHandler,
    getMsg,
    deleteMsgHandler,
    editMsgHandler,
    getChatByUser,
} from "../controllers/message.controller.js";
import authentication from "../middlewares/authentication.middleware.js";
import { chatAttachmentUpload } from "../middlewares/multer.middleware.js";

const messageRouter = router.Router();

messageRouter.route("/").post(authentication, getChatByUser);

messageRouter.route("/sendMsg/:contactId").post(
    authentication,
    chatAttachmentUpload.single("attachment"),
    sendMsgHandler
);

messageRouter.route("/getMsg/:chatId").post(authentication, getMsg);

messageRouter.route("/deleteMsg/:msgID").delete(authentication, deleteMsgHandler);

messageRouter.route("/editMsg/:msgID").put(authentication, editMsgHandler);

export default messageRouter;
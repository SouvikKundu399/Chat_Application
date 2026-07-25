import router from 'express';
import { 
    addChat,
    getPeerName,
    getAllConnections 
} from '../controllers/chat.controller.js';
import authentication from "../middlewares/authentication.middleware.js";


const chatRouter = router.Router();

chatRouter.route('/addChat').post(
    authentication,
    addChat
);

chatRouter.route('/peerName').post(
    authentication,
    getPeerName,
)

chatRouter.route('/getAllConnections').get(
    authentication,
    getAllConnections
);


export default chatRouter;
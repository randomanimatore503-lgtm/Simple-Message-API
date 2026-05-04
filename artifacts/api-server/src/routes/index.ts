import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sendMessageRouter from "./send-message";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sendMessageRouter);

export default router;

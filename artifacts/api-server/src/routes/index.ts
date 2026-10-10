import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dealpilotRouter from "./dealpilot";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dealpilotRouter);

export default router;

import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dealpilotRouter from "./dealpilot";
import importedProcurementsRouter from "./imported-procurements";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dealpilotRouter);
router.use(importedProcurementsRouter);

export default router;

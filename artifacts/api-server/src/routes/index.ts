import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dealpilotRouter from "./dealpilot";
import importedProcurementsRouter from "./imported-procurements";
import supplierComparisonRouter from "./supplier-comparison";
import calendarRouter from "./calendar";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dealpilotRouter);
router.use(importedProcurementsRouter);
router.use(supplierComparisonRouter);
router.use(calendarRouter);

export default router;

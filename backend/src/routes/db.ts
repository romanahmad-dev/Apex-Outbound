import { Router } from "express";
import { dbController } from "../controllers/dbController.ts";

const router = Router();

router.get("/", dbController.getDb);
router.post("/settings", dbController.updateSettings);
router.post("/sync", dbController.syncDb);

export default router;

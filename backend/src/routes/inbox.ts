import { Router } from "express";
import { inboxController } from "../controllers/inboxController.ts";

const router = Router();

router.post("/simulate", inboxController.simulateInbound);

export default router;

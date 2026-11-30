import { Router } from "express";
import { smtpController } from "../controllers/smtpController.ts";

const router = Router();

router.post("/verify", smtpController.verifySmtp);

export default router;

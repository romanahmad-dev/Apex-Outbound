import { Router } from "express";
import { campaignController } from "../controllers/campaignController.ts";

const router = Router();

router.post("/", campaignController.saveCampaign);

export default router;

import { Router } from "express";
import dbRoutes from "./db.ts";
import leadRoutes from "./leads.ts";
import campaignRoutes from "./campaigns.ts";
import smtpRoutes from "./smtp.ts";
import inboxRoutes from "./inbox.ts";

const router = Router();

// Mount all modular sub-routes
router.use("/db", dbRoutes);
router.use("/leads", leadRoutes);
router.use("/campaigns", campaignRoutes);
router.use("/smtp", smtpRoutes);
router.use("/inbox", inboxRoutes);

export default router;

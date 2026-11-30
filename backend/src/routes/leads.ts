import { Router } from "express";
import { leadController } from "../controllers/leadController.ts";

const router = Router();

router.post("/import", leadController.importLeads);
router.post("/analyze-input", leadController.analyzeInput);
router.delete("/:id", leadController.deleteLead);
router.post("/delete-all", leadController.deleteAllLeads);
router.post("/generate-thousand", leadController.generateThousandLeads);
router.post("/research", leadController.researchLead);
router.post("/draft", leadController.draftLead);
router.post("/approve-draft", leadController.approveDraft);
router.post("/send", leadController.sendLeadOutreach);
router.post("/bulk-send", leadController.bulkSend);
router.post("/bulk-personalize", leadController.bulkPersonalize);

export default router;

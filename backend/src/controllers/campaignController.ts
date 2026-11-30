import { Request, Response, NextFunction } from "express";
import { campaignService } from "../services/campaignService.ts";
import { dbService } from "../services/dbService.ts";

export class CampaignController {
  async saveCampaign(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { campaign } = req.body;
      if (!campaign || !campaign.id) {
        res.status(400).json({
          success: false,
          error: "Invalid Campaign schema",
          message: "Invalid Campaign schema",
          code: "INVALID_CAMPAIGN_SCHEMA"
        });
        return;
      }

      const db = await dbService.getDatabase();

      // Launch blocking validation for Active status
      if (campaign.status === "Active") {
        if (!db.settings.senderName || !db.settings.senderEmail || !db.settings.senderCompany || !db.settings.senderRole) {
          res.status(400).json({
            success: false,
            error: "Launch Blocked: Sender configuration profile is missing or incomplete. Please set Full Name, Email, Company, and Role in Settings.",
            message: "Launch Blocked: Sender configuration profile is missing or incomplete. Please set Full Name, Email, Company, and Role in Settings.",
            code: "LAUNCH_BLOCKED"
          });
          return;
        }
      }

      const savedCampaign = await campaignService.saveCampaign(campaign);
      res.json({
        success: true,
        campaign: savedCampaign,
        data: { campaign: savedCampaign }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const campaignController = new CampaignController();

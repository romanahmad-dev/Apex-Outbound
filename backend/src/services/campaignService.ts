import { Campaign } from "../types/index.ts";
import { dbRepository } from "../repositories/dbRepository.ts";
import { logger } from "../config/logger.ts";

export class CampaignService {
  async saveCampaign(campaignData: Partial<Campaign>): Promise<Campaign> {
    logger.info(`Saving campaign: ${campaignData.name}`);
    const db = await dbRepository.getDb();

    const campaign: Campaign = {
      id: campaignData.id || `camp-${Date.now()}`,
      name: campaignData.name || "Untitled Campaign",
      status: campaignData.status || "Draft",
      steps: campaignData.steps || [],
      leadsCount: campaignData.leadsCount || 0,
      activeLeadsCount: campaignData.activeLeadsCount || 0,
      createdAt: campaignData.createdAt || new Date().toISOString()
    };

    // Upsert campaign
    const existingIndex = db.campaigns.findIndex(c => c.id === campaign.id);
    if (existingIndex !== -1) {
      db.campaigns[existingIndex] = campaign;
    } else {
      db.campaigns.push(campaign);
    }

    await dbRepository.saveDb(db);
    return campaign;
  }
}

export const campaignService = new CampaignService();

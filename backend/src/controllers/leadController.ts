import { Request, Response, NextFunction } from "express";
import { leadService } from "../services/leadService.ts";

export class LeadController {
  async importLeads(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leads } = req.body;
      if (!Array.isArray(leads)) {
        res.status(400).json({
          success: false,
          error: "Invalid leads format. Expected array.",
          message: "Invalid leads format. Expected array.",
          code: "INVALID_IMPORT_PAYLOAD"
        });
        return;
      }
      const imported = await leadService.importLeads(leads);
      res.json({
        success: true,
        count: imported.length,
        leads: imported,
        data: { count: imported.length, leads: imported }
      });
    } catch (error) {
      next(error);
    }
  }

  async analyzeInput(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { rawDataString } = req.body;
      if (!rawDataString || typeof rawDataString !== "string") {
        res.status(400).json({
          success: false,
          error: "Missing or invalid rawDataString parameter.",
          message: "Missing or invalid rawDataString parameter.",
          code: "INVALID_ANALYSIS_PAYLOAD"
        });
        return;
      }
      const analysis = await leadService.analyzeInputData(rawDataString);
      res.json({
        success: true,
        analysis,
        data: { analysis }
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      await leadService.deleteLead(id);
      res.json({
        success: true,
        message: "Lead deleted successfully",
        data: { message: "Lead deleted successfully" }
      });
    } catch (error: any) {
      if (error.message === "Lead not found") {
        res.status(404).json({
          success: false,
          error: "Lead not found",
          message: "Lead not found",
          code: "LEAD_NOT_FOUND"
        });
        return;
      }
      next(error);
    }
  }

  async deleteAllLeads(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const count = await leadService.deleteAllLeads();
      res.json({
        success: true,
        message: `Successfully deleted all ${count} leads`,
        data: { message: `Successfully deleted all ${count} leads`, count }
      });
    } catch (error) {
      next(error);
    }
  }

  async generateThousandLeads(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const count = await leadService.generateThousandLeads();
      res.json({
        success: true,
        count,
        data: { count }
      });
    } catch (error) {
      next(error);
    }
  }

  async researchLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leadId } = req.body;
      if (!leadId) {
        res.status(400).json({
          success: false,
          error: "Missing leadId parameter.",
          message: "Missing leadId parameter.",
          code: "MISSING_LEAD_ID"
        });
        return;
      }
      const updatedLead = await leadService.researchLead(leadId);
      res.json({
        success: true,
        lead: updatedLead,
        data: { lead: updatedLead }
      });
    } catch (error: any) {
      if (error.message === "Lead not found.") {
        res.status(404).json({
          success: false,
          error: "Lead not found.",
          message: "Lead not found.",
          code: "LEAD_NOT_FOUND"
        });
        return;
      }
      next(error);
    }
  }

  async draftLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leadId, campaignId, stepId } = req.body;
      if (!leadId || !campaignId || !stepId) {
        res.status(400).json({
          success: false,
          error: "Missing leadId, campaignId, or stepId parameters.",
          message: "Missing leadId, campaignId, or stepId parameters.",
          code: "MISSING_DRAFT_PARAMETERS"
        });
        return;
      }
      const updatedLead = await leadService.draftLead(leadId, campaignId, stepId);
      res.json({
        success: true,
        lead: updatedLead,
        data: { lead: updatedLead }
      });
    } catch (error: any) {
      if (error.message === "Lead or Campaign not found.") {
        res.status(404).json({
          success: false,
          error: "Lead or Campaign not found.",
          message: "Lead or Campaign not found.",
          code: "RESOURCES_NOT_FOUND"
        });
        return;
      }
      next(error);
    }
  }

  async approveDraft(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leadId, stepId, subject, body, approved } = req.body;
      if (!leadId || !stepId) {
        res.status(400).json({
          success: false,
          error: "Missing leadId or stepId parameters.",
          message: "Missing leadId or stepId parameters.",
          code: "MISSING_APPROVAL_PARAMETERS"
        });
        return;
      }
      const updatedLead = await leadService.approveDraft(leadId, stepId, subject, body, approved);
      res.json({
        success: true,
        lead: updatedLead,
        data: { lead: updatedLead }
      });
    } catch (error: any) {
      if (error.message === "Lead not found") {
        res.status(404).json({
          success: false,
          error: "Lead not found",
          message: "Lead not found",
          code: "LEAD_NOT_FOUND"
        });
        return;
      }
      next(error);
    }
  }

  async sendLeadOutreach(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { leadId, stepId } = req.body;
      if (!leadId || !stepId) {
        res.status(400).json({
          success: false,
          error: "Missing leadId or stepId parameters.",
          message: "Missing leadId or stepId parameters.",
          code: "MISSING_SEND_PARAMETERS"
        });
        return;
      }
      const result = await leadService.sendLeadOutreach(leadId, stepId);
      res.json({
        success: true,
        lead: result.lead,
        log: result.log,
        data: { lead: result.lead, log: result.log }
      });
    } catch (error: any) {
      if (error.message === "Lead not found.") {
        res.status(404).json({
          success: false,
          error: "Lead not found.",
          message: "Lead not found.",
          code: "LEAD_NOT_FOUND"
        });
        return;
      }
      if (error.message.includes("identity is missing") || error.message.includes("Provider Not Configured") || error.message.includes("No generated draft")) {
        res.status(400).json({
          success: false,
          error: error.message,
          message: error.message,
          code: "CONFIGURATION_ERROR"
        });
        return;
      }
      // On delivery failure, the old system returns 500 but includes lead and log inside response
      if (error.message.includes("Delivery Failed")) {
        res.status(500).json({
          success: false,
          error: error.message,
          message: error.message,
          code: "SMTP_TRANSMISSION_ERROR"
        });
        return;
      }
      next(error);
    }
  }

  async bulkSend(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const outcome = await leadService.bulkSend();
      res.json({
        success: true,
        count: outcome.count,
        bounces: outcome.bounces,
        data: { count: outcome.count, bounces: outcome.bounces }
      });
    } catch (error: any) {
      if (error.message.includes("identity is missing") || error.message.includes("Provider Not Configured")) {
        res.status(400).json({
          success: false,
          error: error.message,
          message: error.message,
          code: "CONFIGURATION_ERROR"
        });
        return;
      }
      next(error);
    }
  }

  async bulkPersonalize(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const count = await leadService.bulkPersonalize();
      res.json({
        success: true,
        count,
        data: { count }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const leadController = new LeadController();

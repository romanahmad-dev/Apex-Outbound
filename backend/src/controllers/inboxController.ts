import { Request, Response, NextFunction } from "express";
import { inboxService } from "../services/inboxService.ts";

export class InboxController {
  async simulateInbound(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { senderName, senderEmail, subject, body, associateLeadId } = req.body;
      if (!senderName || !senderEmail || !subject || !body) {
        res.status(400).json({
          success: false,
          error: "Missing mandatory fields (senderName, senderEmail, subject, body).",
          message: "Missing mandatory fields (senderName, senderEmail, subject, body).",
          code: "MISSING_MANDATORY_FIELDS"
        });
        return;
      }

      const inbound = await inboxService.simulateInboundEmail({
        senderName,
        senderEmail,
        subject,
        body,
        associateLeadId
      });

      res.json({
        success: true,
        inbound,
        data: { inbound }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const inboxController = new InboxController();

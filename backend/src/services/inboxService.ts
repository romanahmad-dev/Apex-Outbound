import { InboundEmail } from "../types/index.ts";
import { dbRepository } from "../repositories/dbRepository.ts";
import { geminiService } from "./geminiService.ts";
import { logger } from "../config/logger.ts";

export class InboxService {
  async simulateInboundEmail(payload: {
    senderName: string;
    senderEmail: string;
    subject: string;
    body: string;
    associateLeadId?: string;
  }): Promise<InboundEmail> {
    const { senderName, senderEmail, subject, body, associateLeadId } = payload;
    logger.info(`Simulating inbox receipt from ${senderName} (${senderEmail})`);

    // Classify using Gemini AI or simulated logic inside geminiService
    const classification = await geminiService.classifyInboundEmail(senderName, senderEmail, subject, body);

    const inbound: InboundEmail = {
      id: `inbound-${Date.now()}`,
      leadId: associateLeadId || undefined,
      senderName,
      senderEmail,
      subject,
      snippet: body.substring(0, 100) + (body.length > 100 ? "..." : ""),
      body,
      receivedAt: new Date().toISOString(),
      sentiment: classification.sentiment,
      extractedDetails: classification.extractedDetails
    };

    const db = await dbRepository.getDb();
    db.inboundEmails.unshift(inbound); // Add at top of inbox list

    // Update associated lead status to 'Replied'
    if (associateLeadId) {
      const leadIdx = db.leads.findIndex(l => l.id === associateLeadId);
      if (leadIdx !== -1) {
        db.leads[leadIdx].status = "Replied";
      }
    }

    await dbRepository.saveDb(db);
    return inbound;
  }
}

export const inboxService = new InboxService();

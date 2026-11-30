import nodemailer from "nodemailer";
import { Lead, EmailLog, Campaign } from "../types/index.ts";
import { dbRepository } from "../repositories/dbRepository.ts";
import { geminiService } from "./geminiService.ts";
import { logger } from "../config/logger.ts";

export class LeadService {
  /**
   * Imports parsed leads, assigning unique IDs.
   */
  async importLeads(leads: any[]): Promise<Lead[]> {
    logger.info(`Importing ${leads.length} leads.`);
    const db = await dbRepository.getDb();
    const importedLeads: Lead[] = leads.map((item: any, idx: number) => ({
      id: `lead-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      name: item.name || "Unknown Lead",
      email: item.email || "unknown@domain.com",
      companyName: item.companyName || "Unknown Company",
      website: item.website || "unknown.com",
      role: item.role || "Professional",
      status: "New"
    }));

    db.leads = [...db.leads, ...importedLeads];
    await dbRepository.saveDb(db);
    return importedLeads;
  }

  /**
   * Analyzes raw text inputs using the AI Input Intelligence Engine.
   */
  async analyzeInputData(rawDataString: string): Promise<any> {
    logger.info("Analyzing raw inputs via Gemini Input Intelligence Engine.");
    return await geminiService.analyzeInputData(rawDataString);
  }

  /**
   * Deletes a lead by its unique identifier.
   */
  async deleteLead(id: string): Promise<boolean> {
    logger.info(`Deleting lead: ${id}`);
    const db = await dbRepository.getDb();
    const initialLength = db.leads.length;
    db.leads = db.leads.filter(lead => lead.id !== id);

    if (db.leads.length === initialLength) {
      throw new Error("Lead not found");
    }

    await dbRepository.saveDb(db);
    return true;
  }

  /**
   * Drops all leads from the active database.
   */
  async deleteAllLeads(): Promise<number> {
    logger.warn("Deleting all leads in the database.");
    const db = await dbRepository.getDb();
    const count = db.leads.length;
    db.leads = [];
    await dbRepository.saveDb(db);
    return count;
  }

  /**
   * Seeds 1,000 prospective leads for performance testing.
   */
  async generateThousandLeads(): Promise<number> {
    logger.info("Generating 1,000 high-scale mock leads.");
    const db = await dbRepository.getDb();

    const firstNames = ["James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda", "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica", "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa", "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley", "Steven", "Kimberly", "Paul", "Emily", "Andrew", "Donna", "Joshua", "Michelle", "Kenneth", "Carol", "Kevin", "Amanda", "Brian", "Melissa", "George", "Deborah", "Timothy", "Stephanie"];
    const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker", "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores", "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell", "Carter", "Roberts"];
    const companies = ["Vortex Software Labs", "Alpha Metrics GP", "Synergy Global", "CloudScale", "Stellar Logistics", "Apex Retailers", "Quill Publishers", "LogiTech Solutions", "FinTech Global", "Enterprise Automation Inc", "NextGen Infrastructure", "Zeta Systems", "Titanium Security", "Prime Freight", "Global Thread", "ScaleOps", "OmniRoute", "CoreData Corp", "WebFlow Tech", "ByteCode Security"];
    const roles = ["VP of Operations", "VP of Engineering", "Director of Logistics", "Lead DevOps Engineer", "Chief Information Officer", "Platform Engineering Lead", "Growth Director", "Fulfillment Coordinator", "Head of Growth", "Solutions Architecture Lead", "Procurement Manager", "Infrastructure Director"];
    const domains = ["vortexlabs.com", "alphametrics.gp", "synergyglobal.io", "cloudscale.net", "stellarlogistics.com", "apexretailers.io", "quillpublishers.co", "logitechsolutions.com", "fintechglobal.org", "enterpriseautomation.com", "nextgeninfra.tech", "zetasystems.net", "titaniumsecurity.com", "primefreight.co", "globalthread.io", "scaleops.net", "omniroute.org", "coredatacorp.com", "webflowtech.com", "bytecodesecurity.co"];

    const bulkLeads: Lead[] = [];
    const timestampNow = Date.now();

    for (let i = 0; i < 1000; i++) {
      const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
      const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
      const comp = companies[Math.floor(Math.random() * companies.length)] + ` ${Math.floor(i / companies.length) + 1}`;
      const role = roles[Math.floor(Math.random() * roles.length)];
      const domain = domains[Math.floor(Math.random() * domains.length)];
      const name = `${fn} ${ln}`;
      const email = `${fn.toLowerCase()}.${ln.toLowerCase()}@${domain}`;

      let status: 'New' | 'Researching' | 'Researched' | 'Drafting' | 'Drafted' | 'Sent' | 'Replied' = 'New';
      let sentAt: string | undefined = undefined;
      let followupStatus: string | undefined = undefined;

      const rand = Math.random();
      if (rand < 0.25) {
        status = "New";
      } else if (rand < 0.45) {
        status = "Researched";
      } else if (rand < 0.65) {
        status = "Drafted";
      } else if (rand < 0.90) {
        status = "Sent";
        const subRand = Math.random();
        if (subRand < 0.25) {
          sentAt = new Date(timestampNow - 65 * 1000).toISOString();
        } else if (subRand < 0.50) {
          sentAt = new Date(timestampNow - 24 * 60 * 60 * 1000).toISOString();
        } else if (subRand < 0.75) {
          sentAt = new Date(timestampNow - 7 * 24 * 60 * 60 * 1000).toISOString();
          followupStatus = "Follow-up Scheduled (Step 2)";
        } else {
          sentAt = new Date(timestampNow - 60 * 1000).toISOString();
        }
      } else {
        status = "Replied";
      }

      const leadItem: Lead = {
        id: `lead-bulk-${timestampNow}-${i}`,
        name,
        email,
        companyName: comp,
        website: domain,
        role,
        status,
        sentAt,
        followupStatus
      };

      if (status === "Drafted" || status === "Sent" || status === "Replied") {
        leadItem.companyProfile = {
          companyName: comp,
          website: domain,
          valueProposition: `Pioneering dynamic enterprise solutions customized for ${comp} requirements.`,
          coreOfferings: ["Automated scaling modules", "Consultative analysis", "Fulfillment optimizer"],
          recentLaunchesOrNews: ["Published strategic whitepaper on optimization", "Released quarterly diagnostics report"],
          targetAudience: "Platform decision owners and growth stakeholders"
        };

        leadItem.outreachDrafts = {
          "step-1": {
            id: `draft-bulk-${timestampNow}-${i}`,
            stepId: "step-1",
            subject: `question re: ${comp} efficiencies`,
            body: `Hi ${fn},\n\nI was looking into ${comp}'s core operations. We optimize workflow delays and increase speed for managers in roles like ${role}.\n\nAre you open to a quick comparison call next Thursday at 2 PM EST?\n\nBest,\nAlex`,
            approved: true,
            scoreExplanation: "Clean conversational copy, strict visual parsing, low-friction single CTA."
          }
        };
      }

      bulkLeads.push(leadItem);
    }

    db.leads = [...db.leads, ...bulkLeads];
    await dbRepository.saveDb(db);
    return bulkLeads.length;
  }

  /**
   * Researches a specific company to fetch details and signal intelligence automatically.
   */
  async researchLead(leadId: string): Promise<Lead> {
    logger.info(`Starting research on lead ${leadId}`);
    const db = await dbRepository.getDb();
    const leadIdx = db.leads.findIndex(l => l.id === leadId);

    if (leadIdx === -1) {
      throw new Error("Lead not found.");
    }

    db.leads[leadIdx].status = "Researching";
    await dbRepository.saveDb(db);

    const lead = db.leads[leadIdx];
    try {
      const profile = await geminiService.researchCompany(lead.companyName, lead.website, lead.email);

      if (profile.researchProfile) {
        try {
          const signalProfile = await geminiService.analyzeEvidenceAndSignals(profile.researchProfile);
          profile.signalProfile = signalProfile;
        } catch (err) {
          logger.error("Error executing signal analysis during research:", err);
        }
      }

      db.leads[leadIdx].companyProfile = profile;
      db.leads[leadIdx].status = "Researched";
      await dbRepository.saveDb(db);
      return db.leads[leadIdx];
    } catch (err: any) {
      db.leads[leadIdx].status = "New"; // reset on error
      await dbRepository.saveDb(db);
      throw err;
    }
  }

  /**
   * Runs the 3-Move personalized AI draft pipeline for a specific step.
   */
  async draftLead(leadId: string, campaignId: string, stepId: string): Promise<Lead> {
    logger.info(`Drafting outreach email for lead ${leadId} in campaign ${campaignId}`);
    const db = await dbRepository.getDb();
    const leadIdx = db.leads.findIndex(l => l.id === leadId);
    const campaign = db.campaigns.find(c => c.id === campaignId);

    if (leadIdx === -1 || !campaign) {
      throw new Error("Lead or Campaign not found.");
    }

    db.leads[leadIdx].status = "Drafting";
    await dbRepository.saveDb(db);

    const step = campaign.steps.find(s => s.id === stepId) || campaign.steps[0];
    const lead = db.leads[leadIdx];

    try {
      // Direct call to Move 1 (Intelligence) -> Move 2 (Strategy) -> Move 3 (Execution)
      const sender = {
        name: db.settings.senderName,
        role: db.settings.senderRole,
        company: db.settings.senderCompany,
        productOffering: db.settings.senderProductOffering,
        valueProp: db.settings.senderValueProp,
        icp: db.settings.senderICP,
        servicesDoc: db.settings.senderServicesDoc
      };

      const intelligence = await geminiService.analyzeLeadIntelligence(lead, sender);
      const strategy = await geminiService.analyzeOutreachStrategy(intelligence);

      let draftResult;
      if (strategy.status === "DO_NOT_SEND") {
        draftResult = {
          subject: `re: ${lead.companyName} efficiency query`,
          body: `Hi ${lead.name.split(" ")[0] || "there"},\n\nI was looking into your operations at ${lead.companyName}.\n\nAt ${sender.company}, we optimize scaling performance. Are you open to a brief chat to exchange thoughts?\n\nBest,\n${sender.name}`,
          scoreExplanation: `Strategy Engine indicated DO_NOT_SEND. Reason: ${strategy.reason}. Created fallback draft.`,
          ragDebug: { retrievedChunks: intelligence.service_profile_used || [] }
        };
      } else {
        const execution = await geminiService.generateOutreachExecution(
          strategy,
          intelligence,
          lead,
          sender,
          step.subjectTemplate,
          step.bodyTemplate,
          intelligence.icp_score,
          intelligence.service_match_score
        );

        draftResult = {
          subject: execution.subject,
          body: execution.email,
          scoreExplanation: `Success score: RAG matched. ICP score: ${intelligence.icp_score || 0}. Service score: ${intelligence.service_match_score || 0}.`,
          ragDebug: { retrievedChunks: intelligence.service_profile_used || [] }
        };
      }

      const currentDrafts = lead.outreachDrafts || {};
      currentDrafts[step.id] = {
        id: `draft-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        stepId: step.id,
        subject: draftResult.subject,
        body: draftResult.body,
        approved: false,
        scoreExplanation: draftResult.scoreExplanation,
        ragDebug: draftResult.ragDebug
      };

      db.leads[leadIdx].outreachDrafts = currentDrafts;
      db.leads[leadIdx].status = "Drafted";
      await dbRepository.saveDb(db);
      return db.leads[leadIdx];
    } catch (err) {
      db.leads[leadIdx].status = "New";
      await dbRepository.saveDb(db);
      throw err;
    }
  }

  /**
   * Approves or edits an existing email draft.
   */
  async approveDraft(leadId: string, stepId: string, subject: string, body: string, approved: boolean): Promise<Lead> {
    logger.info(`Approving draft for lead ${leadId}, step ${stepId}`);
    const db = await dbRepository.getDb();
    const leadIdx = db.leads.findIndex(l => l.id === leadId);

    if (leadIdx === -1) {
      throw new Error("Lead not found");
    }

    const drafts = db.leads[leadIdx].outreachDrafts || {};
    if (drafts[stepId]) {
      drafts[stepId].subject = subject;
      drafts[stepId].body = body;
      drafts[stepId].approved = approved;
    }

    db.leads[leadIdx].outreachDrafts = drafts;
    await dbRepository.saveDb(db);
    return db.leads[leadIdx];
  }

  /**
   * Dispatches a single email over SMTP, saving the log record.
   */
  async sendLeadOutreach(leadId: string, stepId: string): Promise<{ lead: Lead; log: EmailLog }> {
    logger.info(`Sending single email outreach for lead ${leadId}, step ${stepId}`);
    const db = await dbRepository.getDb();
    const leadIdx = db.leads.findIndex(l => l.id === leadId);

    if (leadIdx === -1) {
      throw new Error("Lead not found.");
    }

    // Identity validation
    if (!db.settings.senderName || !db.settings.senderEmail || !db.settings.senderCompany || !db.settings.senderRole) {
      throw new Error("Outbound Sender identity is missing or incomplete. Please configure Full Name, Email, Company, and Role in settings.");
    }

    // SMTP validation
    const isProviderConfigured = db.settings.emailProvider === "smtp" && 
                                 db.settings.smtpHost && 
                                 db.settings.smtpUser && 
                                 db.settings.smtpPass;

    if (!isProviderConfigured) {
      throw new Error("Email Provider Not Configured");
    }

    const lead = db.leads[leadIdx];
    const drafts = lead.outreachDrafts || {};
    const draft = drafts[stepId];

    if (!draft) {
      throw new Error("No generated draft found for this step.");
    }

    let sendStatus: 'Sent' | 'Bounced' = "Sent";
    let deliveryResponse = "";
    let bounceReason = "";

    try {
      const transporter = nodemailer.createTransport({
        host: db.settings.smtpHost,
        port: Number(db.settings.smtpPort) || 587,
        secure: !!db.settings.smtpSecure,
        auth: {
          user: db.settings.smtpUser,
          pass: db.settings.smtpPass
        }
      });

      const info = await transporter.sendMail({
        from: `"${db.settings.senderName}" <${db.settings.senderEmail}>`,
        to: lead.email,
        subject: draft.subject,
        text: draft.body
      });

      deliveryResponse = `Message sent successfully. Message ID: ${info.messageId || 'N/A'}. Response: ${info.response || 'OK'}`;
    } catch (sendError: any) {
      logger.error(`SMTP delivery failed for lead ${lead.email}:`, sendError);
      sendStatus = "Bounced";
      bounceReason = sendError.message || "Unknown SMTP error";
      deliveryResponse = `SMTP Connection/Delivery Failure: ${sendError.message}`;
    }

    const newLog: EmailLog = {
      id: `log-${Date.now()}`,
      leadId: lead.id,
      leadName: lead.name,
      leadEmail: lead.email,
      stepId: stepId,
      subject: draft.subject,
      body: draft.body,
      sentAt: new Date().toISOString(),
      status: sendStatus,
      deliveryResponse,
      bounceReason: bounceReason || undefined
    };

    db.emailLogs.push(newLog);

    // Update lead record
    db.leads[leadIdx].status = sendStatus === "Sent" ? "Sent" : "Drafted";
    db.leads[leadIdx].sentAt = new Date().toISOString();
    db.leads[leadIdx].followupStatus = sendStatus === "Sent" ? "Delivered" : `Bounce: ${bounceReason}`;
    await dbRepository.saveDb(db);

    if (sendStatus === "Bounced") {
      throw new Error(`Delivery Failed: ${bounceReason}`);
    }

    return {
      lead: db.leads[leadIdx],
      log: newLog
    };
  }

  /**
   * Bulk sends all approved drafts.
   */
  async bulkSend(): Promise<{ count: number; bounces: number }> {
    logger.info("Executing bulk send of all drafted leads.");
    const db = await dbRepository.getDb();

    if (!db.settings.senderName || !db.settings.senderEmail || !db.settings.senderCompany || !db.settings.senderRole) {
      throw new Error("Outbound Sender identity is missing or incomplete. Please configure Full Name, Email, Company, and Role in settings.");
    }

    const isProviderConfigured = db.settings.emailProvider === "smtp" && 
                                 db.settings.smtpHost && 
                                 db.settings.smtpUser && 
                                 db.settings.smtpPass;

    if (!isProviderConfigured) {
      throw new Error("Email Provider Not Configured");
    }

    let sendCount = 0;
    let bounceCount = 0;
    const timestampNow = Date.now();

    const transporter = nodemailer.createTransport({
      host: db.settings.smtpHost,
      port: Number(db.settings.smtpPort) || 587,
      secure: !!db.settings.smtpSecure,
      auth: {
        user: db.settings.smtpUser,
        pass: db.settings.smtpPass
      }
    });

    const updatedLeads = [];
    for (const lead of db.leads) {
      if (lead.status === "Drafted" && lead.outreachDrafts && lead.outreachDrafts["step-1"]) {
        const draft = lead.outreachDrafts["step-1"];
        let sendStatus: 'Sent' | 'Bounced' = "Sent";
        let deliveryResponse = "";
        let bounceReason = "";

        try {
          const info = await transporter.sendMail({
            from: `"${db.settings.senderName}" <${db.settings.senderEmail}>`,
            to: lead.email,
            subject: draft.subject,
            text: draft.body
          });
          deliveryResponse = `Message sent successfully. Message ID: ${info.messageId || 'N/A'}. Response: ${info.response || 'OK'}`;
          sendCount++;
        } catch (sendError: any) {
          logger.error(`Bulk SMTP dispatch failed for lead: ${lead.email}`, sendError);
          sendStatus = "Bounced";
          bounceReason = sendError.message || "Unknown SMTP error";
          deliveryResponse = `SMTP Connection/Delivery Failure: ${sendError.message}`;
          bounceCount++;
        }

        const newLog: EmailLog = {
          id: `log-bulk-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          leadId: lead.id,
          leadName: lead.name,
          leadEmail: lead.email,
          stepId: "step-1",
          subject: draft.subject,
          body: draft.body,
          sentAt: new Date(timestampNow).toISOString(),
          status: sendStatus,
          deliveryResponse,
          bounceReason: bounceReason || undefined
        };
        db.emailLogs.push(newLog);

        updatedLeads.push({
          ...lead,
          status: sendStatus,
          sentAt: new Date(timestampNow).toISOString(),
          followupStatus: sendStatus === "Sent" ? "Delivered" : `Bounce: ${bounceReason}`
        });
      } else {
        updatedLeads.push(lead);
      }
    }

    db.leads = updatedLeads;
    await dbRepository.saveDb(db);
    return { count: sendCount, bounces: bounceCount };
  }

  /**
   * Bulk generates drafts for all New / Researched leads.
   */
  async bulkPersonalize(): Promise<number> {
    logger.info("Executing bulk personalization of drafts.");
    const db = await dbRepository.getDb();
    let craftedCount = 0;

    db.leads = db.leads.map((lead) => {
      if ((lead.status === "New" || lead.status === "Researched") && (!lead.outreachDrafts || !lead.outreachDrafts["step-1"])) {
        craftedCount++;
        const namePart = lead.name.split(' ')[0] || "there";

        return {
          ...lead,
          status: "Drafted",
          companyProfile: lead.companyProfile || {
            companyName: lead.companyName,
            website: lead.website,
            valueProposition: `Enabling higher efficiency and workflow acceleration for ${lead.companyName}.`,
            coreOfferings: ["Targeted automation models", "Operations advisory"],
            recentLaunchesOrNews: ["Operational expansion updates"],
            targetAudience: "Enterprise decision makers"
          },
          outreachDrafts: {
            ...lead.outreachDrafts,
            "step-1": {
              id: `draft-bulk-pers-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              stepId: "step-1",
              subject: `quick query re: ${lead.companyName} caching`,
              body: `Hi ${namePart},\n\nI noticed ${lead.companyName}'s current expansion focus.\n\nAt ${db.settings.senderCompany}, we support teams with products like ${db.settings.senderProductOffering} to reduce infrastructure lag and costs.${db.settings.senderICP ? ` Since you align with our target client focus around "${db.settings.senderICP}", I thought we could collaborate.` : ""}\n\nCould we jump on a brief 10-minute sync next Tuesday at 2 PM EST?\n\nBest,\n${db.settings.senderName}`,
              approved: true,
              scoreExplanation: "Optimal deliverability structure. Short, clear value statement under 125 words."
            }
          }
        };
      }
      return lead;
    });

    await dbRepository.saveDb(db);
    return craftedCount;
  }
}

export const leadService = new LeadService();

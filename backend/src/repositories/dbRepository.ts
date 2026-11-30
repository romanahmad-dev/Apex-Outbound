import { promises as fs } from "fs";
import path from "path";
import { AppDatabase } from "../../../src/types.ts";
import { logger } from "../config/logger.ts";

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

const INITIAL_DB: AppDatabase = {
  leads: [
    {
      id: "lead-1",
      name: "Sarah Jenkins",
      email: "sarah.jenkins@techcorp.com",
      companyName: "TechCorp Solutions",
      website: "techcorpsolutions.com",
      role: "VP of Engineering",
      status: "Replied",
      companyProfile: {
        companyName: "TechCorp Solutions",
        website: "techcorpsolutions.com",
        valueProposition: "Enterprise-grade cloud migration and multi-cloud optimization platform specializing in database failover latency reduction.",
        coreOfferings: ["CloudMigration Engine", "Real-time latents optimizer", "Multi-cloud DR strategy consulting"],
        recentLaunchesOrNews: ["Secured $45M Series C led by Index Ventures", "Launched cloud cost reduction calculator with AI auto-governance"],
        targetAudience: "Fortune 500 infrastructure teams, CIOs, and platform lead directors."
      },
      linkedInSummary: "Experienced engineering leader focusing on scalable distributed systems. Ex-Netflix infra manager. Enjoys system architecture optimization and building high-performing dev-ops cultures.",
      outreachDrafts: {
        "step-1": {
          id: "draft-1-1",
          stepId: "step-1",
          subject: "quick question re database latencies",
          body: "Sarah,\n\nI saw TechCorp's Index-led Series C announcement—congratulations. Navigating enterprise cloud migrations with strict database latencies is complex.\n\nOur optimizer helps VP-level infrastructure teams reduce query latency by 32% with zero configuration. \n\nAre you open to a brief chat this Wednesday at 2 PM PST to review a 5-minute latency diagnostic comparison?\n\nBest,\nAlex",
          approved: true,
          scoreExplanation: "Subject is open and accurate. Custom Series C reference aligns perfectly. Single direct latency CTA."
        }
      }
    },
    {
      id: "lead-2",
      name: "Michael Chang",
      email: "m.chang@apexretail.io",
      companyName: "Apex Retail Group",
      website: "apexretail.io",
      role: "Director of Logistics",
      status: "Researched",
      companyProfile: {
        companyName: "Apex Retail Group",
        website: "apexretail.io",
        valueProposition: "Next-generation omni-channel retail supply chain software and automated last-mile shipping coordinators.",
        coreOfferings: ["Apex LastMile routing engine", "OmniShip dashboard", "Real-time inventory ledger"],
        recentLaunchesOrNews: ["Partnership with DHL announced last month", "Expanded regional warehouses in Ohio and Texas"],
        targetAudience: "E-commerce operations and supply chain logistics managers."
      },
      linkedInSummary: "Heading supply strategy at Apex. 12+ years in regional logistics networks and routing optimization. Passionate about sustainable mileage solutions.",
      outreachDrafts: {
        "step-1": {
          id: "draft-2-1",
          stepId: "step-1",
          subject: "Apex last-mile fulfillment speed",
          body: "Michael,\n\nYour new warehouse expansions in Ohio suggest major logistical scaling. \n\nWe optimize last-mile retail routing networks by dynamic sequencing. Our customers shorten regional fulfillment routes by an average of 18 miles per driver.\n\nCould we jump on a 10-minute call next Tuesday at 10 AM EST to review how Ohio-based dispatch centers are utilizing dynamic sorting?\n\nBest,\nAlex",
          approved: false,
          scoreExplanation: "Very high potential fit. Draft generated, pending manual validation."
        }
      }
    },
    {
      id: "lead-3",
      name: "Emily Vance",
      email: "evance@quillmedia.co",
      companyName: "Quill Media Co",
      website: "quillmedia.co",
      role: "Head of Growth",
      status: "New",
      companyProfile: undefined,
      linkedInSummary: undefined,
      outreachDrafts: undefined
    }
  ],
  campaigns: [
    {
      id: "camp-1",
      name: "High-Value Cloud Infra Campaign",
      status: "Active",
      steps: [
        {
          id: "step-1",
          day: 1,
          subjectTemplate: "question re: database latencies",
          bodyTemplate: "Hi {name},\n\nI saw {company_name}'s recent operations. Navigating high-scale infrastructure performance is notoriously tough, especially when optimizing database latencies.\n\nWe work with {role}s like you to reduce lag by up to 30% through automated cache routing.\n\nAre you open to a 5-minute sync this Thursday around 10am PST to review our benchmark?\n\nBest,\n{sender_name}",
          type: "email"
        },
        {
          id: "step-2",
          day: 4,
          subjectTemplate: "quick bump re latency diagnostics",
          bodyTemplate: "Hey {name},\n\nI wanted to see if reducing query latencies is a priority at {company_name} this quarter.\n\nWe recently helped an engineering team decrease replication delays by 40% in under a week.\n\nLet me know if we can coordinate a quick look this afternoon.\n\nCheers,\n{sender_name}",
          type: "email"
        }
      ],
      leadsCount: 3,
      activeLeadsCount: 2,
      createdAt: "2026-06-15T12:00:00Z"
    }
  ],
  inboundEmails: [
    {
      id: "inbound-1",
      leadId: "lead-1",
      senderName: "Sarah Jenkins",
      senderEmail: "sarah.jenkins@techcorp.com",
      subject: "Re: quick question re database latencies",
      snippet: "This is interesting. Let's chat next Tuesday at 2 PM PST instead. Send me an invite.",
      body: "Alex,\n\nThanks for reaching out. Yes, cloud cost governance and latency are top priorities for us after our Index round. Wednesday doesn't work, but I have a slot next Tuesday at 2 PM PST. Can you send an invite?\n\nThanks,\nSarah",
      receivedAt: "2026-06-21T09:12:00Z",
      sentiment: "Interested",
      extractedDetails: {
        meetingTime: "Next Tuesday at 2:00 PM PST",
        objection: undefined,
        alternativeContact: undefined,
        confidence: 0.95
      }
    },
    {
      id: "inbound-2",
      senderName: "David Miller",
      senderEmail: "david.m@scopetech.org",
      subject: "Unsubscribe",
      snippet: "Please remove me from this list and stop emailing me.",
      body: "Please stop sending emails to david.m@scopetech.org. Remove me immediately.",
      receivedAt: "2026-06-20T14:35:00Z",
      sentiment: "Unsubscribe",
      extractedDetails: {
        meetingTime: undefined,
        objection: "Wants to be removed",
        alternativeContact: undefined,
        confidence: 0.99
      }
    },
    {
      id: "inbound-3",
      senderName: "Elena Rostova",
      senderEmail: "eugene.r@globalship.com",
      subject: "Re: Global logistics dynamic optimizer",
      snippet: "I am not the right person for this. Try reaching out to Eugene Vladic, our Operations Lead.",
      body: "Hello Alex,\n\nI do not manage shipping lines or warehouses here. You should contact Eugene Vladic, our Operations Lead, at eugene.vladic@globalship.com.\n\nBest regards,\nElena Rostova",
      receivedAt: "2026-06-19T11:05:00Z",
      sentiment: "Not Interested",
      extractedDetails: {
        meetingTime: undefined,
        objection: "Not the correct functional owner",
        alternativeContact: "Eugene Vladic (eugene.vladic@globalship.com)",
        confidence: 0.88
      }
    }
  ],
  emailLogs: [
    {
      id: "log-1",
      leadId: "lead-1",
      leadName: "Sarah Jenkins",
      leadEmail: "sarah.jenkins@techcorp.com",
      stepId: "step-1",
      subject: "quick question re database latencies",
      body: "Sarah,\n\nI saw TechCorp's Index-led Series C announcement—congratulations. Navigating enterprise cloud migrations with strict database latencies is complex.\n\nOur optimizer helps VP-level infrastructure teams reduce query latency by 32% with zero configuration. \n\nAre you open to a brief chat this Wednesday at 2 PM PST to review a 5-minute latency diagnostic comparison?\n\nBest,\nAlex",
      sentAt: "2026-06-20T08:00:00Z",
      status: "Replied"
    },
    {
      id: "log-2",
      leadId: "lead-2",
      leadName: "Michael Chang",
      leadEmail: "m.chang@apexretail.io",
      stepId: "step-1",
      subject: "Apex last-mile fulfillment speed",
      body: "Michael,\n\nYour new warehouse expansions in Ohio suggest major logistical scaling. \n\nWe optimize last-mile retail routing networks by dynamic sequencing. Our customers shorten regional fulfillment routes by an average of 18 miles per driver.\n\nCould we jump on a 10-minute call next Tuesday at 10 AM EST to review how Ohio-based dispatch centers are utilizing dynamic sorting?\n\nBest,\nAlex",
      sentAt: "2026-06-21T08:30:00Z",
      status: "Opened"
    }
  ],
  settings: {
    senderName: "Alex Mercer",
    senderEmail: "alex@cloudflow.co",
    senderCompany: "CloudFlow latency labs",
    senderRole: "Lead solutions engineer",
    senderProductOffering: "CloudFlow latency diagnostic accelerator",
    senderValueProp: "Automating multi-cloud routing optimization and database connection management to slash latencies by 30-40% under surge traffic.",
    googleOAuthConnected: true,
    outlookOAuthConnected: false,
    senderICP: "Mid-sized SaaS providers and growing e-commerce platforms experiencing query delay surge issues during peak user load intervals.",
    senderServicesDoc: "CloudFlow Latency Diagnostics Suite:\n1. Real-time Multi-cloud Route Analysis: Inspect DNS routing to identify transit latency hotspots.\n2. Database Connection Pooling: Streamline pool sizes dynamic resizing to avoid thread allocation delays.\n3. Automatic Replication Diagnostic: Continuously check replica synch lags and issue alerts.",
    smtpHost: "",
    smtpPort: 587,
    smtpUser: "",
    smtpPass: "",
    smtpSecure: false,
    emailProvider: "none"
  },
  lastModified: 0
};

/**
 * Repository layer for the application database.
 * Isolates actual storage implementation details (like JSON files) from business logic.
 */
export class DbRepository {
  async getDb(): Promise<AppDatabase> {
    try {
      await fs.mkdir(DB_DIR, { recursive: true });
      try {
        const data = await fs.readFile(DB_FILE, "utf-8");
        const parsed = JSON.parse(data) as AppDatabase;

        if (!parsed.leads || !parsed.campaigns || !parsed.settings) {
          throw new Error("Invalid structure");
        }
        return parsed;
      } catch {
        // Fallback to initial DB if file doesn't exist or is corrupted
        await fs.writeFile(DB_FILE, JSON.stringify(INITIAL_DB, null, 2), "utf-8");
        return INITIAL_DB;
      }
    } catch (error: any) {
      logger.error("Error in DbRepository.getDb:", error);
      return INITIAL_DB;
    }
  }

  async saveDb(db: AppDatabase): Promise<boolean> {
    try {
      db.lastModified = Date.now();
      await fs.mkdir(DB_DIR, { recursive: true });
      await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
      return true;
    } catch (error: any) {
      logger.error("Error in DbRepository.saveDb:", error);
      return false;
    }
  }
}

// Export single singleton instance
export const dbRepository = new DbRepository();

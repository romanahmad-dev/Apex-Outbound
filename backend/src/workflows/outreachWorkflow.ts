import { logger } from "../config/logger.ts";
import { Lead } from "../types/index.ts";
import { geminiService } from "../services/geminiService.ts";

/**
 * Workflow that coordinates the 3-Stage RAG Pipeline.
 * 
 * Move 1 (Intelligence) -> Move 2 (Strategy) -> Move 3 (Execution)
 */
export class OutreachWorkflow {
  async runPipeline(
    lead: Lead,
    sender: {
      name: string;
      role: string;
      company: string;
      productOffering: string;
      valueProp: string;
      icp?: string;
      servicesDoc?: string;
    },
    subjectTemplate: string,
    bodyTemplate: string
  ): Promise<{
    intelligence: any;
    strategy: any;
    execution: any;
  }> {
    logger.info(`Starting outreach orchestration workflow for lead: ${lead.name} (${lead.companyName})`);

    // Move 1: Intelligence Engine
    const intelligence = await geminiService.analyzeLeadIntelligence(lead, sender);

    // Move 2: Strategy Engine
    const strategy = await geminiService.analyzeOutreachStrategy(intelligence);

    // If strategy determines NOT to send, abort Move 3
    if (strategy.status === "DO_NOT_SEND") {
      logger.warn(`Strategy Engine flagged lead ${lead.name} as DO_NOT_SEND. Reason: ${strategy.reason}`);
      return {
        intelligence,
        strategy,
        execution: {
          subject: "",
          email: "",
          quality_check: {
            uses_pain_point: false,
            uses_service: false,
            uses_icp_logic: false,
            generic_content_detected: true
          },
          final_decision: "REJECTED",
          rejection_reason: strategy.reason || "Strategy engine rejection"
        }
      };
    }

    // Move 3: Execution Engine
    const execution = await geminiService.generateOutreachExecution(
      strategy,
      intelligence,
      lead,
      sender,
      subjectTemplate,
      bodyTemplate,
      intelligence.icp_score,
      intelligence.service_match_score
    );

    logger.info(`Completed outreach orchestration workflow for lead: ${lead.name}`);
    return {
      intelligence,
      strategy,
      execution
    };
  }
}

export const outreachWorkflow = new OutreachWorkflow();

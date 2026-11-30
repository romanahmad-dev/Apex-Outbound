import { Type } from "@google/genai";
import { logger } from "../config/logger.ts";
import { CompanyProfile, InboundEmail, Lead, ResearchEngineProfile, SignalIntelligenceProfile } from "../types/index.ts";
import {
  getGeminiClient,
  getEmbedding,
  getOutreachTierMeta,
  chunkText,
  MemoryVectorDB,
  cosineSimilarity,
} from "../utils/index.ts";
import {
  RESEARCH_PROMPT,
  INTELLIGENCE_PROMPT,
  STRATEGY_PROMPT,
  EXECUTION_PROMPT,
  CLASSIFICATION_PROMPT,
  INPUT_ANALYSIS_PROMPT,
  SIGNAL_INTELLIGENCE_PROMPT,
} from "../prompts/index.ts";

/**
 * Service handling all direct AI generation and NLP processing.
 * Devoid of any HTTP references (req, res, statuses).
 */
export class GeminiService {
  /**
   * Performs automated company research using search grounding or simulates it if API key is unconfigured.
   */
  async researchCompany(companyName: string, website: string, email?: string): Promise<CompanyProfile> {
    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using Simulated Research due to unconfigured GEMINI_API_KEY");
      await new Promise(resolve => setTimeout(resolve, 1500));

      const simulatedProfile = {
        company_name: companyName,
        website: website,
        verified_identity: {
          name_match: companyName.toLowerCase().length > 2,
          website_valid: website.includes(".")
        },
        business_profile: {
          industry: "Information Technology & Software Services",
          business_model: "B2B SaaS / Custom Enterprise Agency",
          products_services: [
            `${companyName} Core Automation Suite`,
            "Predictive Workflow Engines",
            "Enterprise System Integrators"
          ],
          target_customers: "Operations managers, technology officers, and scale-oriented businesses.",
          location: "United States (Remote-First)",
          company_size_signals: "Medium Scale (~50-200 employees)"
        },
        website_signals: {
          clarity: "clear" as const,
          digital_maturity: "high" as const,
          automation_level: "semi" as const,
          sales_model: "sales-led" as const
        },
        evidence: [
          {
            fact: `Identified company name match with website domain ${website}.`,
            evidence_type: "metadata_signal",
            source: "provided_data" as const
          },
          {
            fact: `Discovered focus in digital operations automation and client solutions matching ${companyName}.`,
            evidence_type: "website_text",
            source: "website" as const
          }
        ],
        business_summary: `Enabling automated business efficiency for ${companyName} customers through technology optimizations, custom systems alignment, and cloud scale integrations.`,
        missing_information: [
          "decision makers",
          "technology stack",
          "recent funding details"
        ],
        confidence_score: 85
      };

      return {
        companyName,
        website,
        valueProposition: simulatedProfile.business_summary,
        coreOfferings: simulatedProfile.business_profile.products_services,
        recentLaunchesOrNews: [`Product suite active`, `Expanding operational systems`],
        targetAudience: simulatedProfile.business_profile.target_customers,
        researchConfidence: "high",
        researchProfile: simulatedProfile
      };
    }

    try {
      const promptText = RESEARCH_PROMPT(companyName, website, email);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: [
              "company_name",
              "website",
              "verified_identity",
              "business_profile",
              "website_signals",
              "evidence",
              "business_summary",
              "missing_information",
              "confidence_score"
            ],
            properties: {
              company_name: { type: Type.STRING },
              website: { type: Type.STRING },
              verified_identity: {
                type: Type.OBJECT,
                required: ["name_match", "website_valid"],
                properties: {
                  name_match: { type: Type.BOOLEAN },
                  website_valid: { type: Type.BOOLEAN }
                }
              },
              business_profile: {
                type: Type.OBJECT,
                required: ["industry", "business_model", "products_services", "target_customers", "location", "company_size_signals"],
                properties: {
                  industry: { type: Type.STRING },
                  business_model: { type: Type.STRING },
                  products_services: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  target_customers: { type: Type.STRING },
                  location: { type: Type.STRING },
                  company_size_signals: { type: Type.STRING }
                }
              },
              website_signals: {
                type: Type.OBJECT,
                required: ["clarity", "digital_maturity", "automation_level", "sales_model"],
                properties: {
                  clarity: { type: Type.STRING },
                  digital_maturity: { type: Type.STRING },
                  automation_level: { type: Type.STRING },
                  sales_model: { type: Type.STRING }
                }
              },
              evidence: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["fact", "evidence_type", "source"],
                  properties: {
                    fact: { type: Type.STRING },
                    evidence_type: { type: Type.STRING },
                    source: { type: Type.STRING }
                  }
                }
              },
              business_summary: { type: Type.STRING },
              missing_information: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              confidence_score: { type: Type.INTEGER }
            }
          }
        }
      });

      const parsed: ResearchEngineProfile = JSON.parse(response.text || "{}");
      const score = parsed.confidence_score ?? 80;
      const researchConfidence = score > 75 ? "high" : score > 40 ? "medium" : "low";

      return {
        companyName: parsed.company_name || companyName,
        website: parsed.website || website,
        valueProposition: parsed.business_summary || "Value proposition unavailable.",
        coreOfferings: parsed.business_profile?.products_services || ["Main platform suite"],
        recentLaunchesOrNews: parsed.evidence?.map(e => e.fact).slice(0, 3) || ["Operational developments"],
        targetAudience: parsed.business_profile?.target_customers || "Business operators",
        researchConfidence,
        researchProfile: parsed
      };
    } catch (error: any) {
      logger.error("Error during Gemini search research:", error);
      return {
        companyName,
        website,
        valueProposition: `Professional services provider specializing in ${companyName} workflows.`,
        coreOfferings: [`Custom solution consulting`, "Efficiency accelerators"],
        recentLaunchesOrNews: ["Ongoing scaling efforts"],
        targetAudience: "Enterprise division decision makers",
        researchConfidence: "low"
      };
    }
  }

  /**
   * Move 1: AI Business Development Intelligence Engine
   */
  async analyzeLeadIntelligence(
    lead: Lead,
    sender: {
      name: string;
      role: string;
      company: string;
      productOffering: string;
      valueProp: string;
      icp?: string;
      servicesDoc?: string;
    }
  ): Promise<any> {
    if (!sender.servicesDoc || sender.servicesDoc.trim() === "") {
      return {
        best_value_angle: "Efficiency improvement",
        intelligence_summary: "RAG_ERROR: NO SERVICE PROFILE LOADED",
        error: "RAG_ERROR: NO SERVICE PROFILE LOADED"
      };
    }

    const servicesDoc = sender.servicesDoc;
    const chunks = chunkText(servicesDoc, 600);
    if (chunks.length === 0) {
      return {
        best_value_angle: "Efficiency improvement",
        intelligence_summary: "RAG_ERROR: NO SERVICE PROFILE LOADED",
        error: "RAG_ERROR: NO SERVICE PROFILE LOADED"
      };
    }

    // Generate embeddings and similarity scores
    const leadStr = `Lead Name: ${lead.name}. Role: ${lead.role}. Company: ${lead.companyName}. Industry: ${lead.industry || "Not specified"}. Business Description / Value Proposition: ${lead.companyProfile?.valueProposition || "None"}. Target Audience: ${lead.companyProfile?.targetAudience || "None"}.`;
    const leadEmbedding = await getEmbedding(leadStr);

    const icpStr = sender.icp || "No specific ICP profile uploaded.";
    const icpEmbedding = await getEmbedding(icpStr);

    const vectorDb = new MemoryVectorDB();
    const limitedChunks = chunks.slice(0, 15);
    for (const chunk of limitedChunks) {
      const chunkEmbedding = await getEmbedding(chunk);
      vectorDb.addDocument(chunk, chunkEmbedding);
    }

    const queryResults = vectorDb.query(leadEmbedding, 3);
    if (queryResults.length === 0) {
      return {
        best_value_angle: "Efficiency improvement",
        intelligence_summary: "NO_SERVICE_ALIGNMENT_FOUND",
        error: "NO_SERVICE_ALIGNMENT_FOUND"
      };
    }

    const retrievedChunks = queryResults.map(res => res.doc.text);

    // ICP Scoring calculation
    const icpSimilarity = cosineSimilarity(leadEmbedding, icpEmbedding);
    const baseSimilarityContribution = Math.round(Math.max(0, icpSimilarity) * 40);

    let businessRuleScore = 0;
    const leadIndustry = (lead.industry || "").toLowerCase();
    const icpText = (sender.icp || "").toLowerCase();
    let industryMatched = false;
    if (leadIndustry && icpText) {
      const industryKeywords = leadIndustry.split(/[\s,]+/);
      industryMatched = industryKeywords.some(kw => kw.length > 2 && icpText.includes(kw));
    }
    if (industryMatched) businessRuleScore += 30;

    const leadRole = (lead.role || "").toLowerCase();
    const decisionMakerKeywords = ["ceo", "founder", "director", "vp", "manager", "head", "cto", "cio", "lead", "chief", "president", "owner", "partner"];
    const roleRelevant = decisionMakerKeywords.some(kw => leadRole.includes(kw));
    if (roleRelevant) businessRuleScore += 20;

    const targetAudience = (lead.companyProfile?.targetAudience || "").toLowerCase();
    const companySizeMatched = targetAudience.includes("enterprise") || targetAudience.includes("business") || targetAudience.includes("executive") || targetAudience.includes("team") || lead.companyName.length > 0;
    if (companySizeMatched) businessRuleScore += 20;

    const news = lead.companyProfile?.recentLaunchesOrNews || [];
    const newsText = news.join(" ").toLowerCase();
    const intentKeywords = ["launch", "fund", "partner", "expand", "hir", "grow", "capital", "series", "acquir", "rais", "tech", "cloud"];
    const intentSignaled = intentKeywords.some(kw => newsText.includes(kw));
    if (intentSignaled) businessRuleScore += 30;

    const icpScore = Math.min(100, Math.max(0, baseSimilarityContribution + businessRuleScore));

    // Service alignment weighting
    let weightedSum = 0;
    let weightTotal = 0;
    const weights = [0.5, 0.3, 0.2];
    queryResults.forEach((res, index) => {
      const w = weights[index] || 0.1;
      weightedSum += res.score * w;
      weightTotal += w;
    });
    const serviceScore = weightTotal > 0 ? Math.round(Math.min(100, Math.max(0, (weightedSum / weightTotal) * 100))) : 0;

    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using Simulated Intelligence Engine (fallback)");
      const companyProfile = lead.companyProfile || { coreOfferings: [] };
      const coreOffer = companyProfile.coreOfferings?.[0] || "operations";

      return {
        lead: {
          name: lead.name,
          role: lead.role,
          company: lead.companyName
        },
        pain_points: [
          `Operational inefficiencies and latency bottlenecks in managing ${coreOffer}`,
          "Manual data-sync processes creating severe performance bottlenecks",
          "Lack of custom scaling automation for handling heavy peak workloads"
        ],
        icp_score: icpScore,
        service_match_score: serviceScore,
        service_profile_used: retrievedChunks,
        alignment_map: [
          {
            pain_point: `Operational inefficiencies and latency bottlenecks in managing ${coreOffer}`,
            service: sender.productOffering || "Performance Automation APIs",
            impact: "Eliminates connection handshake latency, reducing end-user delays by 35%."
          },
          {
            pain_point: "Manual data-sync processes creating severe performance bottlenecks",
            service: "Real-time sync automation middleware",
            impact: "Automates complex sync steps, cutting staff overhead and sync failures."
          },
          {
            pain_point: "Lack of custom scaling automation for handling heavy peak workloads",
            service: "Autonomous elastic scaling engine",
            impact: "Prevents downtime during peak traffic surges through proactive resource allocation."
          }
        ],
        best_value_angle: "Efficiency improvement",
        intelligence_summary: `${lead.companyName} is struggling with performance overhead, high server latency, and manual workflows when managing ${coreOffer}. They need an automated, robust software wrapper. Our services described in the Service Profile match perfectly, allowing them to optimize operations, slash manual bottlenecks, and scale efficiently.`
      };
    }

    try {
      const promptText = INTELLIGENCE_PROMPT(icpScore, serviceScore, retrievedChunks, lead, sender);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: ["pain_points", "alignment_map", "best_value_angle", "intelligence_summary"],
            properties: {
              pain_points: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              alignment_map: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["pain_point", "service", "impact"],
                  properties: {
                    pain_point: { type: Type.STRING },
                    service: { type: Type.STRING },
                    impact: { type: Type.STRING }
                  }
                }
              },
              best_value_angle: { type: Type.STRING },
              intelligence_summary: { type: Type.STRING }
            }
          }
        }
      });

      const parsed = JSON.parse(response.text?.trim() || "{}");
      return {
        lead: {
          name: lead.name,
          role: lead.role,
          company: lead.companyName
        },
        pain_points: parsed.pain_points || [],
        icp_score: icpScore,
        service_match_score: serviceScore,
        service_profile_used: retrievedChunks,
        alignment_map: parsed.alignment_map || [],
        best_value_angle: parsed.best_value_angle || "Efficiency improvement",
        intelligence_summary: parsed.intelligence_summary || "Aligned."
      };
    } catch (err: any) {
      logger.error("Error in analyzeLeadIntelligence via Gemini:", err);
      return {
        best_value_angle: "Efficiency improvement",
        intelligence_summary: "NO_SERVICE_ALIGNMENT_FOUND",
        error: "NO_SERVICE_ALIGNMENT_FOUND"
      };
    }
  }

  /**
   * Move 2: AI Business Development Strategy Engine
   */
  async analyzeOutreachStrategy(intelligence: any): Promise<any> {
    const icpScore = intelligence.icp_score ?? 0;
    const matchScore = intelligence.service_match_score ?? 0;

    if (intelligence.error || !intelligence.pain_points || intelligence.pain_points.length === 0) {
      return {
        status: "DO_NOT_SEND",
        reason: "Insufficient alignment data"
      };
    }

    if (icpScore < 20 || matchScore < 20) {
      return {
        status: "DO_NOT_SEND",
        reason: "Low ICP or Service alignment"
      };
    }

    const ai = getGeminiClient();
    const meta = getOutreachTierMeta(icpScore, matchScore);

    if (!ai) {
      logger.info("Using Simulated Outreach Strategy Engine (fallback)");
      const primaryPain = intelligence.pain_points?.[0] || "Operational inefficiencies and scaling latency issues";
      const primaryService = intelligence.alignment_map?.[0]?.service || "Performance Automation APIs";

      return {
        status: "READY",
        selected_pain_point: primaryPain,
        selected_service: primaryService,
        positioning_strategy: `We position our ${primaryService} not as a technical tool, but as a direct business outcome safeguard that resolves ${primaryPain}.`,
        personalization_strategy: {
          hook_angle: "Focus on their operational scale as a competitive advantage that can be optimized.",
          credibility_hook: "Leveraging proven outcomes from similar high-throughput technical profiles.",
          tone: "consultative"
        },
        objection_handling: [
          "Objection: Already have an internal solution. Response: Frame our integration as a localized booster rather than an all-or-nothing replacement."
        ],
        cta_strategy: "Soft consultative conversation: Propose sharing a short diagnostic walkthrough of latency hotspots.",
        email_blueprint: {
          structure: ["opening", "pain_point", "solution_mapping", "value_proposition", "cta"]
        }
      };
    }

    try {
      const promptText = STRATEGY_PROMPT(intelligence, icpScore, matchScore, meta);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: ["status"],
            properties: {
              status: { type: Type.STRING },
              selected_pain_point: { type: Type.STRING },
              selected_service: { type: Type.STRING },
              positioning_strategy: { type: Type.STRING },
              personalization_strategy: {
                type: Type.OBJECT,
                required: ["hook_angle", "credibility_hook", "tone"],
                properties: {
                  hook_angle: { type: Type.STRING },
                  credibility_hook: { type: Type.STRING },
                  tone: { type: Type.STRING }
                }
              },
              objection_handling: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              cta_strategy: { type: Type.STRING },
              email_blueprint: {
                type: Type.OBJECT,
                required: ["structure"],
                properties: {
                  structure: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                }
              },
              reason: { type: Type.STRING, nullable: true }
            }
          }
        }
      });

      const text = response.text?.trim() || "{}";
      return JSON.parse(text);
    } catch (err: any) {
      logger.error("Error in analyzeOutreachStrategy via Gemini:", err);
      return {
        status: "DO_NOT_SEND",
        reason: "Insufficient alignment data"
      };
    }
  }

  /**
   * Move 3: AI Cold Outreach Execution Engine
   */
  async generateOutreachExecution(
    strategy: any,
    intelligence: any,
    lead: Lead,
    sender: any,
    subjectTemplate: string,
    bodyTemplate: string,
    icpScore: number = 0,
    serviceScore: number = 0
  ): Promise<any> {
    const selectedPain = strategy.selected_pain_point;
    const selectedService = strategy.selected_service;
    const positioning = strategy.positioning_strategy;
    const personalization = strategy.personalization_strategy;
    const valueAngle = intelligence.best_value_angle;
    const meta = getOutreachTierMeta(icpScore, serviceScore);

    if (!selectedPain || !selectedService || !positioning || !personalization || !valueAngle) {
      return {
        subject: "",
        email: "",
        quality_check: {
          uses_pain_point: false,
          uses_service: false,
          uses_icp_logic: false,
          generic_content_detected: true
        },
        final_decision: "REJECTED",
        rejection_reason: "DO NOT SEND - INSUFFICIENT STRATEGY CONTEXT"
      };
    }

    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using Simulated Cold Outreach Execution (fallback)");
      const subject = `question about ${lead.companyName}'s latency`;
      const email = `${lead.name ? lead.name.split(" ")[0] : "Hi"},\n\nI noticed ${lead.companyName}'s focus on mitigating ${selectedPain}.\n\nAt ${sender.company}, we streamline these bottlenecks using our ${selectedService} to drive outcome-focused ${valueAngle}.\n\nWould you have 10 minutes next Tuesday at 2 PM EST for a quick, consultative discussion to share these insights with your team?\n\nBest,\n${sender.name}`;

      return {
        subject,
        email,
        quality_check: {
          uses_pain_point: true,
          uses_service: true,
          uses_icp_logic: true,
          generic_content_detected: false
        },
        final_decision: "APPROVED",
        rejection_reason: ""
      };
    }

    try {
      const promptText = EXECUTION_PROMPT(
        meta,
        selectedPain,
        selectedService,
        positioning,
        personalization,
        strategy,
        valueAngle,
        intelligence,
        lead,
        sender
      );

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: ["subject", "email", "quality_check", "final_decision", "rejection_reason"],
            properties: {
              subject: { type: Type.STRING },
              email: { type: Type.STRING },
              quality_check: {
                type: Type.OBJECT,
                required: ["uses_pain_point", "uses_service", "uses_icp_logic", "generic_content_detected"],
                properties: {
                  uses_pain_point: { type: Type.BOOLEAN },
                  uses_service: { type: Type.BOOLEAN },
                  uses_icp_logic: { type: Type.BOOLEAN },
                  generic_content_detected: { type: Type.BOOLEAN }
                }
              },
              final_decision: { type: Type.STRING },
              rejection_reason: { type: Type.STRING }
            }
          }
        }
      });

      return JSON.parse(response.text?.trim() || "{}");
    } catch (err: any) {
      logger.error("Error inside AI Cold Outreach Execution Engine:", err);
      return {
        subject: "",
        email: "",
        quality_check: {
          uses_pain_point: false,
          uses_service: false,
          uses_icp_logic: false,
          generic_content_detected: true
        },
        final_decision: "REJECTED",
        rejection_reason: "Failsafe execution parsing errors."
      };
    }
  }

  /**
   * Classifies incoming response emails sentiment.
   */
  async classifyInboundEmail(senderName: string, senderEmail: string, subject: string, body: string): Promise<any> {
    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using Simulated Classification (fallback)");
      const textLower = body.toLowerCase() + " " + subject.toLowerCase();
      let sentiment: InboundEmail["sentiment"] = "Unknown";
      let details: any = {};

      if (textLower.includes("remove") || textLower.includes("unsubscribe") || textLower.includes("stop emailing")) {
        sentiment = "Unsubscribe";
        details.objection = "Unsubscribe request";
      } else if (textLower.includes("interested") || textLower.includes("let's talk") || textLower.includes("chat") || textLower.includes("calendar") || textLower.includes("invite") || textLower.includes("schedule")) {
        sentiment = "Interested";
        details.meetingTime = "Suggested meeting times based on response";
      } else if (textLower.includes("not the right person") || textLower.includes("reach out to") || textLower.includes("contact")) {
        sentiment = "Not Interested";
        details.alternativeContact = "See if alternative contact was found";
      } else if (textLower.includes("out of office") || textLower.includes("ooo") || textLower.includes("unavailability")) {
        sentiment = "Out of Office";
      } else {
        sentiment = "Not Interested";
      }

      return {
        sentiment,
        extractedDetails: {
          meetingTime: details.meetingTime,
          objection: details.objection,
          alternativeContact: details.alternativeContact,
          confidence: 0.8
        }
      };
    }

    try {
      const promptText = CLASSIFICATION_PROMPT(senderName, senderEmail, subject, body);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: ["sentiment", "meetingTime", "objection", "alternativeContact", "confidence"],
            properties: {
              sentiment: { type: Type.STRING },
              meetingTime: { type: Type.STRING, nullable: true },
              objection: { type: Type.STRING, nullable: true },
              alternativeContact: { type: Type.STRING, nullable: true },
              confidence: { type: Type.NUMBER }
            }
          }
        }
      });

      const parsed = JSON.parse(response.text || "{}");
      return {
        sentiment: parsed.sentiment,
        extractedDetails: {
          meetingTime: parsed.meetingTime || undefined,
          objection: parsed.objection || undefined,
          alternativeContact: parsed.alternativeContact || undefined,
          confidence: parsed.confidence || 0.9
        }
      };
    } catch (err: any) {
      logger.error("Error classifying email:", err);
      return {
        sentiment: "Unknown",
        extractedDetails: {
          confidence: 0.5
        }
      };
    }
  }

  /**
   * Modules 1 Schema analyzer for raw files/CSV lists.
   */
  async analyzeInputData(rawDataString: string): Promise<any> {
    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using simulated analyzer for Input Intelligence Engine.");
      const lines = rawDataString.split("\n").map(l => l.trim()).filter(Boolean);
      const headers = lines[0] ? lines[0].split(",").map(h => h.replace(/"/g, "").trim()) : [];
      const rowsCount = Math.max(0, lines.length - 1);

      const normalized: any = {
        company_name: null,
        website: null,
        email: null,
        phone: null,
        country: null,
        linkedin: null,
        contact_person: null
      };

      headers.forEach(h => {
        const low = h.toLowerCase();
        if (low.includes("company") || low.includes("business") || low.includes("organization") || low.includes("firm")) {
          normalized.company_name = h;
        } else if (low.includes("website") || low.includes("url") || low.includes("domain") || low.includes("site")) {
          normalized.website = h;
        } else if (low.includes("email") || low.includes("mail") || low === "contact") {
          normalized.email = h;
        } else if (low.includes("phone") || low.includes("mobile") || low.includes("tel")) {
          normalized.phone = h;
        } else if (low.includes("country") || low.includes("location") || low.includes("region")) {
          normalized.country = h;
        } else if (low.includes("linkedin")) {
          normalized.linkedin = h;
        } else if (low.includes("name") || low.includes("person") || low.includes("contact name") || low.includes("prospect")) {
          if (!normalized.company_name || !h.toLowerCase().includes("company")) {
            normalized.contact_person = h;
          }
        }
      });

      const duplicate_columns_detected: string[] = [];
      const seen = new Set<string>();
      headers.forEach(h => {
        const low = h.toLowerCase();
        let key = "";
        if (low.includes("company") || low.includes("business") || low.includes("organization")) key = "company";
        else if (low.includes("website") || low.includes("url") || low.includes("domain") || low.includes("site")) key = "website";
        else if (low.includes("email") || low.includes("mail")) key = "email";

        if (key) {
          if (seen.has(key)) {
            duplicate_columns_detected.push(h);
          } else {
            seen.add(key);
          }
        }
      });

      const row_status = [];
      let valid_rows = 0;
      let invalid_rows = 0;

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(",");
        const hasCompany = normalized.company_name ? !!row[headers.indexOf(normalized.company_name)] : false;
        const hasWebsite = normalized.website ? !!row[headers.indexOf(normalized.website)] : false;
        const hasEmail = normalized.email ? !!row[headers.indexOf(normalized.email)] : false;

        let status: "valid" | "incomplete" | "invalid" = "valid";
        if (!hasCompany && !hasWebsite && !hasEmail) {
          status = "invalid";
          invalid_rows++;
        } else if (!hasCompany || (!hasWebsite && !hasEmail)) {
          status = "incomplete";
          valid_rows++;
        } else {
          valid_rows++;
        }

        row_status.push({ row_id: i, status });
      }

      const completeness_score = rowsCount > 0 ? Math.round((valid_rows / rowsCount) * 100) : 100;
      const research_ready = !!((normalized.company_name || normalized.website) && (valid_rows > 0));

      const missing_fields_global = [];
      if (!normalized.phone) missing_fields_global.push("phone");
      if (!normalized.linkedin) missing_fields_global.push("linkedin");
      if (!normalized.country) missing_fields_global.push("country");
      missing_fields_global.push("industry", "employees", "services", "products", "technology stack");

      return {
        dataset_summary: {
          total_rows: rowsCount,
          valid_rows,
          invalid_rows,
          duplicate_columns_detected
        },
        normalized_schema: normalized,
        data_quality: {
          completeness_score,
          missing_fields_global
        },
        row_status,
        research_ready,
        confidence: 95
      };
    }

    try {
      const promptText = INPUT_ANALYSIS_PROMPT(rawDataString);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: [
              "dataset_summary",
              "normalized_schema",
              "data_quality",
              "row_status",
              "research_ready",
              "confidence"
            ],
            properties: {
              dataset_summary: {
                type: Type.OBJECT,
                required: ["total_rows", "valid_rows", "invalid_rows", "duplicate_columns_detected"],
                properties: {
                  total_rows: { type: Type.INTEGER },
                  valid_rows: { type: Type.INTEGER },
                  invalid_rows: { type: Type.INTEGER },
                  duplicate_columns_detected: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                }
              },
              normalized_schema: {
                type: Type.OBJECT,
                properties: {
                  company_name: { type: Type.STRING, nullable: true },
                  website: { type: Type.STRING, nullable: true },
                  email: { type: Type.STRING, nullable: true },
                  phone: { type: Type.STRING, nullable: true },
                  country: { type: Type.STRING, nullable: true },
                  linkedin: { type: Type.STRING, nullable: true },
                  contact_person: { type: Type.STRING, nullable: true }
                }
              },
              data_quality: {
                type: Type.OBJECT,
                required: ["completeness_score", "missing_fields_global"],
                properties: {
                  completeness_score: { type: Type.INTEGER },
                  missing_fields_global: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                }
              },
              row_status: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["row_id", "status"],
                  properties: {
                    row_id: { type: Type.INTEGER },
                    status: { type: Type.STRING }
                  }
                }
              },
              research_ready: { type: Type.BOOLEAN },
              confidence: { type: Type.INTEGER }
            }
          }
        }
      });

      return JSON.parse(response.text || "{}");
    } catch (error: any) {
      logger.error("Error in Input Intelligence Engine:", error);
      return {
        dataset_summary: {
          total_rows: 0,
          valid_rows: 0,
          invalid_rows: 0,
          duplicate_columns_detected: []
        },
        normalized_schema: {
          company_name: null,
          website: null,
          email: null,
          phone: null,
          country: null,
          linkedin: null,
          contact_person: null
        },
        data_quality: {
          completeness_score: 0,
          missing_fields_global: ["company_name", "website", "email"]
        },
        row_status: [],
        research_ready: false,
        confidence: 0
      };
    }
  }

  /**
   * Module 3: Evidence & Signal Intelligence Engine
   */
  async analyzeEvidenceAndSignals(researchProfile: ResearchEngineProfile): Promise<SignalIntelligenceProfile> {
    const ai = getGeminiClient();

    if (!ai) {
      logger.info("Using simulated Signal Intelligence Engine.");
      await new Promise(resolve => setTimeout(resolve, 1000));

      return {
        company_name: researchProfile.company_name,
        verified_signals: [
          {
            signal: `Structured business operations matched with profile ${researchProfile.company_name}`,
            strength: "strong",
            evidence_reference: "verified_identity"
          },
          {
            signal: "Active online digital footprint detected via domain structures",
            strength: "medium",
            evidence_reference: "website_valid"
          }
        ],
        business_intelligence: {
          customer_journey: "assisted",
          service_complexity: "moderate",
          sales_dependency: "high",
          digital_maturity: "medium"
        },
        inferred_signals: [
          {
            hypothesis: "Active sales support pipeline required",
            confidence: 75,
            supporting_signal: "digital marketing channels alignment"
          }
        ],
        opportunity_hypotheses: [
          {
            opportunity: "Lead qualification workflow enhancement potential",
            confidence: 80,
            reason: "Manual outreach process indicators present on core service channels"
          }
        ],
        insight_summary: {
          key_signals: [
            "Grounded business name match validated",
            "Explicit service products catalog detected"
          ],
          key_inferences: [
            "Moderate customer engagement overhead predicted"
          ],
          top_opportunities: [
            "Workflow integration and optimization consultation opportunity"
          ]
        },
        confidence_score: 85
      };
    }

    try {
      const promptText = SIGNAL_INTELLIGENCE_PROMPT(researchProfile);
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: [
              "company_name",
              "verified_signals",
              "business_intelligence",
              "inferred_signals",
              "opportunity_hypotheses",
              "insight_summary",
              "confidence_score"
            ],
            properties: {
              company_name: { type: Type.STRING },
              verified_signals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["signal", "strength", "evidence_reference"],
                  properties: {
                    signal: { type: Type.STRING },
                    strength: { type: Type.STRING },
                    evidence_reference: { type: Type.STRING }
                  }
                }
              },
              business_intelligence: {
                type: Type.OBJECT,
                required: ["customer_journey", "service_complexity", "sales_dependency", "digital_maturity"],
                properties: {
                  customer_journey: { type: Type.STRING },
                  service_complexity: { type: Type.STRING },
                  sales_dependency: { type: Type.STRING },
                  digital_maturity: { type: Type.STRING }
                }
              },
              inferred_signals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["hypothesis", "confidence", "supporting_signal"],
                  properties: {
                    hypothesis: { type: Type.STRING },
                    confidence: { type: Type.INTEGER },
                    supporting_signal: { type: Type.STRING }
                  }
                }
              },
              opportunity_hypotheses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["opportunity", "confidence", "reason"],
                  properties: {
                    opportunity: { type: Type.STRING },
                    confidence: { type: Type.INTEGER },
                    reason: { type: Type.STRING }
                  }
                }
              },
              insight_summary: {
                type: Type.OBJECT,
                required: ["key_signals", "key_inferences", "top_opportunities"],
                properties: {
                  key_signals: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  key_inferences: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  top_opportunities: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                }
              },
              confidence_score: { type: Type.INTEGER }
            }
          }
        }
      });

      return JSON.parse(response.text || "{}");
    } catch (error: any) {
      logger.error("Error in Evidence & Signal Intelligence Engine:", error);
      return {
        company_name: researchProfile.company_name,
        verified_signals: [],
        business_intelligence: {
          customer_journey: "unknown",
          service_complexity: "unknown",
          sales_dependency: "unknown",
          digital_maturity: "unknown"
        },
        inferred_signals: [],
        opportunity_hypotheses: [],
        insight_summary: {
          key_signals: [],
          key_inferences: [],
          top_opportunities: []
        },
        confidence_score: 0
      };
    }
  }
}

export const geminiService = new GeminiService();

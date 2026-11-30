export interface ResearchEngineProfile {
  company_name: string;
  website: string;
  verified_identity: {
    name_match: boolean;
    website_valid: boolean;
  };
  business_profile: {
    industry: string;
    business_model: string;
    products_services: string[];
    target_customers: string;
    location: string;
    company_size_signals: string;
  };
  website_signals: {
    clarity: "clear" | "unclear" | "unknown";
    digital_maturity: "low" | "medium" | "high" | "unknown";
    automation_level: "manual" | "semi" | "advanced" | "unknown";
    sales_model: "self-serve" | "sales-led" | "hybrid" | "unknown";
  };
  evidence: {
    fact: string;
    evidence_type: string;
    source: "website" | "provided_data";
  }[];
  business_summary: string;
  missing_information: string[];
  confidence_score: number;
}

export interface SignalIntelligenceProfile {
  company_name: string;
  verified_signals: {
    signal: string;
    strength: "strong" | "medium" | "weak";
    evidence_reference: string;
  }[];
  business_intelligence: {
    customer_journey: "self-serve" | "assisted" | "enterprise" | "unknown";
    service_complexity: "simple" | "moderate" | "complex" | "unknown";
    sales_dependency: "low" | "medium" | "high" | "unknown";
    digital_maturity: "low" | "medium" | "high" | "unknown";
  };
  inferred_signals: {
    hypothesis: string;
    confidence: number;
    supporting_signal: string;
  }[];
  opportunity_hypotheses: {
    opportunity: string;
    confidence: number;
    reason: string;
  }[];
  insight_summary: {
    key_signals: string[];
    key_inferences: string[];
    top_opportunities: string[];
  };
  confidence_score: number;
}

export interface CompanyProfile {
  companyName: string;
  website: string;
  valueProposition: string;
  coreOfferings: string[];
  recentLaunchesOrNews: string[];
  targetAudience: string;
  researchConfidence?: "low" | "medium" | "high";
  researchProfile?: ResearchEngineProfile;
  signalProfile?: SignalIntelligenceProfile;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  companyName: string;
  website: string;
  role: string;
  status: 'New' | 'Researching' | 'Researched' | 'Drafting' | 'Drafted' | 'Sent' | 'Replied';
  companyProfile?: CompanyProfile;
  linkedInSummary?: string;
  outreachDrafts?: { [stepId: string]: EmailDraft };
  sentAt?: string;
  followupStatus?: string;
  industry?: string;
}

export interface EmailDraft {
  id: string;
  stepId: string;
  subject: string;
  body: string;
  approved: boolean;
  scoreExplanation?: string;
  ragDebug?: {
    painPointsDetected: string[];
    retrievedChunks: string[];
    selectedServiceMatch: string;
    icpMatchScore: number;
    alignmentScore: number;
    tokensUsed: number;
    finalContext: string;
    strategyStatus?: string;
    selectedPainPoint?: string;
    selectedService?: string;
    positioningStrategy?: string;
    ctaStrategy?: string;
    objectionHandling?: string[];
    executionDecision?: string;
    qualityCheck?: {
      usesPainPoint: boolean;
      usesService: boolean;
      usesIcpLogic: boolean;
      genericContentDetected: boolean;
    };
    rejectionReason?: string;
    // Outreach Tiering & Campaign Dashboard metrics
    icpTier?: string;
    serviceTier?: string;
    outreachStrategy?: string;
    confidenceLevel?: string;
    sendRecommendation?: string;
    leadQuality?: string;
    recommendedEmailStyle?: string;
    expectedPersonalizationLevel?: string;
    suggestedCta?: string;
    businessConfidence?: string;
  };
}

export interface CampaignStep {
  id: string;
  day: number;
  subjectTemplate: string;
  bodyTemplate: string;
  type: 'email' | 'linkedin';
}

export interface Campaign {
  id: string;
  name: string;
  status: 'Draft' | 'Active' | 'Paused' | 'Archived';
  steps: CampaignStep[];
  leadsCount: number;
  activeLeadsCount: number;
  createdAt: string;
}

export interface InboundEmail {
  id: string;
  leadId?: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  body: string;
  receivedAt: string;
  sentiment: 'Interested' | 'Not Interested' | 'Unsubscribe' | 'Out of Office' | 'Unknown';
  extractedDetails?: {
    meetingTime?: string;
    objection?: string;
    alternativeContact?: string;
    confidence: number;
  };
}

export interface EmailLog {
  id: string;
  leadId: string;
  leadName: string;
  leadEmail: string;
  stepId: string;
  subject: string;
  body: string;
  sentAt: string;
  status: 'Sent' | 'Opened' | 'Clicked' | 'Replied' | 'Bounced';
  deliveryResponse?: string;
  bounceReason?: string;
}

export interface AppDatabase {
  leads: Lead[];
  campaigns: Campaign[];
  inboundEmails: InboundEmail[];
  emailLogs: EmailLog[];
  settings: {
    senderName: string;
    senderEmail: string;
    senderCompany: string;
    senderRole: string;
    senderProductOffering: string;
    senderValueProp: string;
    googleOAuthConnected: boolean;
    outlookOAuthConnected: boolean;
    senderICP?: string;
    senderServicesDoc?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPass?: string;
    smtpSecure?: boolean;
    emailProvider?: 'smtp' | 'none';
  };
  lastModified?: number;
}

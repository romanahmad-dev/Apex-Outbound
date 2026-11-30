import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.ts";
import { logger } from "../config/logger.ts";

/**
 * Lazy loads the GoogleGenAI instance using centralized config env variable.
 */
let geminiClientInstance: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === "MY_GEMINI_API_KEY") {
    logger.warn("GEMINI_API_KEY is not configured or left as default.");
    return null;
  }
  if (!geminiClientInstance) {
    geminiClientInstance = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return geminiClientInstance;
}

/**
 * Metadata tier calculation based on ICP and service alignment scores.
 */
export interface OutreachTierMeta {
  icpTier: string;
  serviceTier: string;
  outreachStrategy: string;
  confidenceLevel: string;
  sendRecommendation: string;
  leadQuality: string;
  recommendedEmailStyle: string;
  expectedPersonalizationLevel: string;
  suggestedCta: string;
  businessConfidence: string;
}

export function getOutreachTierMeta(icpScore: number, serviceScore: number): OutreachTierMeta {
  let icpTier = "";
  let sendRecommendation = "";
  let confidenceLevel = "";
  let recommendedEmailStyle = "";
  let expectedPersonalizationLevel = "";
  let suggestedCta = "";
  let businessConfidence = "";
  let leadQuality = "";

  if (icpScore < 20) {
    icpTier = "Tier 1: Poor Fit";
    leadQuality = "Low";
    sendRecommendation = "Do Not Send";
    confidenceLevel = "Low";
    recommendedEmailStyle = "None";
    expectedPersonalizationLevel = "None";
    suggestedCta = "None";
    businessConfidence = "Low";
  } else if (icpScore < 40) {
    icpTier = "Tier 2: Exploratory";
    leadQuality = "Exploratory";
    sendRecommendation = "Requires Manual Review";
    confidenceLevel = "Moderate";
    recommendedEmailStyle = "Educational / Curiosity-driven";
    expectedPersonalizationLevel = "Low (High-level business outcomes)";
    suggestedCta = "Soft educational check-in / question";
    businessConfidence = "Moderate";
  } else if (icpScore < 60) {
    icpTier = "Tier 3: Potential Opportunity";
    leadQuality = "Medium";
    sendRecommendation = "Recommended (Consultative)";
    confidenceLevel = "Medium";
    recommendedEmailStyle = "Consultative Discovery";
    expectedPersonalizationLevel = "Medium (Industry/role signals)";
    suggestedCta = "Exploratory discovery question";
    businessConfidence = "Medium";
  } else if (icpScore < 80) {
    icpTier = "Tier 4: High Potential";
    leadQuality = "Strong";
    sendRecommendation = "Highly Recommended (Solution-Focused)";
    confidenceLevel = "High";
    recommendedEmailStyle = "Solution-focused Personalization";
    expectedPersonalizationLevel = "High (Direct operational gap alignment)";
    suggestedCta = "Concrete meeting proposal or walkthrough offer";
    businessConfidence = "High";
  } else {
    icpTier = "Tier 5: Ideal Prospect";
    leadQuality = "Ideal";
    sendRecommendation = "Fully Recommended (Executive Proposal)";
    confidenceLevel = "Excellent";
    recommendedEmailStyle = "Executive Business Proposal";
    expectedPersonalizationLevel = "Deep (Multi-objective RAG alignment)";
    suggestedCta = "Executive proposal sync invitation";
    businessConfidence = "Very High";
  }

  let serviceTier = "";
  if (serviceScore < 20) {
    serviceTier = "No Alignment";
  } else if (serviceScore < 40) {
    serviceTier = "Weak Alignment";
  } else if (serviceScore < 60) {
    serviceTier = "Moderate Alignment";
  } else if (serviceScore < 80) {
    serviceTier = "Strong Alignment";
  } else {
    serviceTier = "Excellent Alignment";
  }

  let outreachStrategy = "";
  if (icpScore < 20) {
    outreachStrategy = "None (Disqualified)";
  } else if (icpScore < 40) {
    outreachStrategy = "Educational introduction / Awareness";
  } else if (icpScore < 60) {
    outreachStrategy = "Consultative discovery email";
  } else if (icpScore < 80) {
    outreachStrategy = "Solution-focused personalization";
  } else {
    outreachStrategy = "Executive business proposal";
  }

  return {
    icpTier,
    serviceTier,
    outreachStrategy,
    confidenceLevel,
    sendRecommendation,
    leadQuality,
    recommendedEmailStyle,
    expectedPersonalizationLevel,
    suggestedCta,
    businessConfidence
  };
}

/**
 * Splitting text block into manageable chunks for local vector db embedding.
 */
export function chunkText(text: string, maxCharLength: number = 600): string[] {
  if (!text) return [];
  const paragraphs = text.split(/\n\s*\n/);
  const chunks: string[] = [];
  let currentChunk = "";
  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    if ((currentChunk + "\n\n" + trimmed).length > maxCharLength) {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = trimmed;
    } else {
      currentChunk = currentChunk ? currentChunk + "\n\n" + trimmed : trimmed;
    }
  }
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  if (chunks.length === 0 && text.trim().length > 0) {
    chunks.push(text.trim());
  }
  return chunks;
}

/**
 * Calculates cosine similarity between vector space coordinates.
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Fetch embeddings utilizing Google GenAI SDK. Falls back deterministically.
 */
export async function getEmbedding(text: string): Promise<number[]> {
  const ai = getGeminiClient();
  if (!ai) {
    const mockVec = [];
    for (let i = 0; i < 768; i++) {
      let hash = 0;
      for (let j = 0; j < text.length; j++) {
        hash = text.charCodeAt(j) + ((hash << 5) - hash);
      }
      mockVec.push(Math.sin(hash + i));
    }
    const magnitude = Math.sqrt(mockVec.reduce((sum, val) => sum + val * val, 0));
    return mockVec.map(val => val / (magnitude || 1));
  }
  try {
    const response: any = await ai.models.embedContent({
      model: "text-embedding-004",
      contents: text
    });
    if (response?.embedding?.values) {
      return response.embedding.values;
    }
    if (response?.embeddings?.[0]?.values) {
      return response.embeddings[0].values;
    }
    throw new Error("Invalid embedding response format");
  } catch (err) {
    logger.error("Error generating real embedding via text-embedding-004:", err);
    const mockVec = [];
    for (let i = 0; i < 768; i++) {
      let hash = 0;
      for (let j = 0; j < text.length; j++) {
        hash = text.charCodeAt(j) + ((hash << 5) - hash);
      }
      mockVec.push(Math.sin(hash + i));
    }
    const magnitude = Math.sqrt(mockVec.reduce((sum, val) => sum + val * val, 0));
    return mockVec.map(val => val / (magnitude || 1));
  }
}

export interface VectorDoc {
  text: string;
  embedding: number[];
}

/**
 * In-memory high-speed similarity Vector Database.
 */
export class MemoryVectorDB {
  private docs: VectorDoc[] = [];

  addDocument(text: string, embedding: number[]) {
    this.docs.push({ text, embedding });
  }

  query(queryEmbedding: number[], k: number = 3): { doc: VectorDoc; score: number }[] {
    const results = this.docs.map(doc => {
      const score = cosineSimilarity(queryEmbedding, doc.embedding);
      return { doc, score };
    });
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, k);
  }
}

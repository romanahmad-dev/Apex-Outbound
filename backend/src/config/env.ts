import dotenv from "dotenv";

// Load environment variables
dotenv.config();

/**
 * Centrally managed typed environment configuration.
 * Reads environment variables once and exports a frozen, typed config object.
 */
export const env = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || "development",
};

Object.freeze(env);

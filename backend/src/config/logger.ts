/**
 * Centralized logging utility for standardized logging formats across the backend.
 * Provides timestamped logging functions with severity prefixes.
 */

function formatTimestamp(): string {
  return new Date().toISOString();
}

export const logger = {
  info(message: string, ...args: any[]) {
    console.log(`[INFO] [${formatTimestamp()}] ${message}`, ...args);
  },

  warn(message: string, ...args: any[]) {
    console.warn(`[WARN] [${formatTimestamp()}] ${message}`, ...args);
  },

  error(message: string, ...args: any[]) {
    console.error(`[ERROR] [${formatTimestamp()}] ${message}`, ...args);
  },

  debug(message: string, ...args: any[]) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[DEBUG] [${formatTimestamp()}] ${message}`, ...args);
    }
  }
};

Object.freeze(logger);

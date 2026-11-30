import { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger.ts";

/**
 * Standardized global error handler middleware.
 * Catches any synchronous or asynchronous exceptions thrown in controllers.
 */
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || "An unexpected server error occurred.";
  const code = err.code || "INTERNAL_SERVER_ERROR";

  // Detailed logging
  logger.error(`[Global Error] Route: ${req.method} ${req.url} | Status: ${statusCode} | Code: ${code} | Message: ${message}`, err);

  res.status(statusCode).json({
    success: false,
    message,
    error: message, // Backward compatibility for systems expecting `error` directly
    code
  });
}

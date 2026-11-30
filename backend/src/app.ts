import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import apiRouter from "./routes/index.ts";
import { errorHandler } from "./middleware/errorHandler.ts";

/**
 * Creates and configures the main Express application.
 * Handles API routing, Vite development serving, static assets routing, and global error middleware.
 */
export async function createApp() {
  const app = express();

  // Middleware for body parsing
  app.use(express.json());

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Mount API router under /api prefix
  app.use("/api", apiRouter);

  // Vite Integration for asset loading & routing
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Register global error handler middleware (must be after routes and Vite middleware)
  app.use(errorHandler);

  return app;
}

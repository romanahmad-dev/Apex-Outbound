import { Request, Response, NextFunction } from "express";
import { dbService } from "../services/dbService.ts";

export class DbController {
  async getDb(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const db = await dbService.getDatabase();
      // Backward compatibility: client expects raw db object directly in the response
      res.json(db);
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updatedDb = await dbService.updateSettings(req.body);
      res.json({
        success: true,
        settings: updatedDb.settings,
        data: { settings: updatedDb.settings } // Standard wrapper
      });
    } catch (error) {
      next(error);
    }
  }

  async syncDb(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const clientDb = req.body;
      if (!clientDb || !Array.isArray(clientDb.leads) || !Array.isArray(clientDb.campaigns)) {
        res.status(400).json({
          success: false,
          error: "Invalid database structure for synchronization.",
          message: "Invalid database structure for synchronization.",
          code: "INVALID_SYNC_PAYLOAD"
        });
        return;
      }
      await dbService.syncDatabase(clientDb);
      res.json({
        success: true,
        message: "Server-side database synced with client state successfully.",
        data: { message: "Server-side database synced with client state successfully." }
      });
    } catch (error) {
      next(error);
    }
  }
}

export const dbController = new DbController();

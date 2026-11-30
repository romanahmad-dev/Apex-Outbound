import { AppDatabase } from "../types/index.ts";
import { dbRepository } from "../repositories/dbRepository.ts";
import { logger } from "../config/logger.ts";

/**
 * Service orchestrating operations on the in-memory/JSON databases.
 */
export class DbService {
  /**
   * Fetches the entire database state.
   */
  async getDatabase(): Promise<AppDatabase> {
    return await dbRepository.getDb();
  }

  /**
   * Persists a full database state synchronizing with clients.
   */
  async syncDatabase(newDb: AppDatabase): Promise<boolean> {
    logger.info("Synchronizing database from client payload.");
    return await dbRepository.saveDb(newDb);
  }

  /**
   * Overwrites the sender and email system configurations within the database settings.
   */
  async updateSettings(settings: AppDatabase["settings"]): Promise<AppDatabase> {
    logger.info("Updating system sender settings.");
    const db = await dbRepository.getDb();
    db.settings = {
      ...db.settings,
      ...settings
    };
    await dbRepository.saveDb(db);
    return db;
  }
}

export const dbService = new DbService();

import nodemailer from "nodemailer";
import { logger } from "../config/logger.ts";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure?: boolean;
}

export interface EmailPayload {
  from: string;
  to: string;
  subject: string;
  text: string;
}

/**
 * Service for working with Nodemailer to verify SMTP setups and send campaign messages.
 */
export class SmtpService {
  /**
   * Validates if a set of SMTP credentials can establish a connection with the server.
   */
  async verifyConnection(config: SmtpConfig): Promise<{ success: boolean; message: string }> {
    try {
      if (!config.host || !config.user || !config.pass) {
        return {
          success: false,
          message: "SMTP Host, User, and Password are required to verify SMTP connection."
        };
      }

      const transporter = nodemailer.createTransport({
        host: config.host,
        port: Number(config.port) || 587,
        secure: !!config.secure,
        auth: {
          user: config.user,
          pass: config.pass
        }
      });

      await transporter.verify();
      return {
        success: true,
        message: "SMTP configuration is valid and connection was established successfully!"
      };
    } catch (err: any) {
      logger.error("Nodemailer SMTP verification error:", err);
      return {
        success: false,
        message: err.message || "Failed to connect to SMTP server."
      };
    }
  }

  /**
   * Sends a single email over SMTP and returns details of the outcome.
   */
  async sendEmail(
    config: SmtpConfig,
    payload: EmailPayload
  ): Promise<{ success: boolean; messageId?: string; response?: string; error?: string }> {
    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: Number(config.port) || 587,
        secure: !!config.secure,
        auth: {
          user: config.user,
          pass: config.pass
        }
      });

      const info = await transporter.sendMail({
        from: payload.from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text
      });

      return {
        success: true,
        messageId: info.messageId,
        response: info.response
      };
    } catch (err: any) {
      logger.error(`Error sending email to ${payload.to}:`, err);
      return {
        success: false,
        error: err.message || "SMTP transmission failure"
      };
    }
  }
}

export const smtpService = new SmtpService();

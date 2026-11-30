import { Request, Response, NextFunction } from "express";
import { smtpService } from "../services/smtpService.ts";

export class SmtpController {
  async verifySmtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { host, port, user, pass, secure } = req.body;
      const result = await smtpService.verifyConnection({
        host,
        port,
        user,
        pass,
        secure
      });

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          data: { message: result.message }
        });
      } else {
        res.json({
          success: false,
          error: result.message,
          message: result.message,
          code: "SMTP_VERIFICATION_FAILED"
        });
      }
    } catch (error) {
      next(error);
    }
  }
}

export const smtpController = new SmtpController();

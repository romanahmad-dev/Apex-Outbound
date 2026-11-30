import { createApp } from "./app.ts";
import { env } from "./config/env.ts";
import { logger } from "./config/logger.ts";

/**
 * Boots the HTTP dev/production server of the custom full-stack backend.
 */
async function bootstrap() {
  try {
    const app = await createApp();
    const port = env.PORT;

    app.listen(port, "0.0.0.0", () => {
      // Bootstrap print is the only raw console.log exception
      console.log(`Express custom full-stack server running successfully on http://0.0.0.0:${port}`);
    });
  } catch (err: any) {
    console.error("Critical server boot failed:", err);
    process.exit(1);
  }
}

bootstrap();

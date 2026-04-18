import input from "input";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { loadTelegramApiConfig } from "./config.js";

const { apiId, apiHash, telegramSession } = loadTelegramApiConfig();
const stringSession = new StringSession(telegramSession || "");
const client = new TelegramClient(stringSession, apiId, apiHash, {
  connectionRetries: 5,
});

await client.start({
  phoneNumber: async () => input.text("Numri i telefonit me prefiks shteti: "),
  password: async () => input.text("Fjalëkalimi 2FA, nëse ke: "),
  phoneCode: async () => input.text("Kodi që të erdhi në Telegram: "),
  onError: (error) => {
    process.stderr.write(`${error.message}\n`);
  },
});

const session = client.session.save();
process.stdout.write("\nTELEGRAM_SESSION:\n");
process.stdout.write(`${session}\n\n`);
process.stdout.write("Kopjoje këtë vlerë dhe vendose si Secret me emrin TELEGRAM_SESSION.\n");

await client.disconnect();
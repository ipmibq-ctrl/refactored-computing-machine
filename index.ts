import TelegramBot from "node-telegram-bot-api";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const bot = new TelegramBot(config.botToken, { polling: true });
let relayClientPromise: Promise<TelegramClient> | undefined;
let relayQueue: Promise<void> = Promise.resolve();

function isAdmin(userId: number | undefined): boolean {
  return userId === config.adminId;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function getRelayClient(): Promise<TelegramClient> {
  if (!config.apiId || !config.apiHash || !config.telegramSession) {
    throw new Error("TELEGRAM_SESSION mungon. Duhet për të dërguar mesazhe nga llogaria jote Telegram.");
  }

  if (!relayClientPromise) {
    relayClientPromise = (async () => {
      const client = new TelegramClient(new StringSession(config.telegramSession), config.apiId, config.apiHash, {
        connectionRetries: 5,
      });
      await client.connect();
      return client;
    })();
  }

  return relayClientPromise;
}

async function relayToKeyBot(command: string): Promise<string> {
  const keyBotUsername = config.keyBotUsername || "ResetFluoriteKeys_Bot";
  const client = await getRelayClient();
  const target = await client.getEntity(keyBotUsername);
  const startedAt = Math.floor(Date.now() / 1000);

  await client.sendMessage(target, { message: command });

  for (let attempt = 0; attempt < 8; attempt += 1) {
    await wait(attempt === 0 ? 2500 : 1500);

    for await (const message of client.iterMessages(target, { limit: 8 })) {
      const messageText = message.message?.trim();
      const messageDate = typeof message.date === "number" ? message.date : 0;

      if (!message.out && messageText && messageDate >= startedAt) {
        return messageText;
      }
    }
  }

  throw new Error("Boti tjetër nuk ktheu përgjigje në kohë.");
}

function enqueueRelay<T>(task: () => Promise<T>): Promise<T> {
  const run = relayQueue.then(task, task);
  relayQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

bot.onText(/\/start/, async (message) => {
  if (!isAdmin(message.from?.id)) {
    await bot.sendMessage(message.chat.id, "Nuk ke akses në këtë bot.");
    return;
  }

  await bot.sendMessage(
    message.chat.id,
    [
      "Telegram Admin Control Bot është aktiv.",
      "",
      "Komanda:",
      "/status - shiko konfigurimin",
      "/fluorite - merr përgjigje nga boti tjetër",
      "/help - ndihmë",
    ].join("\n"),
  );
});

bot.onText(/\/status/, async (message) => {
  if (!isAdmin(message.from?.id)) {
    await bot.sendMessage(message.chat.id, "Nuk ke akses në këtë bot.");
    return;
  }

  await bot.sendMessage(
    message.chat.id,
    [
      "Status: ON",
      `Admin ID: ${config.adminId}`,
      `API login: ${config.apiId && config.apiHash ? "gati" : "mungon"}`,
      `Telegram session: ${config.telegramSession ? "vendosur" : "mungon"}`,
      `Key bot: ${config.keyBotUsername || "ResetFluoriteKeys_Bot"}`,
      `Owner: ${config.ownerUsername || "pa vendosur"}`,
    ].join("\n"),
  );
});

bot.onText(/\/help/, async (message) => {
  if (!isAdmin(message.from?.id)) {
    await bot.sendMessage(message.chat.id, "Nuk ke akses në këtë bot.");
    return;
  }

  await bot.sendMessage(
    message.chat.id,
    [
      "Token-i i botit merret nga Secrets, jo nga kodi.",
      "Për autentifikim si llogari Telegram përdor komandën:",
      "pnpm --filter @workspace/telegram-admin-bot run session",
      "",
      "Pastaj vlerën TELEGRAM_SESSION vendose si Secret.",
      "",
      "Komanda /fluorite dërgohet te boti tjetër nga llogaria jote Telegram dhe përgjigjja kthehet këtu.",
    ].join("\n"),
  );
});

bot.onText(/\/fluorite(?:\s+(.+))?/, async (message, match) => {
  const chatId = message.chat.id;
  const extraText = match?.[1]?.trim();
  const command = extraText ? `/fluorite ${extraText}` : "/fluorite";

  await bot.sendMessage(chatId, "Po e dërgoj kërkesën te shërbimi...");

  try {
    const response = await enqueueRelay(() => relayToKeyBot(command));
    await bot.sendMessage(chatId, response);
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Ndodhi një gabim i panjohur.";
    await bot.sendMessage(chatId, `Nuk munda ta marr përgjigjen: ${messageText}`);
  }
});

bot.on("polling_error", (error) => {
  process.stderr.write(`Polling error: ${error.message}\n`);
});

process.stdout.write("Telegram Admin Control Bot started.\n");
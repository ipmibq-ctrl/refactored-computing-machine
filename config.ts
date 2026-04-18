import fs from "node:fs";
import path from "node:path";

type FileConfig = {
  BOT_TOKEN?: string | number;
  ADMIN_ID?: string | number;
  API_ID?: string | number;
  API_HASH?: string | number;
  TELEGRAM_SESSION?: string | number;
  KEY_BOT_USERNAME?: string | number;
  OWNER_USERNAME?: string | number;
};

export type AppConfig = {
  botToken: string;
  adminId: number;
  apiId?: number;
  apiHash?: string;
  telegramSession?: string;
  keyBotUsername?: string;
  ownerUsername?: string;
};

function readFileConfig(): FileConfig {
  const configPaths = [
    path.join(process.cwd(), "config.json"),
    path.join(process.cwd(), "telegram-admin-bot", "config.json"),
  ];
  const configPath = configPaths.find((candidate) => fs.existsSync(candidate));

  if (!configPath) {
    return {};
  }

  const raw = fs.readFileSync(configPath, "utf8");
  return JSON.parse(raw) as FileConfig;
}

function readValue(fileConfig: FileConfig, envKey: string, fileKey: keyof FileConfig): string | undefined {
  const envValue = process.env[envKey];
  if (envValue && envValue.trim()) {
    return envValue.trim();
  }

  const fileValue = fileConfig[fileKey];
  if (fileValue === undefined || fileValue === null) {
    return undefined;
  }

  const value = String(fileValue).trim();
  return value || undefined;
}

function required(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`${name} mungon. Vendose si Secret ose në telegram-admin-bot/config.json.`);
  }

  return value;
}

function parseNumber(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} duhet të jetë numër.`);
  }

  return parsed;
}

export function loadConfig(): AppConfig {
  const fileConfig = readFileConfig();
  const botToken = required(readValue(fileConfig, "TELEGRAM_BOT_TOKEN", "BOT_TOKEN"), "TELEGRAM_BOT_TOKEN");
  const adminId = parseNumber(
    required(readValue(fileConfig, "TELEGRAM_ADMIN_ID", "ADMIN_ID"), "TELEGRAM_ADMIN_ID"),
    "TELEGRAM_ADMIN_ID",
  );
  const apiIdValue = readValue(fileConfig, "TELEGRAM_API_ID", "API_ID");

  return {
    botToken,
    adminId,
    apiId: apiIdValue ? parseNumber(apiIdValue, "TELEGRAM_API_ID") : undefined,
    apiHash: readValue(fileConfig, "TELEGRAM_API_HASH", "API_HASH"),
    telegramSession: readValue(fileConfig, "TELEGRAM_SESSION", "TELEGRAM_SESSION"),
    keyBotUsername: readValue(fileConfig, "KEY_BOT_USERNAME", "KEY_BOT_USERNAME"),
    ownerUsername: readValue(fileConfig, "OWNER_USERNAME", "OWNER_USERNAME"),
  };
}

export function loadTelegramApiConfig(): { apiId: number; apiHash: string; telegramSession?: string } {
  const config = loadConfig();

  if (!config.apiId || !config.apiHash) {
    throw new Error("TELEGRAM_API_ID dhe TELEGRAM_API_HASH duhen për login si llogari Telegram.");
  }

  return {
    apiId: config.apiId,
    apiHash: config.apiHash,
    telegramSession: config.telegramSession,
  };
}
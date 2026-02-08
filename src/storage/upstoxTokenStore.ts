// src/storage/upstoxTokenStore.ts
import fs from "fs";
import path from "path";

export type UpstoxTokenRecord = {
  accessToken: string;
  savedAt: string;   // ISO
  expiresAt: string; // ISO (computed)
  meta?: { source?: "ADMIN_SET" | "OAUTH_CALLBACK"; note?: string };
};

function tokenFilePath() {
  const p = process.env.UPSTOX_TOKEN_FILE || "data/upstox_token.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

function ensureDir(filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

export function readUpstoxToken(): UpstoxTokenRecord | null {
  const file = tokenFilePath();
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function writeUpstoxToken(rec: UpstoxTokenRecord) {
  const file = tokenFilePath();
  ensureDir(file);
  fs.writeFileSync(file, JSON.stringify(rec, null, 2), "utf8");
}

export function clearUpstoxToken() {
  const file = tokenFilePath();
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

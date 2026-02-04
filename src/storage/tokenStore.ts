import fs from "fs";
import path from "path";

type Stored = {
  access_token: string;
  updated_at: string;
};

const FILE = path.join(process.cwd(), "upstox.token.json");

export const tokenStore = {
  get(): Stored | null {
    if (!fs.existsSync(FILE)) return null;
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  },

  set(access_token: string) {
    const rec: Stored = {
      access_token,
      updated_at: new Date().toISOString(),
    };
    fs.writeFileSync(FILE, JSON.stringify(rec, null, 2), "utf8");
  },

  clear() {
    if (fs.existsSync(FILE)) fs.unlinkSync(FILE);
  },
};

import "dotenv/config";

function getPort() {
  const raw = process.env.PORT;
  const n = raw ? Number(raw) : 3000;
  return Number.isFinite(n) ? n : 3000;
}

export const env = {
  PORT: getPort(),
};

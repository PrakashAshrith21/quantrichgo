// src/security/adminGuard.ts
import { FastifyRequest } from "fastify";

export function requireAdmin(req: FastifyRequest) {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) {
    const err: any = new Error("ADMIN_API_KEY missing in .env");
    err.statusCode = 500;
    throw err;
  }

  const provided = String(req.headers["x-admin-key"] ?? "");
  if (!provided || provided !== expected) {
    const err: any = new Error("Unauthorized");
    err.statusCode = 401;
    throw err;
  }
}

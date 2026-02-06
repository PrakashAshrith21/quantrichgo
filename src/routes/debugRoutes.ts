import { FastifyInstance } from "fastify";

/**
 * Dev helper: returns full Fastify route tree as plain text.
 * Much better than console-only printing.
 */
export async function debugRoutes(app: FastifyInstance) {
  app.get("/debug/routes", async (_req, reply) => {
    const routes = app.printRoutes({ commonPrefix: false });

    reply.header("Content-Type", "text/plain; charset=utf-8");
    return routes;
  });
}

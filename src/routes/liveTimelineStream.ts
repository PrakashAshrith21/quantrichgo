// src/routes/liveTimelineStream.ts
import { FastifyInstance } from "fastify";
import { buildLiveTimelineItems, TimelineItem } from "./liveTimeline";

function itemId(x: TimelineItem) {
  // stable-enough ID for de-dup (no heavy hashing)
  const t = x.ts || "";
  const ty = x.type || "";
  const ti = x.title || "";
  const m = x.message || "";
  return `${ty}|${t}|${ti}|${m}`.slice(0, 400);
}

export async function liveTimelineStreamRoutes(app: FastifyInstance) {
  app.get("/live/timeline/stream", async (req, reply) => {
    reply.raw.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    reply.raw.setHeader("Cache-Control", "no-cache, no-transform");
    reply.raw.setHeader("Connection", "keep-alive");
    reply.raw.setHeader("X-Accel-Buffering", "no"); // nginx friendly
    reply.raw.setHeader("Access-Control-Allow-Origin", "*");

    reply.raw.write(`: connected ${new Date().toISOString()}\n\n`);

    const sent = new Set<string>();
    const SENT_MAX = 2000;

    const send = (evt: any) => {
      reply.raw.write(`data: ${JSON.stringify(evt)}\n\n`);
    };

    // Send initial snapshot (optional but useful for UI)
    try {
      const snap = buildLiveTimelineItems({ limit: 50 });
      // send old->new so UI appends naturally
      for (const it of [...snap].reverse()) {
        const id = itemId(it);
        sent.add(id);
        send(it);
      }
    } catch {}

    // Poll the same sources and stream new items
    const tick = setInterval(() => {
      try {
        const items = buildLiveTimelineItems({ limit: 200 });

        // emit oldest->newest among the NEW ones
        const newOnes: TimelineItem[] = [];
        for (const it of items) {
          const id = itemId(it);
          if (!sent.has(id)) newOnes.push(it);
        }

        newOnes.reverse().forEach((it) => {
          const id = itemId(it);
          sent.add(id);
          send(it);
        });

        // bound memory
        if (sent.size > SENT_MAX) {
          // crude prune: rebuild from latest snapshot
          sent.clear();
          for (const it of items) sent.add(itemId(it));
        }
      } catch {
        // never kill the stream for transient issues
      }
    }, 1000);

    const hb = setInterval(() => {
      reply.raw.write(`: hb ${new Date().toISOString()}\n\n`);
    }, 15000);

    req.raw.on("close", () => {
      clearInterval(tick);
      clearInterval(hb);
    });
  });
}

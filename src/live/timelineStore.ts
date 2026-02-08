// src/live/timelineStore.ts
import { publishTimelineEvent } from "./timelineBus";

export type TimelineItem = {
  ts: string;
  type: string;
  level?: "INFO" | "WARN" | "ERROR";
  title?: string;
  message?: string;
  meta?: any;
};

const MAX = 500;
const ITEMS: TimelineItem[] = [];

function toMs(ts: string) {
  const n = Date.parse(ts);
  return Number.isFinite(n) ? n : 0;
}

export function addTimelineItem(item: TimelineItem) {
  // normalize
  const evt: TimelineItem = {
    ts: item.ts || new Date().toISOString(),
    type: String(item.type || "EVENT"),
    level: item.level,
    title: item.title,
    message: item.message,
    meta: item.meta,
  };

  ITEMS.unshift(evt);

  if (ITEMS.length > MAX) ITEMS.length = MAX;

  // ✅ publish to SSE bus
  publishTimelineEvent(evt);
}

export function listTimeline(limit = 100) {
  const n = Math.max(1, Math.min(500, Number(limit) || 100));
  // Ensure sorted desc (in case something pushed out-of-order)
  return [...ITEMS].sort((a, b) => toMs(b.ts) - toMs(a.ts)).slice(0, n);
}

export function clearTimeline() {
  ITEMS.length = 0;
}

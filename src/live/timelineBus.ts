// src/live/timelineBus.ts
import { EventEmitter } from "events";

const BUS = new EventEmitter();
BUS.setMaxListeners(100);

export function publishTimelineEvent(evt: any) {
  BUS.emit("timeline", evt);
}

export function onTimelineEvent(cb: (evt: any) => void) {
  BUS.on("timeline", cb);
  return () => BUS.off("timeline", cb);
}

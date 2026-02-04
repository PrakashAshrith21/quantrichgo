import { Candle } from "./types";

const TAPE: Candle[] = [];

export function recordCandle(c: Candle) {
  TAPE.unshift(c);
  if (TAPE.length > 50) TAPE.pop();
}

export function getTape() {
  return TAPE;
}
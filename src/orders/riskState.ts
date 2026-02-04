type DailyState = {
  dayKey: string; // "YYYY-MM-DD"
  orders: number;
  notional: number;
};

const STATE: DailyState = {
  dayKey: "",
  orders: 0,
  notional: 0,
};

function todayKey() {
  // Using local server time (good enough for v1)
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getDailyState() {
  // auto reset if day changed
  const key = todayKey();
  if (STATE.dayKey !== key) {
    STATE.dayKey = key;
    STATE.orders = 0;
    STATE.notional = 0;
  }
  return STATE;
}

export function recordLiveOrder(notional: number) {
  const s = getDailyState();
  s.orders += 1;
  s.notional = Number((s.notional + notional).toFixed(2));
}

// src/orders/killSwitchGate.ts
import { isKillSwitchEnabled, getKillSwitch } from "../risk/killSwitch";

/**
 * Enforce kill switch.
 * Emergency paths can pass allow=true to bypass (only for flatten/cancel actions).
 */
export function assertKillSwitchAllowed(opts?: { allowEmergencyBypass?: boolean }) {
  if (opts?.allowEmergencyBypass) return;

  if (isKillSwitchEnabled()) {
    const ks = getKillSwitch();
    const err: any = new Error(
      `KILL_SWITCH_ENABLED: ${ks.reason ?? "Trading disabled"}`
    );
    err.statusCode = 423; // Locked
    err.meta = ks;
    throw err;
  }
}

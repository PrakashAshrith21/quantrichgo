import { executionConfig } from "../orders/executionConfig";
import { liveTradingConfig } from "../orders/liveTradingConfig";

export function isLiveAllowed(): boolean {
  return executionConfig.enabled === true && liveTradingConfig.enabled === true;
}

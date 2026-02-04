import { listPaperTrades } from "../paper/paperStore";
import { buildStrategyPerformance } from "../paper/performance";
import { buildPortfolioPerformance } from "../paper/portfolioPerformance";
import { listLiveTrades } from "./liveTradeStore";

function liveAsPaper() {
  return listLiveTrades().map((t) => ({
    strategyId: t.strategyId,
    exitTs: t.exitTs,
    pnl: t.pnl,
  }));
}

export function getPortfolioPerformance(mode: "paper" | "live" | "all" = "all") {
  const paper = listPaperTrades();
  const live = liveAsPaper();

  const trades =
    mode === "paper" ? paper : mode === "live" ? live : [...paper, ...live];

  return buildPortfolioPerformance(trades as any);
}

export function getStrategyPerformance(strategyId: string, mode: "paper" | "live" | "all" = "all") {
  const paper = listPaperTrades().filter((t: any) => t.strategyId === strategyId);
  const live = liveAsPaper().filter((t: any) => t.strategyId === strategyId);

  const trades =
    mode === "paper" ? paper : mode === "live" ? live : [...paper, ...live];

  return buildStrategyPerformance(trades as any);
}

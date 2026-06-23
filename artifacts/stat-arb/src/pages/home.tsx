import { HeaderBar } from "@/components/dashboard/header";
import { KpiMetrics } from "@/components/dashboard/kpi-metrics";
import { Charts } from "@/components/dashboard/charts";
import { OptionChain } from "@/components/dashboard/option-chain";
import { TradeIdeasPanel } from "@/components/dashboard/trade-ideas";
import { SignalsFeed } from "@/components/dashboard/signals-feed";
import { TradesBlotter } from "@/components/dashboard/trades-blotter";
import { PositionsTable } from "@/components/dashboard/positions-table";
import { ConfigPanel } from "@/components/dashboard/config-panel";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-hidden">
      <HeaderBar />

      <main className="flex-1 p-4 flex flex-col gap-4 overflow-auto">
        <KpiMetrics />

        <Charts />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[420px]">
          <div className="lg:col-span-8 h-full">
            <OptionChain />
          </div>
          <div className="lg:col-span-4 h-full">
            <ConfigPanel />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 h-[400px]">
          <div className="lg:col-span-2 h-full">
            <TradeIdeasPanel />
          </div>
          <div className="h-full">
            <SignalsFeed />
          </div>
          <div className="h-full">
            <TradesBlotter />
          </div>
          <div className="h-full">
            <PositionsTable />
          </div>
        </div>
      </main>
    </div>
  );
}

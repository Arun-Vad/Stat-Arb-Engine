import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatNumber } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Wallet, TrendingUp, TrendingDown, BarChart3, Target, Layers, ArrowUpDown, PiggyBank } from "lucide-react";

export function KpiMetrics() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: { refetchInterval: 1500, queryKey: getGetDashboardSummaryQueryKey() }
  });

  if (isLoading || !summary) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} className="bg-card/50 border-border/50">
            <CardContent className="p-3">
              <div className="h-3 w-16 bg-muted rounded mb-2 animate-pulse" />
              <div className="h-6 w-24 bg-muted rounded animate-pulse" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const metrics = [
    {
      label: "EQUITY",
      value: formatCurrency(summary.equity),
      color: "text-foreground",
      icon: Wallet,
      iconColor: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "TOTAL P&L",
      value: formatCurrency(summary.totalPnl),
      color: summary.totalPnl >= 0 ? "text-success" : "text-destructive",
      icon: summary.totalPnl >= 0 ? TrendingUp : TrendingDown,
      iconColor: summary.totalPnl >= 0 ? "text-success" : "text-destructive",
      bgColor: summary.totalPnl >= 0 ? "bg-success/10" : "bg-destructive/10",
    },
    {
      label: "RETURN",
      value: formatPercent(summary.returnPct),
      color: summary.returnPct >= 0 ? "text-success" : "text-destructive",
      icon: BarChart3,
      iconColor: summary.returnPct >= 0 ? "text-success" : "text-destructive",
      bgColor: summary.returnPct >= 0 ? "bg-success/10" : "bg-destructive/10",
    },
    {
      label: "DAILY P&L",
      value: formatCurrency(summary.dailyPnl),
      color: summary.dailyPnl >= 0 ? "text-success" : "text-destructive",
      icon: PiggyBank,
      iconColor: summary.dailyPnl >= 0 ? "text-success" : "text-destructive",
      bgColor: summary.dailyPnl >= 0 ? "bg-success/10" : "bg-destructive/10",
    },
    {
      label: "WIN RATE",
      value: formatPercent(summary.winRate),
      color: "text-primary",
      icon: Target,
      iconColor: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "OPEN POS",
      value: summary.openPositions.toString(),
      color: "text-accent",
      icon: Layers,
      iconColor: "text-accent",
      bgColor: "bg-accent/10",
    },
    {
      label: "NET DELTA",
      value: formatNumber(summary.netDelta, 3),
      color: summary.netDelta > 0 ? "text-success" : summary.netDelta < 0 ? "text-destructive" : "text-foreground",
      icon: ArrowUpDown,
      iconColor: summary.netDelta > 0 ? "text-success" : summary.netDelta < 0 ? "text-destructive" : "text-muted-foreground",
      bgColor: summary.netDelta > 0 ? "bg-success/10" : summary.netDelta < 0 ? "bg-destructive/10" : "bg-muted/10",
    },
    {
      label: "GROSS EXP",
      value: formatCurrency(summary.grossExposure),
      color: "text-foreground",
      icon: Wallet,
      iconColor: "text-muted-foreground",
      bgColor: "bg-muted/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
      {metrics.map((m, i) => (
        <Card key={i} className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 hover:bg-card/80 group">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-muted-foreground">{m.label}</span>
              <div className={`w-5 h-5 rounded flex items-center justify-center ${m.bgColor} transition-transform duration-300 group-hover:scale-110`}>
                <m.icon className={`w-3 h-3 ${m.iconColor}`} />
              </div>
            </div>
            <span className={`text-lg font-mono font-bold tracking-tight ${m.color}`}>
              {m.value}
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

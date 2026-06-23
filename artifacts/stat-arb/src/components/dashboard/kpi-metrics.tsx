import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatNumber } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";

export function KpiMetrics() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: { refetchInterval: 1500, queryKey: getGetDashboardSummaryQueryKey() }
  });

  if (isLoading || !summary) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} className="bg-card">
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
    { label: "EQUITY", value: formatCurrency(summary.equity), color: "text-foreground" },
    { label: "TOTAL P&L", value: formatCurrency(summary.totalPnl), color: summary.totalPnl >= 0 ? "text-success" : "text-destructive" },
    { label: "RETURN", value: formatPercent(summary.returnPct), color: summary.returnPct >= 0 ? "text-success" : "text-destructive" },
    { label: "DAILY P&L", value: formatCurrency(summary.dailyPnl), color: summary.dailyPnl >= 0 ? "text-success" : "text-destructive" },
    { label: "WIN RATE", value: formatPercent(summary.winRate), color: "text-primary" },
    { label: "OPEN POS", value: summary.openPositions.toString(), color: "text-accent" },
    { label: "NET DELTA", value: formatNumber(summary.netDelta, 3), color: summary.netDelta > 0 ? "text-success" : summary.netDelta < 0 ? "text-destructive" : "text-foreground" },
    { label: "GROSS EXP", value: formatCurrency(summary.grossExposure), color: "text-foreground" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2">
      {metrics.map((m, i) => (
        <Card key={i} className="bg-card/50 border-border/50">
          <CardContent className="p-3 flex flex-col justify-center">
            <span className="text-[10px] font-mono text-muted-foreground mb-1">{m.label}</span>
            <span className={`text-lg font-mono font-bold tracking-tight ${m.color}`}>
              {m.value}
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

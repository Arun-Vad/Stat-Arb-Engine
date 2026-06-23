import { useGetPerformance, getGetPerformanceQueryKey, useGetUnderlyingHistory, getGetUnderlyingHistoryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Area, AreaChart, ReferenceLine } from "recharts";
import { formatCurrency, formatTime, formatNumber, formatPercent } from "@/lib/format";
import { TrendingUp, BarChart3 } from "lucide-react";

export function Charts() {
  const { data: performance } = useGetPerformance({
    query: { refetchInterval: 1500, queryKey: getGetPerformanceQueryKey() }
  });

  const { data: history } = useGetUnderlyingHistory({
    query: { refetchInterval: 1500, queryKey: getGetUnderlyingHistoryQueryKey() }
  });

  const startingCapital = performance?.startingCapital ?? 1000000;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300">
        <CardHeader className="py-3 px-4 border-b border-border/50">
          <CardTitle className="text-sm font-mono flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span>EQUITY CURVE</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">CAPITAL</span>
              <span className="text-primary font-bold">{formatCurrency(performance?.equity)}</span>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 h-[280px]">
          {performance?.equityCurve && performance.equityCurve.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performance.equityCurve}>
                <defs>
                  <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} opacity={0.5} />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(val) => new Date(val).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(1)}k`}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', fontSize: '12px', fontFamily: 'var(--font-mono)', borderRadius: '8px' }}
                  labelFormatter={formatTime}
                  formatter={(value: number) => [formatCurrency(value), "Equity"]}
                />
                <ReferenceLine y={startingCapital} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" strokeOpacity={0.3} />
                <Area type="monotone" dataKey="equity" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorEquity)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground font-mono text-sm">
              Waiting for data...
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300">
        <CardHeader className="py-3 px-4 border-b border-border/50">
          <CardTitle className="text-sm font-mono flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-accent" />
              <span>UNDERLYING & VOLATILITY</span>
            </div>
            <span className="text-muted-foreground text-xs">Realized vs Implied</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 h-[280px]">
          {history && history.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} opacity={0.5} />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(val) => new Date(val).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="spot"
                  domain={['auto', 'auto']}
                  tickFormatter={(val) => `$${val.toFixed(0)}`}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                />
                <YAxis
                  yAxisId="vol"
                  orientation="right"
                  domain={['auto', 'auto']}
                  tickFormatter={(val) => `${(val * 100).toFixed(1)}%`}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', fontSize: '12px', fontFamily: 'var(--font-mono)', borderRadius: '8px' }}
                  labelFormatter={formatTime}
                  formatter={(value: number, name: string) => {
                    if (name === "Spot") return [formatCurrency(value), name];
                    return [formatPercent(value), name];
                  }}
                />
                <Line yAxisId="spot" type="monotone" dataKey="spot" name="Spot" stroke="hsl(var(--foreground))" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line yAxisId="vol" type="monotone" dataKey="impliedVol" name="IV" stroke="hsl(var(--accent))" strokeWidth={1.5} dot={false} strokeDasharray="6 3" isAnimationActive={false} />
                <Line yAxisId="vol" type="monotone" dataKey="realizedVol" name="RV" stroke="hsl(var(--chart-4))" strokeWidth={1.5} dot={false} strokeDasharray="2 4" isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground font-mono text-sm">
              Waiting for data...
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

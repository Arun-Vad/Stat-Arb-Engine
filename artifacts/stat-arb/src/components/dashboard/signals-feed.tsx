import { useGetSignals, getGetSignalsQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Zap, CheckCircle2 } from "lucide-react";

export function SignalsFeed() {
  const { data: signals } = useGetSignals({
    query: { refetchInterval: 1500, queryKey: getGetSignalsQueryKey() }
  });

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="relative">
            <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-primary animate-pulse" />
            </div>
          </div>
          LIVE SIGNALS
        </CardTitle>
        <Badge variant="outline" className="font-mono text-[10px] bg-muted/30">
          {signals?.length || 0} TOTAL
        </Badge>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card/90 backdrop-blur-sm z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead className="w-[70px] text-muted-foreground">TIME</TableHead>
              <TableHead className="w-[90px] text-muted-foreground">TYPE</TableHead>
              <TableHead className="text-muted-foreground">DESCRIPTION</TableHead>
              <TableHead className="text-right text-muted-foreground">EDGE</TableHead>
              <TableHead className="text-right text-muted-foreground">Z</TableHead>
              <TableHead className="text-center w-[50px] text-muted-foreground">TRADE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {signals?.length ? signals.map((signal, idx) => (
              <TableRow
                key={signal.id}
                className={`hover:bg-muted/30 transition-colors border-b border-border/30 ${idx === 0 ? 'bg-primary/5' : ''}`}
              >
                <TableCell className="text-muted-foreground whitespace-nowrap text-[10px]">
                  {formatTime(signal.timestamp)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={`text-[10px] font-mono px-1.5 py-0 h-5 ${signal.type === 'parity' ? 'text-chart-2 border-chart-2/30 bg-chart-2/10' : 'text-chart-3 border-chart-3/30 bg-chart-3/10'}`}>
                    {signal.type.toUpperCase()}
                  </Badge>
                </TableCell>
                <TableCell className="truncate max-w-[200px] text-[11px]" title={signal.description}>
                  {signal.description}
                </TableCell>
                <TableCell className={`text-right font-medium ${signal.edge > 0 ? 'text-success' : 'text-foreground'}`}>
                  {formatCurrency(signal.edge)}
                </TableCell>
                <TableCell className="text-right font-bold">
                  {formatNumber(signal.zScore, 2)}
                </TableCell>
                <TableCell className="text-center">
                  {signal.acted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-success mx-auto" />
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No signals detected yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

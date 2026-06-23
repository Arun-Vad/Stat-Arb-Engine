import { useGetSignals, getGetSignalsQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function SignalsFeed() {
  const { data: signals } = useGetSignals({
    query: { refetchInterval: 1500, queryKey: getGetSignalsQueryKey() }
  });

  return (
    <Card className="bg-card h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          LIVE SIGNALS
        </CardTitle>
        <Badge variant="outline" className="font-mono text-[10px]">
          {signals?.length || 0} TOTAL
        </Badge>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead className="w-[80px]">TIME</TableHead>
              <TableHead className="w-[100px]">TYPE</TableHead>
              <TableHead>DESCRIPTION</TableHead>
              <TableHead className="text-right">EDGE</TableHead>
              <TableHead className="text-right">Z-SCORE</TableHead>
              <TableHead className="text-center">ACTED</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {signals?.length ? signals.map((signal) => (
              <TableRow key={signal.id} className="hover:bg-muted/50 group">
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatTime(signal.timestamp)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={`text-[10px] font-mono ${signal.type === 'parity' ? 'text-chart-2 border-chart-2/30 bg-chart-2/10' : 'text-chart-3 border-chart-3/30 bg-chart-3/10'}`}>
                    {signal.type.toUpperCase()}
                  </Badge>
                </TableCell>
                <TableCell className="truncate max-w-[200px]" title={signal.description}>
                  {signal.description}
                </TableCell>
                <TableCell className={`text-right ${signal.edge > 0 ? 'text-success' : ''}`}>
                  {formatCurrency(signal.edge)}
                </TableCell>
                <TableCell className="text-right font-bold">
                  {formatNumber(signal.zScore, 2)}
                </TableCell>
                <TableCell className="text-center">
                  {signal.acted ? (
                    <span className="text-success font-bold">YES</span>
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

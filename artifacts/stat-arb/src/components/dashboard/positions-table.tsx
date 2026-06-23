import { useGetPositions, getGetPositionsQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Briefcase, TrendingUp, TrendingDown } from "lucide-react";

export function PositionsTable() {
  const { data: positions } = useGetPositions({
    query: { refetchInterval: 1500, queryKey: getGetPositionsQueryKey() }
  });

  const totalUnrealizedPnl = positions?.reduce((sum, p) => sum + p.unrealizedPnl, 0) || 0;

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-chart-3/10 flex items-center justify-center">
            <Briefcase className="w-3.5 h-3.5 text-chart-3" />
          </div>
          OPEN POSITIONS
        </CardTitle>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1 text-sm font-mono font-bold ${totalUnrealizedPnl >= 0 ? 'text-success' : 'text-destructive'}`}>
            {totalUnrealizedPnl >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            )}
            {formatCurrency(totalUnrealizedPnl)}
          </div>
          <Badge variant="outline" className="font-mono text-[10px] bg-muted/30">
            {positions?.length || 0} OPEN
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card/90 backdrop-blur-sm z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead className="text-muted-foreground">INSTRUMENT</TableHead>
              <TableHead className="w-[50px] text-muted-foreground">SIDE</TableHead>
              <TableHead className="text-right w-[40px] text-muted-foreground">QTY</TableHead>
              <TableHead className="text-right w-[70px] text-muted-foreground">ENTRY</TableHead>
              <TableHead className="text-right w-[70px] text-muted-foreground">MARK</TableHead>
              <TableHead className="text-right w-[60px] text-muted-foreground">DELTA</TableHead>
              <TableHead className="text-right w-[80px] text-muted-foreground">P&L</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions?.length ? positions.map((position) => (
              <TableRow key={position.id} className="hover:bg-muted/30 transition-colors border-b border-border/30">
                <TableCell className="font-medium text-[11px]">
                  <div className="flex flex-col">
                    <span className="truncate max-w-[140px]" title={position.instrument}>{position.instrument}</span>
                    <span className="text-[9px] text-muted-foreground">
                      {position.signalType.toUpperCase()}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`font-bold text-[11px] ${position.side === 'long' ? 'text-success' : 'text-destructive'}`}>
                    {position.side.toUpperCase()}
                  </span>
                </TableCell>
                <TableCell className="text-right text-[11px]">
                  {position.quantity}
                </TableCell>
                <TableCell className="text-right text-[11px] text-muted-foreground">
                  {formatCurrency(position.entryPrice)}
                </TableCell>
                <TableCell className="text-right text-[11px] text-primary font-medium">
                  {formatCurrency(position.markPrice)}
                </TableCell>
                <TableCell className="text-right text-[11px]">
                  {formatNumber(position.delta, 3)}
                </TableCell>
                <TableCell className={`text-right font-bold text-[11px] ${position.unrealizedPnl >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(position.unrealizedPnl)}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No open positions
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

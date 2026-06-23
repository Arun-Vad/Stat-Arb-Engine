import { useGetPositions, getGetPositionsQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function PositionsTable() {
  const { data: positions } = useGetPositions({
    query: { refetchInterval: 1500, queryKey: getGetPositionsQueryKey() }
  });

  const totalUnrealizedPnl = positions?.reduce((sum, p) => sum + p.unrealizedPnl, 0) || 0;

  return (
    <Card className="bg-card h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono text-muted-foreground">OPEN POSITIONS</CardTitle>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-mono font-bold ${totalUnrealizedPnl >= 0 ? 'text-success' : 'text-destructive'}`}>
            {formatCurrency(totalUnrealizedPnl)}
          </span>
          <Badge variant="outline" className="font-mono text-[10px]">
            {positions?.length || 0} OPEN
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead>INSTRUMENT</TableHead>
              <TableHead className="w-[60px]">SIDE</TableHead>
              <TableHead className="text-right">QTY</TableHead>
              <TableHead className="text-right">ENTRY</TableHead>
              <TableHead className="text-right">MARK</TableHead>
              <TableHead className="text-right">DELTA</TableHead>
              <TableHead className="text-right">UNREALIZED</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions?.length ? positions.map((position) => (
              <TableRow key={position.id} className="hover:bg-muted/50">
                <TableCell className="font-medium">
                  {position.instrument}
                  <div className="text-[9px] text-muted-foreground mt-0.5">
                    {position.signalType.toUpperCase()}
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`font-bold ${position.side === 'long' ? 'text-success' : 'text-destructive'}`}>
                    {position.side.toUpperCase()}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {position.quantity}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {formatCurrency(position.entryPrice)}
                </TableCell>
                <TableCell className="text-right text-primary">
                  {formatCurrency(position.markPrice)}
                </TableCell>
                <TableCell className="text-right">
                  {formatNumber(position.delta, 3)}
                </TableCell>
                <TableCell className={`text-right font-bold ${position.unrealizedPnl >= 0 ? 'text-success' : 'text-destructive'}`}>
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

import { useGetTrades, getGetTradesQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function TradesBlotter() {
  const { data: trades } = useGetTrades({
    query: { refetchInterval: 1500, queryKey: getGetTradesQueryKey() }
  });

  return (
    <Card className="bg-card h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono text-muted-foreground">TRADES BLOTTER</CardTitle>
        <Badge variant="outline" className="font-mono text-[10px]">
          {trades?.length || 0} TRADES
        </Badge>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead className="w-[80px]">TIME</TableHead>
              <TableHead className="w-[60px]">SIDE</TableHead>
              <TableHead>INSTRUMENT</TableHead>
              <TableHead className="text-right">QTY</TableHead>
              <TableHead className="text-right">PRICE</TableHead>
              <TableHead className="text-right">NOTIONAL</TableHead>
              <TableHead className="text-center">STATUS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trades?.length ? trades.map((trade) => (
              <TableRow key={trade.id} className="hover:bg-muted/50">
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatTime(trade.timestamp)}
                </TableCell>
                <TableCell>
                  <span className={`font-bold ${trade.side === 'buy' ? 'text-success' : 'text-destructive'}`}>
                    {trade.side.toUpperCase()}
                  </span>
                </TableCell>
                <TableCell className="font-medium">
                  {trade.instrument}
                </TableCell>
                <TableCell className="text-right">
                  {trade.quantity}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(trade.price)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {formatCurrency(trade.notional)}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline" className={`text-[10px] font-mono ${trade.status === 'filled' ? 'text-primary border-primary/30' : 'text-muted-foreground'}`}>
                    {trade.status.toUpperCase()}
                  </Badge>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No trades executed yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

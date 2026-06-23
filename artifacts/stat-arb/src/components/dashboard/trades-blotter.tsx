import { useGetTrades, getGetTradesQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, formatNumber, formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ScrollText, ArrowUpRight, ArrowDownRight } from "lucide-react";

export function TradesBlotter() {
  const { data: trades } = useGetTrades({
    query: { refetchInterval: 1500, queryKey: getGetTradesQueryKey() }
  });

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-chart-2/10 flex items-center justify-center">
            <ScrollText className="w-3.5 h-3.5 text-chart-2" />
          </div>
          TRADES BLOTTER
        </CardTitle>
        <Badge variant="outline" className="font-mono text-[10px] bg-muted/30">
          {trades?.length || 0} TRADES
        </Badge>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card/90 backdrop-blur-sm z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead className="w-[70px] text-muted-foreground">TIME</TableHead>
              <TableHead className="w-[60px] text-muted-foreground">SIDE</TableHead>
              <TableHead className="text-muted-foreground">INSTRUMENT</TableHead>
              <TableHead className="text-right w-[50px] text-muted-foreground">QTY</TableHead>
              <TableHead className="text-right w-[80px] text-muted-foreground">PRICE</TableHead>
              <TableHead className="text-right w-[90px] text-muted-foreground">NOTIONAL</TableHead>
              <TableHead className="text-center w-[60px] text-muted-foreground">STATUS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trades?.length ? trades.map((trade, idx) => (
              <TableRow
                key={trade.id}
                className={`hover:bg-muted/30 transition-colors border-b border-border/30 ${idx === 0 ? 'bg-chart-2/5' : ''}`}
              >
                <TableCell className="text-muted-foreground whitespace-nowrap text-[10px]">
                  {formatTime(trade.timestamp)}
                </TableCell>
                <TableCell>
                  <div className={`flex items-center gap-1 font-bold text-[11px] ${trade.side === 'buy' ? 'text-success' : 'text-destructive'}`}>
                    {trade.side === 'buy' ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {trade.side.toUpperCase()}
                  </div>
                </TableCell>
                <TableCell className="font-medium text-[11px] truncate max-w-[120px]" title={trade.instrument}>
                  {trade.instrument}
                </TableCell>
                <TableCell className="text-right text-[11px]">
                  {trade.quantity}
                </TableCell>
                <TableCell className="text-right text-[11px]">
                  {formatCurrency(trade.price)}
                </TableCell>
                <TableCell className="text-right text-[11px] text-muted-foreground">
                  {formatCurrency(trade.notional)}
                </TableCell>
                <TableCell className="text-center">
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-mono px-1.5 py-0 h-5 ${
                      trade.status === 'filled'
                        ? 'text-primary border-primary/30 bg-primary/5'
                        : trade.status === 'closed'
                          ? 'text-success border-success/30 bg-success/5'
                          : 'text-muted-foreground'
                    }`}
                  >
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

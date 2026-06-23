import { useGetMarketSnapshot, getGetMarketSnapshotQueryKey, OptionQuote } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function OptionChain() {
  const { data: snapshot } = useGetMarketSnapshot({
    query: { refetchInterval: 1500, queryKey: getGetMarketSnapshotQueryKey() }
  });

  if (!snapshot) {
    return (
      <Card className="bg-card h-full flex flex-col">
        <CardHeader className="py-3 px-4 border-b border-border/50">
          <CardTitle className="text-sm font-mono">OPTION CHAIN</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex-1 flex items-center justify-center">
          <div className="text-muted-foreground font-mono text-sm">Waiting for snapshot...</div>
        </CardContent>
      </Card>
    );
  }

  // Group by strike
  const strikes = Array.from(new Set(snapshot.chain.map(q => q.strike))).sort((a, b) => a - b);

  return (
    <Card className="bg-card h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono">OPTION CHAIN</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
            SPOT: <span className="text-foreground ml-1">{formatCurrency(snapshot.spot)}</span>
          </Badge>
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
            ATM IV: <span className="text-foreground ml-1">{formatPercent(snapshot.atmImpliedVol)}</span>
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow className="hover:bg-transparent">
              <TableHead colSpan={4} className="text-center border-r border-border/50 text-chart-1 font-bold">CALLS</TableHead>
              <TableHead className="text-center w-24 font-bold bg-muted/20">STRIKE</TableHead>
              <TableHead colSpan={4} className="text-center border-l border-border/50 text-chart-4 font-bold">PUTS</TableHead>
            </TableRow>
            <TableRow className="hover:bg-transparent border-b border-border/50">
              <TableHead className="text-right">BID/ASK</TableHead>
              <TableHead className="text-right">IV</TableHead>
              <TableHead className="text-right">THEO</TableHead>
              <TableHead className="text-right border-r border-border/50">EDGE</TableHead>
              
              <TableHead className="text-center bg-muted/20"></TableHead>
              
              <TableHead className="text-left border-l border-border/50">EDGE</TableHead>
              <TableHead className="text-left">THEO</TableHead>
              <TableHead className="text-left">IV</TableHead>
              <TableHead className="text-left">BID/ASK</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {strikes.map(strike => {
              const call = snapshot.chain.find(q => q.strike === strike && q.type === "call");
              const put = snapshot.chain.find(q => q.strike === strike && q.type === "put");
              const isAtm = Math.abs(strike - snapshot.spot) < 1;

              return (
                <TableRow key={strike} className={`${isAtm ? 'bg-primary/5' : ''} hover:bg-muted/50 transition-colors`}>
                  {/* CALLS */}
                  <TableCell className="text-right">
                    {call ? `${formatNumber(call.bid)} / ${formatNumber(call.ask)}` : '-'}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {call ? formatPercent(call.impliedVol) : '-'}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {call ? formatNumber(call.theoValue) : '-'}
                  </TableCell>
                  <TableCell className={`text-right border-r border-border/50 ${call && call.mispricing > 0.1 ? 'text-primary font-bold' : call && call.mispricing < -0.1 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {call ? formatNumber(call.mispricing) : '-'}
                  </TableCell>

                  {/* STRIKE */}
                  <TableCell className="text-center font-bold bg-muted/10">
                    {formatNumber(strike, 0)}
                  </TableCell>

                  {/* PUTS */}
                  <TableCell className={`text-left border-l border-border/50 ${put && put.mispricing > 0.1 ? 'text-primary font-bold' : put && put.mispricing < -0.1 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {put ? formatNumber(put.mispricing) : '-'}
                  </TableCell>
                  <TableCell className="text-left text-muted-foreground">
                    {put ? formatNumber(put.theoValue) : '-'}
                  </TableCell>
                  <TableCell className="text-left text-muted-foreground">
                    {put ? formatPercent(put.impliedVol) : '-'}
                  </TableCell>
                  <TableCell className="text-left">
                    {put ? `${formatNumber(put.bid)} / ${formatNumber(put.ask)}` : '-'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

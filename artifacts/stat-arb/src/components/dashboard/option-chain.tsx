import { useGetMarketSnapshot, getGetMarketSnapshotQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { TableProperties } from "lucide-react";

export function OptionChain() {
  const { data: snapshot } = useGetMarketSnapshot({
    query: { refetchInterval: 1500, queryKey: getGetMarketSnapshotQueryKey() }
  });

  if (!snapshot) {
    return (
      <Card className="bg-card/50 border-border/50 h-full flex flex-col">
        <CardHeader className="py-3 px-4 border-b border-border/50">
          <CardTitle className="text-sm font-mono">OPTION CHAIN</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex-1 flex items-center justify-center">
          <div className="text-muted-foreground font-mono text-sm">Waiting for snapshot...</div>
        </CardContent>
      </Card>
    );
  }

  const strikes = Array.from(new Set(snapshot.chain.map(q => q.strike))).sort((a, b) => a - b);

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-chart-1/10 flex items-center justify-center">
            <TableProperties className="w-3.5 h-3.5 text-chart-1" />
          </div>
          OPTION CHAIN
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-[10px] bg-muted/30 text-muted-foreground">
            SPOT <span className="text-foreground ml-1 font-bold">{formatCurrency(snapshot.spot)}</span>
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px] bg-muted/30 text-muted-foreground">
            ATM IV <span className="text-foreground ml-1 font-bold">{formatPercent(snapshot.atmImpliedVol)}</span>
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        <Table className="text-xs font-mono">
          <TableHeader className="sticky top-0 bg-card/90 backdrop-blur-sm z-10 shadow-[0_1px_0_hsl(var(--border))]">
            <TableRow className="hover:bg-transparent">
              <TableHead colSpan={4} className="text-center border-r border-border/50 text-chart-1 font-bold text-[10px]">CALLS</TableHead>
              <TableHead className="text-center w-20 font-bold text-[10px] bg-muted/10">STRIKE</TableHead>
              <TableHead colSpan={4} className="text-center border-l border-border/50 text-chart-4 font-bold text-[10px]">PUTS</TableHead>
            </TableRow>
            <TableRow className="hover:bg-transparent border-b border-border/50">
              <TableHead className="text-right text-[10px] text-muted-foreground">BID/ASK</TableHead>
              <TableHead className="text-right text-[10px] text-muted-foreground">IV</TableHead>
              <TableHead className="text-right text-[10px] text-muted-foreground">THEO</TableHead>
              <TableHead className="text-right text-[10px] text-muted-foreground border-r border-border/50">EDGE</TableHead>
              <TableHead className="text-center text-[10px] text-muted-foreground bg-muted/10"></TableHead>
              <TableHead className="text-left text-[10px] text-muted-foreground border-l border-border/50">EDGE</TableHead>
              <TableHead className="text-left text-[10px] text-muted-foreground">THEO</TableHead>
              <TableHead className="text-left text-[10px] text-muted-foreground">IV</TableHead>
              <TableHead className="text-left text-[10px] text-muted-foreground">BID/ASK</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {strikes.map(strike => {
              const call = snapshot.chain.find(q => q.strike === strike && q.type === "call");
              const put = snapshot.chain.find(q => q.strike === strike && q.type === "put");
              const isAtm = Math.abs(strike - snapshot.spot) < 1;

              return (
                <TableRow key={strike} className={`${isAtm ? 'bg-primary/5' : ''} hover:bg-muted/30 transition-colors border-b border-border/20`}>
                  <TableCell className="text-right text-[11px]">
                    {call ? `${formatNumber(call.bid)} / ${formatNumber(call.ask)}` : '-'}
                  </TableCell>
                  <TableCell className="text-right text-[11px] text-muted-foreground">
                    {call ? formatPercent(call.impliedVol) : '-'}
                  </TableCell>
                  <TableCell className="text-right text-[11px] text-muted-foreground">
                    {call ? formatNumber(call.theoValue) : '-'}
                  </TableCell>
                  <TableCell className={`text-right text-[11px] border-r border-border/50 ${call && call.mispricing > 0.1 ? 'text-primary font-bold' : call && call.mispricing < -0.1 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {call ? formatNumber(call.mispricing) : '-'}
                  </TableCell>
                  <TableCell className="text-center font-bold text-[11px] bg-muted/5">
                    {formatNumber(strike, 0)}
                  </TableCell>
                  <TableCell className={`text-left text-[11px] border-l border-border/50 ${put && put.mispricing > 0.1 ? 'text-primary font-bold' : put && put.mispricing < -0.1 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {put ? formatNumber(put.mispricing) : '-'}
                  </TableCell>
                  <TableCell className="text-left text-[11px] text-muted-foreground">
                    {put ? formatNumber(put.theoValue) : '-'}
                  </TableCell>
                  <TableCell className="text-left text-[11px] text-muted-foreground">
                    {put ? formatPercent(put.impliedVol) : '-'}
                  </TableCell>
                  <TableCell className="text-left text-[11px]">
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

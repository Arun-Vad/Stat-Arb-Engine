import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { Lightbulb, ArrowRight, CheckCircle2, Circle, TrendingUp, TrendingDown, Zap, BarChart3 } from "lucide-react";

interface TradeIdea {
  type: "parity" | "vol_meanrev";
  strike: number;
  residual: number;
  callMid?: number;
  putMid?: number;
  fairValue?: number;
  callIv?: number;
  putIv?: number;
  ivZScore?: number;
  recommendation: string;
  expectedPnL: number;
  confidence: number;
  isActive: boolean;
}

export function TradeIdeasPanel() {
  const [ideas, setIdeas] = useState<TradeIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchIdeas = async () => {
      try {
        const resp = await fetch(`/api/trade-ideas`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        setIdeas(data);
        setError(null);
      } catch (err) {
        setError("Failed to load trade ideas");
      } finally {
        setLoading(false);
      }
    };
    fetchIdeas();
    const interval = setInterval(fetchIdeas, 1500);
    return () => clearInterval(interval);
  }, []);

  const activeCount = ideas.filter((i) => i.isActive).length;
  const totalExpectedPnL = ideas.reduce((sum, i) => sum + i.expectedPnL, 0);

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-chart-5/10 flex items-center justify-center">
            <Lightbulb className="w-3.5 h-3.5 text-chart-5" />
          </div>
          TRADE IDEAS
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="font-mono text-[10px] bg-chart-5/10 text-chart-5 border-chart-5/30"
          >
            {ideas.length} IDEAS
          </Badge>
          <Badge
            variant="outline"
            className="font-mono text-[10px] bg-primary/10 text-primary border-primary/30"
          >
            {activeCount} ACTIVE
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-auto">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 bg-muted/20 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-muted-foreground font-mono text-xs">
            {error}
          </div>
        ) : ideas.length === 0 ? (
          <div className="p-6 flex flex-col items-center gap-3 text-muted-foreground">
            <BarChart3 className="w-8 h-8 text-muted-foreground/50" />
            <span className="font-mono text-xs text-center">
              No meaningful deviations detected.
              <br />
              The market is currently fairly priced.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-border/30">
            {ideas.map((idea, idx) => (
              <div
                key={idx}
                className={`p-3 hover:bg-muted/20 transition-colors ${
                  idea.isActive ? "bg-chart-5/5" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center ${
                        idea.type === "parity"
                          ? "bg-chart-2/10"
                          : "bg-chart-3/10"
                      }`}
                    >
                      {idea.type === "parity" ? (
                        <TrendingUp className="w-3.5 h-3.5 text-chart-2" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-chart-3" />
                      )}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-mono text-[11px] font-bold">
                        {idea.type === "parity"
                          ? `PARITY @ ${idea.strike}`
                          : `VOL @ ${idea.strike}`}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {idea.type === "parity"
                          ? `Residual ${idea.residual > 0 ? "+" : ""}${formatNumber(idea.residual, 2)}`
                          : `IV Z-Score ${idea.residual > 0 ? "+" : ""}${formatNumber(idea.residual, 2)}`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {idea.isActive ? (
                      <Badge className="font-mono text-[10px] px-1.5 py-0 h-5 bg-success/10 text-success border-success/30">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        ACTIVE
                      </Badge>
                    ) : (
                      <Badge className="font-mono text-[10px] px-1.5 py-0 h-5 bg-muted/30 text-muted-foreground border-border/30">
                        <Circle className="w-3 h-3 mr-1" />
                        READY
                      </Badge>
                    )}
                    <div className="flex items-center gap-1 text-[10px] font-mono">
                      <span className="text-muted-foreground">CONF</span>
                      <span className="font-bold text-primary">
                        {formatPercent(idea.confidence)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mid prices row */}
                {idea.type === "parity" && (
                  <div className="flex items-center gap-4 mb-2 text-[10px] font-mono text-muted-foreground">
                    <span>
                      C <span className="text-foreground">{formatCurrency(idea.callMid)}</span>
                    </span>
                    <span>
                      P <span className="text-foreground">{formatCurrency(idea.putMid)}</span>
                    </span>
                    <span>
                      FAIR <span className="text-foreground">{formatCurrency(idea.fairValue)}</span>
                    </span>
                    <span>
                      IV C <span className="text-foreground">{formatPercent(idea.callIv)}</span>
                    </span>
                    <span>
                      IV P <span className="text-foreground">{formatPercent(idea.putIv)}</span>
                    </span>
                  </div>
                )}
                {idea.type === "vol_meanrev" && (
                  <div className="flex items-center gap-4 mb-2 text-[10px] font-mono text-muted-foreground">
                    <span>
                      IV C <span className="text-foreground">{formatPercent(idea.callIv)}</span>
                    </span>
                    <span>
                      IV P <span className="text-foreground">{formatPercent(idea.putIv)}</span>
                    </span>
                    <span>
                      Z <span className="text-foreground">{formatNumber(idea.ivZScore, 2)}</span>
                    </span>
                  </div>
                )}

                {/* Recommendation */}
                <div className="flex items-start gap-2 mb-2">
                  <ArrowRight className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />
                  <span className="text-[11px] font-mono leading-tight text-foreground">
                    {idea.recommendation}
                  </span>
                </div>

                {/* Expected PnL */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-mono text-muted-foreground">EXPECTED P&L</span>
                    <span className="text-sm font-mono font-bold text-success">
                      {formatCurrency(idea.expectedPnL)}
                    </span>
                  </div>
                  {idea.expectedPnL > 5000 && (
                    <Badge className="font-mono text-[10px] px-1.5 py-0 h-5 bg-destructive/10 text-destructive border-destructive/30">
                      HIGH CONVICTION
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom summary */}
        {ideas.length > 0 && (
          <div className="p-3 border-t border-border/50 bg-muted/10">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-muted-foreground">TOTAL EXPECTED P&L</span>
              <span className="font-bold text-success">{formatCurrency(totalExpectedPnL)}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

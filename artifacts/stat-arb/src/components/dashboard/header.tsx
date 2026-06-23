import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  useGetEngineStatus, 
  useStartEngine, 
  useStopEngine, 
  useResetEngine,
  getGetEngineStatusQueryKey
} from "@workspace/api-client-react";
import { Play, Square, RotateCcw, Activity } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatNumber } from "@/lib/format";

export function HeaderBar() {
  const { data: status, isLoading } = useGetEngineStatus({
    query: { refetchInterval: 1500, queryKey: getGetEngineStatusQueryKey() }
  });
  const queryClient = useQueryClient();

  const startMutation = useStartEngine({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() })
    }
  });

  const stopMutation = useStopEngine({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() })
    }
  });

  const resetMutation = useResetEngine({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() })
    }
  });

  if (isLoading || !status) {
    return (
      <header className="flex items-center justify-between px-4 py-3 border-b bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-muted animate-pulse" />
          <div className="w-32 h-6 bg-muted animate-pulse rounded" />
        </div>
      </header>
    );
  }

  const isRunning = status.running;
  const isPaper = status.config?.executionMode === "paper";

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b bg-card">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Activity className={`w-5 h-5 ${isRunning ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
          <h1 className="text-lg font-bold font-mono tracking-wider">STAT_ARB</h1>
        </div>

        <div className="h-6 w-px bg-border mx-2" />

        <div className="flex items-center gap-2">
          <Badge variant={isPaper ? "outline" : "destructive"} className={`font-mono ${isPaper ? "text-chart-5 border-chart-5" : "bg-destructive text-destructive-foreground animate-pulse"}`}>
            {isPaper ? "PAPER TRADING" : "LIVE TRADING"}
          </Badge>

          <Badge variant={isRunning ? "default" : "secondary"} className="font-mono">
            {isRunning ? "RUNNING" : "STOPPED"}
          </Badge>

          {status.config?.strategy && (
            <Badge variant="outline" className="font-mono border-primary/50 text-primary">
              {status.config.strategy.toUpperCase()}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex flex-col items-end">
          <span className="text-xs text-muted-foreground font-mono">UNDERLYING</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg">{status.underlyingSymbol}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isRunning ? (
            <Button 
              variant="destructive" 
              size="sm" 
              onClick={() => stopMutation.mutate()}
              disabled={stopMutation.isPending}
              className="font-mono font-bold"
            >
              <Square className="w-4 h-4 mr-2" />
              STOP
            </Button>
          ) : (
            <Button 
              variant="default" 
              size="sm" 
              onClick={() => startMutation.mutate()}
              disabled={startMutation.isPending}
              className="font-mono font-bold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Play className="w-4 h-4 mr-2" />
              START
            </Button>
          )}

          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => resetMutation.mutate()}
            disabled={resetMutation.isPending || isRunning}
            className="font-mono"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            RESET
          </Button>
        </div>
      </div>
    </header>
  );
}

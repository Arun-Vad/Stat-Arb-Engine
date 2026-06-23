import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useGetEngineStatus,
  useStartEngine,
  useStopEngine,
  useResetEngine,
  getGetEngineStatusQueryKey,
} from "@workspace/api-client-react";
import { Play, Square, RotateCcw, Activity, Clock, TrendingUp } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatNumber } from "@/lib/format";
import { useState, useEffect } from "react";

export function HeaderBar() {
  const { data: status, isLoading } = useGetEngineStatus({
    query: { refetchInterval: 1500, queryKey: getGetEngineStatusQueryKey() },
  });
  const queryClient = useQueryClient();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const startMutation = useStartEngine({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() }),
    },
  });

  const stopMutation = useStopEngine({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() }),
    },
  });

  const resetMutation = useResetEngine({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() }),
    },
  });

  if (isLoading || !status) {
    return (
      <header className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-card/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-muted animate-pulse" />
          <div className="w-32 h-6 bg-muted animate-pulse rounded" />
        </div>
      </header>
    );
  }

  const isRunning = status.running;
  const isPaper = status.config?.executionMode === "paper";
  const uptimeSeconds = status.uptimeSeconds ?? 0;
  const uptimeStr = uptimeSeconds < 60
    ? `${uptimeSeconds}s`
    : uptimeSeconds < 3600
      ? `${Math.floor(uptimeSeconds / 60)}m ${uptimeSeconds % 60}s`
      : `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m`;

  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-card/80 backdrop-blur-md sticky top-0 z-50">
      <div className="flex items-center gap-6">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isRunning ? "bg-primary/20" : "bg-muted"}`}>
              <Activity className={`w-5 h-5 ${isRunning ? "text-primary" : "text-muted-foreground"}`} />
            </div>
            {isRunning && (
              <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-success animate-pulse ring-2 ring-background" />
            )}
          </div>
          <div className="flex flex-col">
            <h1 className="text-lg font-bold font-mono tracking-wider leading-none">STAT_ARB</h1>
            <span className="text-[10px] text-muted-foreground font-mono">OPTIONS ENGINE</span>
          </div>
        </div>

        <div className="h-8 w-px bg-border/50" />

        {/* Status Badges */}
        <div className="flex items-center gap-2">
          <Badge
            variant={isPaper ? "outline" : "destructive"}
            className={`font-mono text-xs px-2.5 py-0.5 h-6 ${
              isPaper
                ? "border-chart-5/50 text-chart-5 bg-chart-5/10"
                : "bg-destructive text-destructive-foreground animate-pulse"
            }`}
          >
            {isPaper ? "PAPER" : "LIVE"}
          </Badge>

          <Badge
            variant={isRunning ? "default" : "secondary"}
            className={`font-mono text-xs px-2.5 py-0.5 h-6 ${
              isRunning
                ? "bg-primary/20 text-primary border-primary/50"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <div className={`w-1.5 h-1.5 rounded-full mr-1.5 ${isRunning ? "bg-primary animate-pulse" : "bg-muted-foreground"}`} />
            {isRunning ? "RUNNING" : "STOPPED"}
          </Badge>

          {status.config?.strategy && (
            <Badge
              variant="outline"
              className="font-mono text-xs px-2.5 py-0.5 h-6 border-chart-2/50 text-chart-2 bg-chart-2/10"
            >
              {status.config.strategy.toUpperCase()}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6">
        {/* Stats */}
        <div className="hidden md:flex items-center gap-4 text-xs font-mono text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{uptimeStr}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{formatNumber(status.ticksProcessed ?? 0, 0)} ticks</span>
          </div>
        </div>

        <div className="h-8 w-px bg-border/50" />

        {/* Underlying */}
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-muted-foreground font-mono">UNDERLYING</span>
          <span className="font-bold text-base font-mono">{status.underlyingSymbol}</span>
        </div>

        <div className="h-8 w-px bg-border/50" />

        {/* Controls */}
        <div className="flex items-center gap-2">
          {isRunning ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => stopMutation.mutate()}
              disabled={stopMutation.isPending}
              className="font-mono font-bold text-xs h-8 gap-2"
            >
              <Square className="w-4 h-4" />
              STOP
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={() => startMutation.mutate()}
              disabled={startMutation.isPending}
              className="font-mono font-bold text-xs h-8 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Play className="w-4 h-4" />
              START
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => resetMutation.mutate()}
            disabled={resetMutation.isPending || isRunning}
            className="font-mono text-xs h-8 gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            RESET
          </Button>
        </div>
      </div>
    </header>
  );
}

import { useGetEngineStatus, useUpdateEngineConfig, getGetEngineStatusQueryKey, EngineConfig } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save, Settings2, SlidersHorizontal, Gauge, DollarSign, Timer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";

const configSchema = z.object({
  strategy: z.enum(["parity", "vol_meanrev", "both"]),
  entryZScore: z.coerce.number().min(0).max(10),
  exitZScore: z.coerce.number().min(-5).max(5),
  parityEdgeThreshold: z.coerce.number().min(0),
  maxPositionsPerSignal: z.coerce.number().int().min(1),
  maxConcurrentPositions: z.coerce.number().int().min(1),
  startingCapital: z.coerce.number().min(1000),
  executionMode: z.enum(["paper", "live"]),
  tickIntervalMs: z.coerce.number().min(100),
});

type ConfigFormValues = z.infer<typeof configSchema>;

export function ConfigPanel() {
  const { data: status } = useGetEngineStatus({
    query: { refetchInterval: 5000, queryKey: getGetEngineStatusQueryKey() }
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateMutation = useUpdateEngineConfig({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetEngineStatusQueryKey() });
        toast({
          title: "Configuration Saved",
          description: "Engine parameters updated successfully.",
        });
      },
      onError: (err) => {
        toast({
          variant: "destructive",
          title: "Error saving config",
          description: String(err),
        });
      }
    }
  });

  const form = useForm<ConfigFormValues>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      strategy: "both",
      entryZScore: 2.0,
      exitZScore: 0.5,
      parityEdgeThreshold: 0.75,
      maxPositionsPerSignal: 10,
      maxConcurrentPositions: 8,
      startingCapital: 1000000,
      executionMode: "paper",
      tickIntervalMs: 1500,
    }
  });

  const isInitialized = useRef(false);

  useEffect(() => {
    if (status?.config && !isInitialized.current) {
      form.reset(status.config);
      isInitialized.current = true;
    }
  }, [status, form]);

  function onSubmit(data: ConfigFormValues) {
    updateMutation.mutate({ data });
  }

  return (
    <Card className="bg-card/50 border-border/50 hover:border-border/80 transition-all duration-300 h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b border-border/50">
        <CardTitle className="text-sm font-mono flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center">
            <Settings2 className="w-3.5 h-3.5 text-primary" />
          </div>
          ENGINE CONFIGURATION
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 flex-1 overflow-auto">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 font-mono text-xs">

            {/* Section: Execution */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase tracking-wider">
                <SlidersHorizontal className="w-3 h-3" />
                Execution
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="executionMode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">MODE</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-8 text-xs bg-muted/30 border-border/50">
                            <SelectValue placeholder="Select mode" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="paper">PAPER TRADING</SelectItem>
                          <SelectItem value="live" className="text-destructive font-bold">LIVE TRADING</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="strategy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">STRATEGY</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-8 text-xs bg-muted/30 border-border/50">
                            <SelectValue placeholder="Select strategy" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="both">ALL (BOTH)</SelectItem>
                          <SelectItem value="parity">PARITY ONLY</SelectItem>
                          <SelectItem value="vol_meanrev">VOL MEAN REV</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <Separator className="bg-border/50" />

            {/* Section: Thresholds */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase tracking-wider">
                <Gauge className="w-3 h-3" />
                Thresholds
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="entryZScore"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">ENTRY Z-SCORE</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.1" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="exitZScore"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">EXIT Z-SCORE</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.1" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="parityEdgeThreshold"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">MIN EDGE ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <Separator className="bg-border/50" />

            {/* Section: Sizing & Timing */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase tracking-wider">
                <DollarSign className="w-3 h-3" />
                Sizing & Timing
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="maxPositionsPerSignal"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">QTY / SIGNAL</FormLabel>
                      <FormControl>
                        <Input type="number" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxConcurrentPositions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">MAX OPEN</FormLabel>
                      <FormControl>
                        <Input type="number" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="tickIntervalMs"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">TICK (MS)</FormLabel>
                      <FormControl>
                        <Input type="number" step="100" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="startingCapital"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] text-muted-foreground">CAPITAL</FormLabel>
                      <FormControl>
                        <Input type="number" className="h-8 text-xs bg-muted/30 border-border/50" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full font-mono text-xs h-8 bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm"
              disabled={updateMutation.isPending || !form.formState.isDirty}
            >
              <Save className="w-3.5 h-3.5 mr-2" />
              {updateMutation.isPending ? "SAVING..." : "SAVE CONFIGURATION"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

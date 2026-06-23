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
import { Save, Settings2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
      parityEdgeThreshold: 0.05,
      maxPositionsPerSignal: 5,
      maxConcurrentPositions: 20,
      startingCapital: 100000,
      executionMode: "paper",
      tickIntervalMs: 1000,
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
    <Card className="bg-card h-full flex flex-col border-primary/20">
      <CardHeader className="py-3 px-4 border-b border-border/50 bg-muted/20">
        <CardTitle className="text-sm font-mono flex items-center gap-2 text-primary">
          <Settings2 className="w-4 h-4" />
          ENGINE CONFIGURATION
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 flex-1 overflow-auto">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 font-mono text-xs">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="executionMode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">EXECUTION MODE</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-8 text-xs bg-muted/30">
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
                    <FormLabel className="text-[10px] text-muted-foreground">ACTIVE STRATEGY</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-8 text-xs bg-muted/30">
                          <SelectValue placeholder="Select strategy" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="both">ALL (BOTH)</SelectItem>
                        <SelectItem value="parity">PARITY ARB ONLY</SelectItem>
                        <SelectItem value="vol_meanrev">VOL MEAN REV ONLY</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="entryZScore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">ENTRY Z-SCORE</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.1" className="h-8 text-xs bg-muted/30" {...field} />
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
                      <Input type="number" step="0.1" className="h-8 text-xs bg-muted/30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="parityEdgeThreshold"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">MIN EDGE ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" className="h-8 text-xs bg-muted/30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tickIntervalMs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">TICK INTERVAL (MS)</FormLabel>
                    <FormControl>
                      <Input type="number" step="100" className="h-8 text-xs bg-muted/30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="maxPositionsPerSignal"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">QTY / SIGNAL</FormLabel>
                    <FormControl>
                      <Input type="number" className="h-8 text-xs bg-muted/30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maxConcurrentPositions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] text-muted-foreground">MAX OPEN POS</FormLabel>
                    <FormControl>
                      <Input type="number" className="h-8 text-xs bg-muted/30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <Button 
              type="submit" 
              className="w-full font-mono text-xs h-8 bg-primary/20 text-primary hover:bg-primary/30 border border-primary/50"
              disabled={updateMutation.isPending || !form.formState.isDirty}
            >
              <Save className="w-3 h-3 mr-2" />
              {updateMutation.isPending ? "SAVING..." : "SAVE CONFIGURATION"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

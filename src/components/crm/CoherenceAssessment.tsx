
	import { useState, useEffect, useRef } from "react";
import { Activity, ChevronDown, Heart, Brain, RotateCcw, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { showSuccess, showError } from "@/utils/toast";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

interface CoherenceAssessmentProps {
  appointmentId: string;
  initialHeartRate: number | null | undefined;
  initialBreathRate: number | null | undefined;
  initialCoherenceScore: number | null | undefined;
  onUpdate: () => void;
  onSave?: (data: { heart_rate: number; breath_rate: number; coherence_score: number }) => Promise<void>;
  history?: any[];
  /** Drop the card chrome when the parent already provides a surface. */
  flat?: boolean;
}

const CoherenceAssessment = ({ 
  appointmentId, 
  initialHeartRate, 
  initialBreathRate, 
  initialCoherenceScore,
  onUpdate,
  onSave,
  history = [],
  flat = false
}: CoherenceAssessmentProps) => {
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  
  const [heartRateRaw, setHeartRateRaw] = useState<string>(initialHeartRate ? (initialHeartRate / 2).toString() : '');
  const [breathRateRaw, setBreathRateRaw] = useState<string>(initialBreathRate ? (initialBreathRate / 2).toString() : '');
  
  const heartRate = heartRateRaw ? parseInt(heartRateRaw) * 2 : 0;
  const breathRate = breathRateRaw ? parseInt(breathRateRaw) * 2 : 0;
  
  const [calculatedScore, setCalculatedScore] = useState<number | null>(initialCoherenceScore || null);

  const [heartTimer, setHeartTimer] = useState(30);
  const [breathTimer, setBreathTimer] = useState(30);
  const [heartTimerRunning, setHeartTimerRunning] = useState(false);
  const [breathTimerRunning, setBreathTimerRunning] = useState(false);
  const heartIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const breathIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const pastRates = history
    .filter((a: any) => a.heart_rate != null || a.breath_rate != null || a.coherence_score != null)
    .slice(0, 5)
    .map((a: any) => ({
      date: new Date(a.date),
      heart: a.heart_rate,
      breath: a.breath_rate,
      coherence: a.coherence_score,
    }));

  useEffect(() => {
    if (heartTimerRunning && heartTimer > 0) {
      heartIntervalRef.current = setInterval(() => {
        setHeartTimer(prev => prev <= 1 ? (setHeartTimerRunning(false), 0) : prev - 1);
      }, 1000);
    } else if (heartIntervalRef.current) clearInterval(heartIntervalRef.current);
    return () => { if (heartIntervalRef.current) clearInterval(heartIntervalRef.current); };
  }, [heartTimerRunning, heartTimer]);

  useEffect(() => {
    if (breathTimerRunning && breathTimer > 0) {
      breathIntervalRef.current = setInterval(() => {
        setBreathTimer(prev => prev <= 1 ? (setBreathTimerRunning(false), 0) : prev - 1);
      }, 1000);
    } else if (breathIntervalRef.current) clearInterval(breathIntervalRef.current);
    return () => { if (breathIntervalRef.current) clearInterval(breathIntervalRef.current); };
  }, [breathTimerRunning, breathTimer]);

  const calculateCoherence = () => {
    if (!heartRate || !breathRate || breathRate === 0) {
      showError("Enter valid rates first");
      return;
    }
    setCalculatedScore(heartRate / breathRate);
  };

  const handleSave = async () => {
    if (calculatedScore === null) return;
    setLoading(true);
    try {
      if (onSave) {
        await onSave({
          heart_rate: heartRate,
          breath_rate: breathRate,
          coherence_score: calculatedScore
        });
      } else if (appointmentId && appointmentId !== "temp") {
        const { error } = await supabase
          .from("appointments")
          .update({ heart_rate: heartRate, breath_rate: breathRate, coherence_score: calculatedScore })
          .eq("id", appointmentId);

        if (error) throw error;
        showSuccess("Coherence saved.");
        onUpdate();
      }
    } catch (error: any) {
      showError(error.message || "Failed to save.");
    } finally {
      setLoading(false);
    }
  };

  const executeReset = async () => {
    setShowResetConfirm(false);
    setLoading(true);
    try {
      if (appointmentId && appointmentId !== "temp") {
        await supabase.from("appointments").update({ heart_rate: null, breath_rate: null, coherence_score: null }).eq("id", appointmentId);
      }
      setHeartRateRaw(''); setBreathRateRaw(''); setCalculatedScore(null);
      showSuccess("Reset complete.");
      onUpdate();
    } catch (error: any) {
      showError(error.message || "Failed to reset.");
    } finally {
      setLoading(false);
    }
  };

  const isCoherent = calculatedScore !== null && Math.abs(calculatedScore - Math.round(calculatedScore)) < 0.01;
  const hasSavedData = initialCoherenceScore !== null || initialHeartRate !== null || initialBreathRate !== null;

  return (
    <div className={cn(!flat && "overflow-hidden rounded-xl border border-border/60 bg-card")}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <div className={cn(
            "flex cursor-pointer items-center justify-between gap-3 p-4 transition-colors",
            isOpen ? "bg-muted/50" : "hover:bg-muted/30",
            calculatedScore && !isOpen && (isCoherent ? "bg-primary/[0.06]" : "bg-destructive/10")
          )}>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Activity size={16} />
              </div>
              <div>
                <h3 className="text-[13px] font-semibold tracking-tight text-foreground">Coherence</h3>
                <p className="text-[12px] text-muted-foreground">
                  {calculatedScore !== null 
                    ? `Score: ${calculatedScore.toFixed(2)}` 
                    : "Not yet recorded"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {calculatedScore !== null && (
                <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{calculatedScore.toFixed(2)}</span>
              )}
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", isOpen && "rotate-180")} />
              </div>
            </div>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="space-y-5 border-t border-border/60 p-4 animate-in fade-in slide-in-from-top-1 duration-300 sm:p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Heart Rate */}
              <div className={cn("rounded-lg p-4 transition-colors", heartTimerRunning ? "bg-destructive/10" : "bg-muted/40")}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Heart size={14} className={cn("text-destructive", heartTimerRunning && "animate-pulse")} />
                    <span className="text-[12px] font-medium text-muted-foreground">Heart (30s)</span>
                  </div>
                  <span className="text-[18px] font-semibold tabular-nums text-foreground">{heartTimer}s</span>
                </div>
                <div className="flex gap-2">
                  <Input type="number" placeholder="Count" value={heartRateRaw} onChange={(e) => setHeartRateRaw(e.target.value)} className="h-9 rounded-lg bg-card text-center text-[16px] font-semibold md:text-[13px]" />
                  <Button onClick={() => { setHeartTimer(30); setHeartTimerRunning(!heartTimerRunning); }} variant={heartTimerRunning ? "outline" : "default"} className="h-9 rounded-lg px-3 text-[12px] font-medium">
                    {heartTimerRunning ? "Stop" : "Start"}
                  </Button>
                </div>
              </div>

              {/* Breath Rate */}
              <div className={cn("rounded-lg p-4 transition-colors", breathTimerRunning ? "bg-primary/10" : "bg-muted/40")}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain size={14} className={cn("text-primary", breathTimerRunning && "animate-pulse")} />
                    <span className="text-[12px] font-medium text-muted-foreground">Breath (30s)</span>
                  </div>
                  <span className="text-[18px] font-semibold tabular-nums text-foreground">{breathTimer}s</span>
                </div>
                <div className="flex gap-2">
                  <Input type="number" placeholder="Count" value={breathRateRaw} onChange={(e) => setBreathRateRaw(e.target.value)} className="h-9 rounded-lg bg-card text-center text-[16px] font-semibold md:text-[13px]" />
                  <Button onClick={() => { setBreathTimer(30); setBreathTimerRunning(!breathTimerRunning); }} variant={breathTimerRunning ? "outline" : "default"} className="h-9 rounded-lg px-3 text-[12px] font-medium">
                    {breathTimerRunning ? "Stop" : "Start"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-4">
              {pastRates.length > 0 && (
                <div className="w-full space-y-2">
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <Activity size={12} />
                    <span>Previous sessions</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {pastRates.map((entry: any, i: number) => (
                      <div key={i} className="rounded-lg border border-border/60 bg-muted/40 p-2 text-center">
                        <div className="text-[11px] tabular-nums text-muted-foreground">{format(entry.date, 'M/d')}</div>
                        {entry.coherence != null ? (
                          <div className="text-[13px] font-semibold tabular-nums text-foreground">{entry.coherence.toFixed(2)}</div>
                        ) : (
                          <div className="text-[12px] tabular-nums text-muted-foreground">{entry.heart && entry.breath ? `${entry.heart}/${entry.breath}` : '—'}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="w-full space-y-1 rounded-lg border border-border/60 bg-muted/40 p-3 text-[12px] leading-relaxed text-muted-foreground">
                <p><strong className="font-medium text-foreground">How to measure:</strong></p>
                <p>1. Press "Start" for Heart — count beats you feel in 30 seconds. Multiply by 2 for BPM.</p>
                <p>2. Press "Start" for Breath — count full breath cycles in 30 seconds. Multiply by 2.</p>
                <p>3. Click "Calculate" to get the coherence ratio (HR / BR). Ideal: <strong className="font-medium text-primary-strong">4.5–5.5</strong></p>
              </div>

              {calculatedScore !== null && (
                <div className="text-center animate-in zoom-in-95 duration-300">
                  <p className="mb-1 text-[12px] font-medium text-muted-foreground">Ratio</p>
                  <div className="text-[18px] font-semibold tabular-nums text-foreground">{calculatedScore.toFixed(2)}</div>
                  <Badge className={cn("mt-2 border text-[11px] font-medium", isCoherent ? "border-primary/30 bg-primary/10 text-primary-strong" : "border-destructive/30 bg-destructive/10 text-destructive-strong")}>
                    {isCoherent ? "Coherent" : "Discordant"}
                  </Badge>
                </div>
              )}

              <div className="flex w-full gap-2">
                <Button onClick={calculateCoherence} className="h-9 flex-1 rounded-lg text-[13px] font-medium">
                  Calculate
                </Button>
                {calculatedScore !== null && (
                  <Button onClick={handleSave} disabled={loading} className="h-9 rounded-lg px-4 text-[13px] font-medium">
                    {loading ? <Loader2 className="animate-spin" /> : "Save"}
                  </Button>
                )}
                {hasSavedData && (
                  <Button variant="ghost" size="icon" aria-label="Reset coherence data" title="Reset coherence data" onClick={() => setShowResetConfirm(true)} className="h-9 w-9 rounded-lg text-destructive-strong hover:bg-destructive/10">
                    <RotateCcw size={14} />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <ConfirmDialog
        open={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        title="Reset coherence data?"
        description="This will clear all heart rate, breath rate, and coherence score data for this session."
        confirmLabel="Reset"
        onConfirm={executeReset}
      />
    </div>
  );
};

export default CoherenceAssessment;
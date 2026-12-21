
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Calculator,
  Clock,
  Zap,
  Info,
  RefreshCw,
  Calendar,
  TrendingUp,
  Baby,
  Brain,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CranialNerveHomeworkTool = () => {
  const [threshold, setThreshold] = useState<string>("");
  const [unit, setUnit] = useState<'reps' | 'seconds'>('seconds');
  const [mode, setMode] = useState<'nerve' | 'reflex'>('nerve');

  const thresholdNum = parseInt(threshold) || 0;
  const week1Value = Math.floor(thresholdNum * 0.7) || 0;
  const week2Value = week1Value * 2;
  const week3Value = week2Value * 2;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
        <CardHeader className="bg-indigo-600 text-primary-foreground p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-card/20 flex items-center justify-center shadow-inner">
                <Calculator size={24} />
              </div>
              <div>
                <CardTitle className="text-2xl font-semibold">Neurological Rehab Planner</CardTitle>
                <p className="text-indigo-100 text-xs font-bold uppercase tracking-[0.14em]">3-Week Integration Protocol</p>
              </div>
            </div>
            <div className="flex bg-card/10 p-1 rounded-xl border border-primary-foreground/20">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setMode('nerve')}
                className={cn("rounded-lg h-8 text-[11px] font-semibold", mode === 'nerve' ? "bg-card text-indigo-600" : "text-primary-foreground hover:bg-card/10")}
              >
                <Zap size={14} className="mr-1.5" /> Nerve
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setMode('reflex')}
                className={cn("rounded-lg h-8 text-[11px] font-semibold", mode === 'reflex' ? "bg-card text-indigo-600" : "text-primary-foreground hover:bg-card/10")}
              >
                <Baby size={14} className="mr-1.5" /> Reflex
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-8 space-y-8">
          <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl flex items-start gap-3">
            <Info size={18} className="text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-primary font-medium leading-relaxed">
              {mode === 'nerve' 
                ? "Find the client's level — the rep where the circuit blows (inhibition). Prescribe just below it: 70% of that value for Week 1 (e.g. level 3 → 2 reps). Homework is only for the priorities you corrected."
                : "For reflexes, prescribe the specific integration movement. Use the same 3-week progression to ensure the pathway remains strong."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="space-y-4">
                <label className="text-xs font-medium text-muted-foreground">1. Measurement Unit</label>
                <div className="flex gap-2">
                  <Button 
                    variant={unit === 'seconds' ? 'default' : 'outline'}
                    onClick={() => setUnit('seconds')}
                    className="flex-1 rounded-xl h-12 font-bold"
                  >
                    <Clock size={16} className="mr-2" /> Seconds
                  </Button>
                  <Button 
                    variant={unit === 'reps' ? 'default' : 'outline'}
                    onClick={() => setUnit('reps')}
                    className="flex-1 rounded-xl h-12 font-bold"
                  >
                    <RefreshCw size={16} className="mr-2" /> Reps
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">2. Level (Rep/Time Where the Circuit Blows)</label>
                <Input 
                  type="number" 
                  placeholder={`e.g. 10 ${unit}`}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="h-14 rounded-2xl border-2 border-border/50 text-xl font-semibold text-center focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-medium text-muted-foreground">3. 3-Week Progression Plan</label>
              <div className="grid grid-cols-1 gap-3">
                {[
                  { week: 1, val: week1Value, label: "Just below threshold (70%)", color: "bg-indigo-50 border-indigo-100 text-indigo-700" },
                  { week: 2, val: week2Value, label: "Double Week 1", color: "bg-primary/5 border-primary/20 text-primary-strong" },
                  { week: 3, val: week3Value, label: "Double Week 2", color: "bg-primary/10 border-primary/25 text-primary-strong" }
                ].map((w) => (
                  <div key={w.week} className={cn("p-4 rounded-2xl border-2 flex items-center justify-between", w.color)}>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-70">Week {w.week}</p>
                      <p className="text-xs font-bold">{w.label}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-semibold tabular-nums">{w.val}</span>
                      <span className="text-[10px] font-semibold uppercase ml-1 opacity-70">{unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-border/50 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 bg-foreground text-primary-foreground rounded-2xl space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10"><Clock size={40} /></div>
              <h4 className="text-[10px] font-semibold text-indigo-400 uppercase tracking-[0.14em] flex items-center gap-2">
                <Clock size={14} /> Frequency
              </h4>
              <p className="text-lg font-bold leading-tight">Every 30–60 min.</p>
              <p className="text-[10px] text-muted-foreground font-medium">A couple of reps each time — keep the drill top of mind.</p>
            </div>

            <div className="p-5 bg-foreground text-primary-foreground rounded-2xl space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10"><Calendar size={40} /></div>
              <h4 className="text-[10px] font-semibold text-indigo-400 uppercase tracking-[0.14em] flex items-center gap-2">
                <Calendar size={14} /> Duration
              </h4>
              <p className="text-lg font-bold leading-tight">3 weeks — then retest.</p>
              <p className="text-[10px] text-muted-foreground font-medium">Double weekly until it integrates (e.g. 2 → 4 → 8 reps).</p>
            </div>

            <div className="p-5 bg-foreground text-primary-foreground rounded-2xl space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10"><TrendingUp size={40} /></div>
              <h4 className="text-[10px] font-semibold text-indigo-400 uppercase tracking-[0.14em] flex items-center gap-2">
                <TrendingUp size={14} /> Progression
              </h4>
              <p className="text-lg font-bold leading-tight">Double each week.</p>
              <p className="text-[10px] text-muted-foreground font-medium">If it tests clear, double the reps/time; retest to confirm integration.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="p-8 bg-amber-50 rounded-2xl border-2 border-amber-100 flex items-start gap-6">
        <div className="w-14 h-14 rounded-2xl bg-amber-500 text-primary-foreground flex items-center justify-center shadow-xl shrink-0">
          <Brain size={32} />
        </div>
        <div className="space-y-2">
          <h4 className="text-xl font-semibold text-amber-900">Clinical Insight</h4>
          <p className="text-amber-800 font-medium leading-relaxed italic">
            "Correcting fixes where the issue is; homework is 'deadlifts for the cranial nerve' — progressive overload of the weak circuit. Find their level, then prescribe just below it. One drill, a couple of reps: teach it once and film it (e.g. Loom) so they rewatch instead of trying to remember."
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 bg-muted/50 border border-border rounded-2xl space-y-2">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Match the position</h4>
          <p className="text-xs font-medium text-foreground leading-relaxed">
            Lying → quadruped → seated → standing is easier → harder. Prescribe in a position the client is stable in — don't over-challenge, or they dysregulate and don't realise why.
          </p>
        </div>
        <div className="p-5 bg-muted/50 border border-border rounded-2xl space-y-2">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">One-sided? Almost always</h4>
          <p className="text-xs font-medium text-foreground leading-relaxed">
            Do the weak-side reps first, then a couple of both-sides-together reps — activate the weak one, then get them working together without disintegrating.
          </p>
        </div>
        <div className="p-5 bg-muted/50 border border-border rounded-2xl space-y-2">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Only corrected priorities</h4>
          <p className="text-xs font-medium text-foreground leading-relaxed">
            If many nerves flag, align the hierarchy — usually only 2–3 need correcting. Don't chase the rest; prescribe homework only for the ones you corrected.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CranialNerveHomeworkTool;
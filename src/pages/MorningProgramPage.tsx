
import EmptyState from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useState, useEffect } from 'react';
import AppLayout from '@/components/crm/AppLayout';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

import PractitionerGrounding from '@/components/crm/PractitionerGrounding';
import HeartMathBreathing from '@/components/crm/HeartMathBreathing';
import PractitionerVitals from '@/components/crm/PractitionerVitals';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sun,
  Coffee,
  Wind,
  Activity,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Zap,
  Target,
  Play,
  Lock,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isToday } from 'date-fns';
import { showSuccess } from '@/utils/toast';
import { motion, AnimatePresence } from 'framer-motion';
import { clickableProps } from '@/lib/a11y';

const STORAGE_KEY = "rk_morning_program";

const RITUAL_STEPS = [
  { id: 'grounding', label: 'Grounding & presence', icon: Wind, color: 'text-primary', bg: 'bg-primary/10', desc: '60s centering to shift into a neutral clinical state.' },
  { id: 'physiology', label: 'Physiological readiness', icon: Coffee, color: 'text-primary', bg: 'bg-primary/10', desc: 'L-Theanine, hydration, and nutritional support.' },
  { id: 'movement', label: 'Neurological wake-up', icon: Activity, color: 'text-primary-strong', bg: 'bg-primary/10', desc: 'Qigong: Dragon whips its tail (2–3 mins).' },
  { id: 'centering', label: 'Switching check', icon: Zap, color: 'text-chart-destructive', bg: 'bg-chart-destructive/10', desc: 'Check K27 points to ensure you are not neurologically switched.' },
  { id: 'coherence', label: 'Heart-brain coherence', icon: Sparkles, color: 'text-chart-primary', bg: 'bg-chart-primary/10', desc: '4/6 HeartMath rhythm to sync your autonomic system.' },
  { id: 'vitals', label: 'Self-monitoring', icon: Target, color: 'text-chart-primary', bg: 'bg-chart-primary/10', desc: 'Log your own BOLT and Coherence scores.' },
];

const MorningProgramPage = () => {
  const [completedTasks, setCompletedTasks] = useState<string[]>([]);
  const [ritualMode, setRitualMode] = useState<string | null>(null);
  const [intention, setIntention] = useState("");
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const { tasks, date, intention: savedIntention } = JSON.parse(saved);
        if (isToday(new Date(date))) {
          setCompletedTasks(tasks);
          setIntention(savedIntention || "");
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // Corrupt or pre-versioned payload — fall back to a fresh day.
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  const saveState = (tasks: string[], newIntention?: string) => {
    const state = { 
      tasks, 
      date: new Date().toISOString(),
      intention: newIntention !== undefined ? newIntention : intention
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  };

  const toggleTask = (id: string) => {
    const newTasks = completedTasks.includes(id)
      ? completedTasks.filter(t => t !== id)
      : [...completedTasks, id];
    
    setCompletedTasks(newTasks);
    saveState(newTasks);
    
    if (newTasks.length === RITUAL_STEPS.length) {
      showSuccess("Morning Program Complete! You are ready for your day.");
    }
  };

  const handleIntentionSave = (val: string) => {
    setIntention(val);
    saveState(completedTasks, val);
  };

  const executeReset = () => {
    setShowResetConfirm(false);
    setCompletedTasks([]);
    setIntention("");
    localStorage.removeItem(STORAGE_KEY);
  };


  return (
    <AppLayout>
      <div className="w-full py-6 animate-in fade-in duration-700 space-y-6">

        <PageHeader
          icon={Sun}
          title="Morning Program"
          subtitle="Establish your clinical state before the first session."
          actions={
            <Button variant="ghost" size="sm" onClick={() => setShowResetConfirm(true)} className="h-8 text-[12px] font-medium text-muted-foreground hover:text-destructive">
              <RotateCcw size={14} className="mr-1.5" /> Reset daily
            </Button>
          }
        />

        {/* Daily intention */}
        <Card className="rounded-2xl border border-border bg-card shadow-xs">
          <CardContent className="space-y-3 p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Target size={15} className="text-primary" />
              <h3 className="text-[13px] font-medium text-muted-foreground">Today’s intention</h3>
            </div>
            <textarea 
              value={intention}
              onChange={(e) => handleIntentionSave(e.target.value)}
              placeholder="What is your primary focus as a practitioner today?"
              className="min-h-[72px] w-full resize-none border-none bg-transparent font-serif text-[18px] leading-snug tracking-[-0.01em] text-foreground outline-none placeholder:text-muted-foreground/50 focus:ring-0 md:text-[22px]"
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Ritual steps */}
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[13px] font-semibold tracking-tight text-foreground">The protocol</h3>
              <Badge variant="outline" className="border-transparent bg-primary/10 font-medium tabular-nums text-primary-strong">{completedTasks.length} / {RITUAL_STEPS.length} done</Badge>
            </div>

            <div className="space-y-2">
              {RITUAL_STEPS.map((step) => (
                <div
                  key={step.id}
                  {...clickableProps(() => toggleTask(step.id))}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all duration-300 cursor-pointer group",
                    completedTasks.includes(step.id) 
                      ? "bg-primary/[0.06] border-primary/25" 
                      : "bg-card border-border hover:border-primary/30"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all duration-300",
                      completedTasks.includes(step.id) ? "bg-primary text-primary-foreground" : cn("bg-muted", step.color)
                    )}>
                      <step.icon size={18} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-[13px] font-semibold text-foreground">
                        {step.label}
                      </span>
                      <p className="text-[12px] leading-snug text-muted-foreground">{step.desc}</p>
                    </div>
                  </div>
                  
                  <div className="flex shrink-0 items-center gap-2">
                    {['grounding', 'coherence', 'vitals'].includes(step.id) && !completedTasks.includes(step.id) && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={(e) => { e.stopPropagation(); setRitualMode(step.id); }}
                        className="h-8 rounded-lg px-2.5 text-[12px] font-medium text-primary-strong"
                      >
                        <Play size={12} className="mr-1 fill-current" /> Launch
                      </Button>
                    )}
                    <div className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border transition-all",
                      completedTasks.includes(step.id) ? "border-primary bg-primary text-primary-foreground" : "border-border group-hover:border-primary"
                    )}>
                      {completedTasks.includes(step.id) && <CheckCircle2 size={14} />}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-foreground">
                <Activity size={15} className="text-primary" />
                <h4 className="text-[13px] font-semibold tracking-tight">Qigong: Dragon whips its tail</h4>
              </div>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Stand with feet shoulder-width apart. Gently rotate your torso from side to side, letting your arms swing freely and tap your lower back and abdomen. This stimulates the kidneys and wakes up the spinal cord.
              </p>
              <div className="flex items-center gap-1.5 pt-1 text-[11px] font-medium text-primary-strong">
                <CheckCircle2 size={12} /> 2–3 minutes recommended
              </div>
            </div>
          </div>

          {/* Active tool column */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {ritualMode ? (
                <motion.div 
                  key="ritual-tool"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-5"
                >
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-[13px] font-semibold tracking-tight text-foreground">Active ritual</h3>
                    <Button variant="ghost" size="sm" onClick={() => setRitualMode(null)} className="h-8 text-[12px] text-muted-foreground hover:text-foreground">
                      <X size={14} className="mr-1.5" /> Exit tool
                    </Button>
                  </div>

                  {ritualMode === 'grounding' && (
                    <PractitionerGrounding 
                      onComplete={() => { toggleTask('grounding'); setRitualMode(null); }} 
                      onCancel={() => setRitualMode(null)}
                    />
                  )}
                  {ritualMode === 'coherence' && (
                    <HeartMathBreathing 
                      onComplete={() => { toggleTask('coherence'); setRitualMode(null); }}
                      onCancel={() => setRitualMode(null)}
                    />
                  )}
                  {ritualMode === 'vitals' && (
                    <PractitionerVitals 
                      onComplete={() => { toggleTask('vitals'); setRitualMode(null); }}
                    />
                  )}
                </motion.div>
              ) : (
                <motion.div 
                  key="ritual-overview"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-5"
                >
                  <div className="rounded-2xl border border-dashed border-border bg-card/60">
                    <EmptyState
                      icon={Lock}
                      title="Ritual focus"
                      description="Choose a step from the protocol to begin your focused preparation."
                    />
                  </div>

                  <div className="flex items-start gap-4 rounded-2xl border border-primary/10 bg-primary/5 p-5 sm:p-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
                      <ShieldCheck size={20} />
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-[13px] font-semibold tracking-tight text-foreground">The practitioner’s state</h4>
                      <p className="text-[15px] italic leading-relaxed text-muted-foreground">
                        “Your state is the most powerful tool in the room. If you are not grounded and coherent, you cannot accurately read the client’s system. Be your own No.1 client first.”
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        title="Reset Morning Program"
        description="Reset your morning progress?"
        onConfirm={executeReset}
      />
    </AppLayout>
  );
};

export default MorningProgramPage;

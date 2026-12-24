import { useState } from "react";
import { Brain, Check, ThumbsUp, ThumbsDown, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const CYCLE_LABELS: Record<number, string> = {
  0: 'Feel the belief in your body',
  1: 'Follow the sensation deeper',
  2: 'Identify the desired state',
  3: 'Embody the alternative',
  4: 'Deepen the new feeling',
};

const CYCLE_PROMPTS: Record<number, string> = {
  0: 'What do you notice? Where is it in the body? What sensation?',
  1: 'What do you notice now? Is it changing, moving, shifting?',
  2: 'What would you rather feel instead?',
  3: 'Feel that new state. What do you notice in the body now?',
  4: 'Let that feeling expand. What do you notice?',
};

const getCyclePrompt = (stepIdx: number, belief: string): string => {
  const trimmed = belief.trim();
  if (!trimmed) return CYCLE_PROMPTS[stepIdx];
  switch (stepIdx) {
    case 0: return `Feel yourself believing "${trimmed}". What do you notice? Where is it in the body? What sensation?`;
    case 1: return `Stay with that. Follow the sensation deeper. What do you notice now? Is it changing, moving, shifting?`;
    case 2: return `What would you rather feel instead of "${trimmed}"?`;
    case 3: return `Now feel that new state. What do you notice in the body now?`;
    case 4: return `Let that new feeling expand. What do you notice?`;
    default: return CYCLE_PROMPTS[stepIdx];
  }
};

const CYCLE_LETTERS: Record<number, string> = { 0: 'A', 1: 'B', 2: 'C', 3: 'D', 4: 'E' };

type CheckpointId = 'F' | 'G' | 'H';

interface LimitingBeliefsSelfWorkProps {
  onComplete: (summary: string) => void;
}

export default function LimitingBeliefsSelfWork({ onComplete }: LimitingBeliefsSelfWorkProps) {
  const [belief, setBelief] = useState('');
  const [cycleStep, setCycleStep] = useState(0);
  const [responses, setResponses] = useState<Record<number, string>>({ 0: '', 1: '', 2: '', 3: '', 4: '' });
  const [checkpoint, setCheckpoint] = useState<CheckpointId | null>(null);
  const [phase, setPhase] = useState<'input' | 'cycle' | 'checkpoint' | 'complete'>('input');
  const [rounds, setRounds] = useState(1);

  const handleStart = () => {
    if (!belief.trim()) return;
    setPhase('cycle');
    setCycleStep(0);
    setResponses({ 0: '', 1: '', 2: '', 3: '', 4: '' });
    setCheckpoint(null);
  };

  const handleResponse = (value: string) => {
    setResponses(prev => ({ ...prev, [cycleStep]: value }));
  };

  const handleNext = () => {
    if (cycleStep < 4) {
      setCycleStep(prev => prev + 1);
    } else {
      // All A-E filled, go to checkpoint
      setPhase('checkpoint');
      setCheckpoint('F');
    }
  };

  const handleCheckpoint = (result: 'Yes' | 'No') => {
    if (result === 'Yes') {
      // Belief still holds, loop
      setRounds(r => r + 1);
      setPhase('cycle');
      setCycleStep(0);
      setResponses({ 0: '', 1: '', 2: '', 3: '', 4: '' });
      setCheckpoint(null);
    } else {
      // Belief dissolved
      setPhase('complete');
    }
  };

  const handleComplete = () => {
    const summary = `Limiting Beliefs: "${belief}" — ${rounds} round(s) completed`;
    onComplete(summary);
  };

  // INPUT PHASE
  if (phase === 'input') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl p-4 bg-card border border-border">
          <h2 className="text-[17px] font-semibold tracking-tight mb-1 text-foreground">Limiting beliefs</h2>
          <p className="text-[12px] text-muted-foreground">A-E cycle: Feel → Follow → Identify → Embody → Deepen</p>
        </div>
        <div className="rounded-xl p-4 bg-card border border-border">
          <label className="text-[11px] font-medium text-muted-foreground block mb-2">Limiting belief</label>
          <textarea
            value={belief}
            onChange={(e) => setBelief(e.target.value)}
            placeholder="I am not lovable… I am not enough… I am not safe…"
            className="w-full h-24 rounded-lg bg-background border border-border text-foreground p-3 text-[16px] md:text-[13px] resize-none focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          />
          <p className="text-[12px] mt-2 text-muted-foreground">State the belief you want to dissolve.</p>
        </div>
        <button
          onClick={handleStart}
          disabled={!belief.trim()}
          className={cn("w-full rounded-lg py-3 px-5 text-[13px] font-medium transition-all min-h-[48px] touch-manipulation select-none [-webkit-tap-highlight-color:transparent] active:scale-[0.99] bg-primary text-primary-foreground hover:bg-primary/90", !belief.trim() && "opacity-50")}
        >
          <Brain size={16} className="inline mr-1.5" /> Start dissolving
        </button>
      </div>
    );
  }

  // CYCLE PHASE
  if (phase === 'cycle') {
    const prompt = getCyclePrompt(cycleStep, belief);
    return (
      <div className="space-y-4">
        <div className="rounded-xl p-4 bg-card border border-border">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold bg-primary/10 text-primary-strong">{CYCLE_LETTERS[cycleStep]}</span>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{CYCLE_LABELS[cycleStep]}</h2>
          </div>
          <p className="text-[13px] leading-relaxed mb-4 text-muted-foreground">{prompt}</p>
          <textarea
            value={responses[cycleStep]}
            onChange={(e) => handleResponse(e.target.value)}
            placeholder="What do you notice…"
            className="w-full h-24 rounded-lg bg-background border border-border text-foreground p-3 text-[16px] md:text-[13px] resize-none focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          />
        </div>
        <button
          onClick={handleNext}
          disabled={!responses[cycleStep]?.trim()}
          className={cn("w-full rounded-lg py-2.5 px-4 text-[13px] font-medium transition-all min-h-[44px] touch-manipulation select-none [-webkit-tap-highlight-color:transparent] active:scale-[0.99] bg-primary text-primary-foreground hover:bg-primary/90", !responses[cycleStep]?.trim() && "opacity-50")}
        >
          Next <ArrowRight size={14} className="ml-1 inline" />
        </button>
      </div>
    );
  }

  // CHECKPOINT PHASE
  if (phase === 'checkpoint') {
    const cpLabel = checkpoint === 'F' ? 'F — Does the belief still feel true?' : checkpoint === 'G' ? 'G — Does it feel true in the future?' : 'H — Does it feel true in a past scenario?';
    return (
      <div className="space-y-4">
        <div className="rounded-xl p-4 bg-card border border-border">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold bg-primary/10 text-primary-strong">{checkpoint}</span>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{cpLabel}</h2>
          </div>
          <p className="text-[13px] leading-relaxed mb-4 text-muted-foreground">Check in with your body. Does the limiting belief still feel true?</p>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => handleCheckpoint('Yes')} className="rounded-lg py-3 px-4 text-[12px] font-medium transition-all min-h-[48px] bg-destructive/10 border border-destructive/25 text-destructive hover:bg-destructive/15 active:scale-[0.98] touch-manipulation select-none [-webkit-tap-highlight-color:transparent]">
              <ThumbsDown size={15} className="mx-auto mb-1" /> Still true
            </button>
            <button onClick={() => handleCheckpoint('No')} className="rounded-lg py-3 px-4 text-[12px] font-medium transition-all min-h-[48px] bg-primary/10 border border-primary/25 text-primary-strong hover:bg-primary/15 active:scale-[0.98] touch-manipulation select-none [-webkit-tap-highlight-color:transparent]">
              <ThumbsUp size={15} className="mx-auto mb-1" /> Dissolved
            </button>
          </div>
        </div>
      </div>
    );
  }

  // COMPLETE PHASE
  if (phase === 'complete') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl p-4 bg-card border border-border text-center">
          <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center bg-primary/10 text-primary-strong">
            <Check size={26} />
          </div>
          <h2 className="text-[17px] font-semibold tracking-tight mb-1.5 text-foreground">Belief dissolved</h2>
          <p className="text-[13px] mb-4 text-muted-foreground">The limiting belief has been processed through {rounds} round(s).</p>
          <div className="space-y-2 mb-4 text-left">
            <div className="rounded-lg p-3 bg-muted/40">
              <p className="text-[11px] font-medium text-muted-foreground mb-1">Original belief</p>
              <p className="text-[13px] text-foreground">{belief}</p>
            </div>
          </div>
          <button onClick={handleComplete} className="w-full rounded-lg py-2.5 px-4 text-[13px] font-medium transition-all min-h-[44px] bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99] touch-manipulation select-none [-webkit-tap-highlight-color:transparent]">Save to session log</button>
          <button onClick={() => { setPhase('input'); setBelief(''); setRounds(1); }} className="mt-2.5 w-full rounded-lg py-2.5 px-4 text-[13px] font-medium transition-all min-h-[44px] bg-card border border-border text-foreground hover:bg-muted active:scale-[0.99] touch-manipulation select-none [-webkit-tap-highlight-color:transparent]">New belief</button>
        </div>
      </div>
    );
  }

  return null;
}

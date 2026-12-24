
import { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Wind,
  Timer,
  RotateCcw,
  CheckCircle2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface PractitionerGroundingProps {
  onComplete?: () => void;
  onCancel?: () => void;
}

const PractitionerGrounding = ({ onComplete, onCancel }: PractitionerGroundingProps) => {
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale' | 'complete'>('inhale');
  const [timeLeft, setTimeLeft] = useState(4);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startGrounding = () => {
    setIsActive(true);
    setPhase('inhale');
    setTimeLeft(4);
    setTotalElapsed(0);
  };

  const resetGrounding = () => {
    setIsActive(false);
    setPhase('inhale');
    setTimeLeft(4);
    setTotalElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  useEffect(() => {
    if (isActive && totalElapsed < 60) {
      timerRef.current = setInterval(() => {
        setTotalElapsed(prev => prev + 1);
        setTimeLeft(prev => {
          if (prev <= 1) {
            if (phase === 'inhale') {
              setPhase('hold');
              return 4;
            } else if (phase === 'hold') {
              setPhase('exhale');
              return 6;
            } else {
              setPhase('inhale');
              return 4;
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else if (totalElapsed >= 60) {
      setPhase('complete');
      setIsActive(false);
      if (timerRef.current) clearInterval(timerRef.current);
      onComplete?.();
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, phase, totalElapsed, onComplete]);

  const progress = phase === 'inhale' ? ((4 - timeLeft) / 4) * 100 :
                   phase === 'hold' ? ((4 - timeLeft) / 4) * 100 :
                   ((6 - timeLeft) / 6) * 100;

  return (
    <Card className="rounded-2xl border border-border bg-card text-foreground shadow-xs overflow-hidden relative min-h-[340px] flex flex-col justify-center">
      <CardContent className="p-6 md:p-8 relative z-10">
        <AnimatePresence mode="wait">
          {!isActive && phase !== 'complete' ? (
            <motion.div 
              key="start"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="flex flex-col items-center text-center space-y-5"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Wind size={22} className="text-primary-strong" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif text-[26px] font-medium leading-[1.15] tracking-[-0.02em]">Practitioner grounding</h3>
                <p className="text-muted-foreground text-[13px] max-w-sm leading-relaxed">
                  60 seconds of rhythmic breathing to shift into a neutral, receptive clinical state.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onCancel && (
                  <Button variant="ghost" onClick={onCancel} className="h-9 px-3.5 rounded-lg text-[13px] font-medium text-muted-foreground hover:text-foreground">
                    Cancel
                  </Button>
                )}
                <Button 
                  onClick={startGrounding}
                  className="h-9 px-4 rounded-lg text-[13px] font-medium"
                >
                  Start centering
                </Button>
              </div>
            </motion.div>
          ) : phase === 'complete' ? (
            <motion.div 
              key="complete"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center text-center space-y-5"
            >
              <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary-strong">
                <CheckCircle2 size={36} strokeWidth={1.75} />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif text-[26px] font-medium leading-[1.15] tracking-[-0.02em]">State shifted</h3>
                <p className="text-primary-strong text-[15px] font-medium">You are centred, present, and ready.</p>
              </div>
              <Button variant="outline" onClick={resetGrounding} className="h-9 px-3.5 rounded-lg text-[13px] font-medium">
                <RotateCcw size={14} className="mr-2" /> Reset tool
              </Button>
            </motion.div>
          ) : (
            <motion.div 
              key="active"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center border border-border">
                    <Timer size={16} className="text-primary-strong" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Centring in progress</span>
                </div>
                <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{60 - totalElapsed}s</span>
              </div>

              <div className="flex flex-col items-center justify-center py-4 space-y-8">
                <div className="relative">
                  {/* Organic Pulse Rings */}
                  <motion.div 
                    animate={{ 
                      scale: phase === 'inhale' ? [1, 1.4] : phase === 'exhale' ? [1.4, 1] : 1,
                      opacity: phase === 'hold' ? 0.5 : [0.2, 0.5, 0.2]
                    }}
                    transition={{ duration: phase === 'exhale' ? 6 : 4, ease: "easeInOut" }}
                    className="absolute inset-0 rounded-full bg-primary/15 blur-2xl"
                  />
                  
                  <div className={cn(
                    "w-48 h-48 rounded-full border-2 border-border flex flex-col items-center justify-center transition-all duration-1000 relative z-10 bg-background",
                    phase === 'inhale' ? "scale-110 border-primary/40" : "scale-100"
                  )}>
                    <p className="text-[15px] font-semibold uppercase tracking-[0.14em] text-foreground">
                      {phase}
                    </p>
                    <p className="font-serif text-[26px] font-medium text-primary-strong tabular-nums mt-1">{timeLeft}s</p>
                  </div>
                </div>
                
                <div className="w-full max-w-md space-y-3">
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 1, ease: "linear" }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
                    <span>{phase === 'inhale' ? '4s in' : phase === 'hold' ? '4s hold' : '6s out'}</span>
                    <span>Total: {totalElapsed}s / 60s</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-center">
                <Button variant="ghost" onClick={resetGrounding} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-9 px-3.5 rounded-lg text-[13px] font-medium transition-colors">
                  <X size={14} className="mr-2" /> Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
};

export default PractitionerGrounding;
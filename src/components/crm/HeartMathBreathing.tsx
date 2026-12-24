import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface HeartMathBreathingProps {
  onComplete?: () => void;
  onCancel?: () => void;
}

const HeartMathBreathing = ({ onComplete: _onComplete, onCancel }: HeartMathBreathingProps) => {
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<'inhale' | 'exhale'>('inhale');
  const [timeLeft, setTimeLeft] = useState(4);
  const [cycles, setCycles] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (phase === 'inhale') {
              setPhase('exhale');
              return 6;
            } else {
              setCycles(c => c + 1);
              setPhase('inhale');
              return 4;
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isActive, phase]);

  const toggleTimer = () => setIsActive(!isActive);
  const resetTimer = () => {
    setIsActive(false);
    setPhase('inhale');
    setTimeLeft(4);
    setCycles(0);
  };

  const progress = phase === 'inhale' 
    ? ((4 - timeLeft) / 4) * 100 
    : ((6 - timeLeft) / 6) * 100;

  return (
    <div className="p-5 sm:p-7 bg-card rounded-2xl border border-border flex flex-col items-center text-center space-y-7">
      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2 text-primary-strong">
          <Heart size={16} className={cn(isActive && "animate-pulse")} />
          <span className="text-[11px] font-medium text-muted-foreground">HeartMath 4/6 rhythm</span>
        </div>
        <h3 className="text-[17px] font-semibold text-foreground tracking-tight">Coherence breathing</h3>
        <p className="text-[13px] text-muted-foreground max-w-xs mx-auto leading-relaxed">Focus on the area of your heart. Imagine your breath flowing in and out of that space.</p>
      </div>

      <div className="relative flex items-center justify-center">
        <motion.div 
          animate={{ 
            scale: isActive && phase === 'inhale' ? [1, 1.3] : isActive && phase === 'exhale' ? [1.3, 1] : 1,
            opacity: isActive ? [0.3, 0.6, 0.3] : 0.2
          }}
          transition={{ duration: phase === 'exhale' ? 6 : 4, ease: "easeInOut" }}
          className="absolute inset-0 rounded-full bg-primary/20 blur-3xl"
        />

        <div className={cn(
          "w-48 h-48 sm:w-56 sm:h-56 rounded-full border-2 border-primary/20 flex flex-col items-center justify-center transition-all duration-1000 ease-in-out relative z-10 bg-muted/40",
          isActive && phase === 'inhale' ? "scale-110 border-primary/40" : "scale-100"
        )}>
          <div className="text-center">
            <p className="text-[17px] font-semibold text-foreground capitalize">
              {isActive ? phase : "Ready"}
            </p>
            {isActive && <p className="text-2xl font-semibold text-primary tabular-nums mt-1">{timeLeft}s</p>}
          </div>
        </div>
      </div>

      <div className="w-full max-w-sm space-y-2.5">
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${isActive ? progress : 0}%` }}
            transition={{ duration: 1, ease: "linear" }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-medium text-muted-foreground tabular-nums">
          <span>4s inhale</span>
          <span className="text-primary-strong">{cycles} cycles</span>
          <span>6s exhale</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {onCancel && !isActive && (
          <Button variant="ghost" size="sm" onClick={onCancel} className="h-9 rounded-lg text-[12px] font-medium text-muted-foreground">
            Cancel
          </Button>
        )}
        <Button 
          variant={isActive ? "outline" : "default"}
          onClick={toggleTimer} 
          className="rounded-lg px-4 h-9 text-[12px] font-medium"
        >
          {isActive ? <Pause size={14} className="mr-1.5" /> : <Play size={14} className="mr-1.5" />}
          {isActive ? "Pause" : "Start practice"}
        </Button>
        <Button variant="ghost" size="icon" onClick={resetTimer} className="rounded-lg h-9 w-9 text-muted-foreground" aria-label="Reset timer" title="Reset timer" >
          <RotateCcw size={15} />
        </Button>
      </div>
    </div>
  );
};

export default HeartMathBreathing;

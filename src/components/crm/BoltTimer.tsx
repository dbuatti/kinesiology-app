import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Square, RotateCcw, Save, Loader2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface BoltTimerProps {
  initialScore: number | null | undefined;
  onScoreRecorded: (score: number) => Promise<void>;
  isSaving: boolean;
  startSignal?: number;
}

const BoltTimer = ({ initialScore, onScoreRecorded, isSaving, startSignal }: BoltTimerProps) => {
  const [time, setTime] = useState(initialScore || 0);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTime(prevTime => prevTime + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isRunning]);

  useEffect(() => {
    if (initialScore !== null && initialScore !== undefined && !isRunning && !isFinished) {
      setTime(initialScore);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [initialScore]);

  useEffect(() => {
    if (startSignal && startSignal > 0) {
      setTime(0);
      setIsFinished(false);
      setIsRunning(true);
      setShowInstructions(false);
    }
  }, [startSignal]);

  const startTimer = () => {
    setTime(0);
    setIsFinished(false);
    setIsRunning(true);
    setShowInstructions(false);
  };

  const stopTimer = () => {
    setIsRunning(false);
    setIsFinished(true);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setIsFinished(false);
    setTime(initialScore || 0);
    setShowInstructions(true);
  };

  const handleSave = () => {
    if (isFinished) {
      onScoreRecorded(time);
    }
  };

  const displayTime = isRunning || isFinished ? time : (initialScore || 0);
  const getScoreColor = (score: number) => {
    if (score >= 40) return 'text-success';
    if (score >= 25) return 'text-primary';
    return 'text-warning-strong';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 40) return 'Optimal';
    if (score >= 25) return 'Functional';
    return 'Below Target';
  };

  return (
    <div className="space-y-4">
      {showInstructions && !isRunning && (
        <Alert className="bg-primary/5 border-primary/20 py-2">
          <Info className="h-3 w-3 text-primary" />
          <AlertDescription className="text-[10px] text-primary leading-tight">
            Breathe normally, then hold after a normal exhalation. Stop at the first definite desire to breathe.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-3">
        <div className="flex items-baseline gap-1">
          <span className={cn(
            "text-2xl font-semibold tabular-nums transition-colors",
            isRunning ? "text-primary" : getScoreColor(displayTime)
          )}>
            {displayTime}
          </span>
          <span className="text-sm font-medium text-muted-foreground">s</span>
        </div>
        {!isRunning && displayTime > 0 && (
          <span className={cn(
            "text-[10px] font-semibold uppercase tracking-[0.14em] px-2 py-1 rounded",
            displayTime >= 40 ? "bg-success/10 text-success-strong" :
            displayTime >= 25 ? "bg-primary/10 text-primary-strong" :
            "bg-warning/10 text-warning-strong"
          )}>
            {getScoreLabel(displayTime)}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        {!isRunning && !isFinished && (
          <Button 
            onClick={startTimer} 
            className="flex-1 bg-primary hover:bg-[hsl(var(--primary-hover))] rounded-md h-10 text-xs font-semibold"
          >
            <Play size={16} className="mr-2" /> Start BOLT
          </Button>
        )}

        {isRunning && (
          <Button 
            onClick={stopTimer} 
            className="flex-1 bg-destructive hover:bg-destructive/90 rounded-md h-10 text-xs font-semibold"
          >
            <Square size={16} className="mr-2" /> Stop
          </Button>
        )}

        {isFinished && (
          <>
            <Button 
              onClick={handleSave} 
              disabled={isSaving}
              className="flex-1 bg-success hover:bg-success/90 rounded-md h-10 text-xs font-semibold"
            >
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save size={16} className="mr-2" />}
              Save ({time}s)
            </Button>
            <Button 
              onClick={resetTimer}
              aria-label="Reset timer"
              title="Reset timer"
              variant="outline" 
              className="px-3 rounded-md border-border hover:bg-muted h-10"
              disabled={isSaving}
            >
              <RotateCcw size={16} />
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default BoltTimer;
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
    if (score >= 25) return 'text-primary';
    return 'text-warning-strong';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 40) return 'Optimal';
    if (score >= 25) return 'Functional';
    return 'Below target';
  };

  return (
    <div className="space-y-4">
      {showInstructions && !isRunning && (
        <Alert className="border-primary/20 bg-primary/5 py-2">
          <Info className="h-3.5 w-3.5 text-primary" />
          <AlertDescription className="text-[12px] leading-relaxed text-primary-strong">
            Breathe normally, then hold after a normal exhalation. Stop at the first definite desire to breathe.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-3">
        <div className="flex items-baseline gap-1">
          <span className={cn(
            "text-[18px] font-semibold tabular-nums transition-colors",
            isRunning ? "text-primary" : getScoreColor(displayTime)
          )}>
            {displayTime}
          </span>
          <span className="text-[13px] font-medium text-muted-foreground">s</span>
        </div>
        {!isRunning && displayTime > 0 && (
          <span className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium",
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
            className="h-9 flex-1 rounded-lg text-[13px] font-medium"
          >
            <Play size={14} className="mr-1.5" /> Start BOLT
          </Button>
        )}

        {isRunning && (
          <Button
            onClick={stopTimer}
            variant="outline"
            className="h-9 flex-1 rounded-lg border-destructive/30 bg-destructive/5 text-[13px] font-medium text-destructive-strong hover:bg-destructive/10"
          >
            <Square size={14} className="mr-1.5" /> Stop
          </Button>
        )}

        {isFinished && (
          <>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="h-9 flex-1 rounded-lg text-[13px] font-medium"
            >
              {isSaving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save size={14} className="mr-1.5" />}
              Save ({time}s)
            </Button>
            <Button
              onClick={resetTimer}
              aria-label="Reset timer"
              title="Reset timer"
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-lg border-border hover:bg-muted"
              disabled={isSaving}
            >
              <RotateCcw size={14} />
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default BoltTimer;
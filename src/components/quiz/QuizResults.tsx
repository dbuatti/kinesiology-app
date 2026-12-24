import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Trophy,
  RotateCcw,
  ArrowLeft,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuizResultsProps {
  score: number;
  total: number;
  streak: number;
  onRestart: () => void;
  onExit: () => void;
}

const QuizResults = ({ score, total, streak, onRestart, onExit }: QuizResultsProps) => {
  const accuracy = total > 0 ? Math.round((score / total) * 100) : 0;
  
  const getMessage = () => {
    if (accuracy >= 90) return { title: "Clinical master", desc: "Your intuition is razor sharp. You're ready for the most complex cases.", color: "text-primary-strong" };
    if (accuracy >= 70) return { title: "Proficient practitioner", desc: "Great work. You have a solid grasp of the foundations.", color: "text-foreground" };
    return { title: "Keep studying", desc: "Repetition is the path to mastery. Return to the Bible and try again.", color: "text-muted-foreground" };
  };

  const message = getMessage();

  return (
    <div className="max-w-2xl mx-auto space-y-7 animate-in fade-in duration-500">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto text-primary-strong">
          <Trophy size={22} />
        </div>
        <div className="space-y-1">
          <h2 className={cn("font-serif text-[22px] font-medium tracking-[-0.01em]", message.color)}>{message.title}</h2>
          <p className="text-[13px] text-muted-foreground max-w-md mx-auto leading-relaxed">{message.desc}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="rounded-xl border border-border bg-card p-3 sm:p-4 text-center space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground">Accuracy</p>
          <p className="text-[18px] font-semibold tabular-nums text-foreground">{accuracy}%</p>
        </Card>
        <Card className="rounded-xl border border-border bg-card p-3 sm:p-4 text-center space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground">Best streak</p>
          <p className="text-[18px] font-semibold tabular-nums text-primary">{streak}</p>
        </Card>
        <Card className="rounded-xl border border-border bg-card p-3 sm:p-4 text-center space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground">Total answered</p>
          <p className="text-[18px] font-semibold tabular-nums text-foreground">{total}</p>
        </Card>
      </div>

      <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl flex items-start gap-3">
        <div className="w-8 h-8 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center text-primary-strong">
          <TrendingUp size={17} />
        </div>
        <div className="space-y-1">
          <h4 className="text-[13px] font-semibold tracking-tight text-foreground">Clinical evolution</h4>
          <p className="text-[13px] text-muted-foreground leading-relaxed">Every question answered correctly builds your neural pathways for faster diagnosis.</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <Button 
          onClick={onRestart}
          className="flex-1 h-9 rounded-lg text-[12px] font-medium"
        >
          <RotateCcw size={14} className="mr-1.5" /> Try another set
        </Button>
        <Button 
          variant="outline"
          onClick={onExit}
          className="flex-1 h-9 rounded-lg border-border text-[12px] font-medium"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Back to hub
        </Button>
      </div>
    </div>
  );
};

export default QuizResults;

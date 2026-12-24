import { useState } from 'react'; import type { FC } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, ArrowRight, Sparkles } from "lucide-react";

interface FillInTheBlankProps {
  question: string;
  correctAnswer: string;
  onAnswer: (answer: string) => void;
  selectedAnswer?: string;
  isCorrect?: boolean;
}

const FillInTheBlank: FC<FillInTheBlankProps> = ({
  question,
  correctAnswer,
  onAnswer,
  selectedAnswer,
  isCorrect
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onAnswer(input.trim());
    }
  };

  return (
    <div className="space-y-5">
      <h3 className="text-[15px] md:text-[17px] font-semibold leading-snug tracking-tight text-foreground">
        {question}
      </h3>
      
      {!selectedAnswer ? (
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your answer here…"
              className="h-9 pl-9 rounded-lg border-border bg-background text-[13px] font-medium"
              autoFocus
            />
          </div>
          <Button type="submit" className="h-9 px-3.5 rounded-lg text-[12px] font-medium">
            Submit <ArrowRight size={14} className="ml-1.5" />
          </Button>
        </form>
      ) : (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className={`p-4 rounded-lg border flex items-center justify-between gap-3 ${
            isCorrect 
              ? "bg-primary/10 border-primary/30 text-primary-strong" 
              : "bg-destructive/5 border-destructive/30 text-destructive"
          }`}>
            <div className="flex flex-col">
              <span className="text-[11px] font-medium opacity-70 mb-0.5">Your answer</span>
              <span className="text-[15px] font-semibold">{selectedAnswer}</span>
            </div>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-primary-foreground ${isCorrect ? 'bg-primary' : 'bg-destructive'}`}>
              {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            </div>
          </div>
          
          {!isCorrect && (
            <div className="p-4 rounded-lg border border-primary/20 bg-primary/5">
              <span className="text-[11px] font-medium text-muted-foreground mb-0.5 block">Correct answer</span>
              <p className="text-[15px] font-semibold text-primary-strong">{correctAnswer}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FillInTheBlank;

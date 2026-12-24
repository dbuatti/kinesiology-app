import type { FC } from 'react';
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle } from "lucide-react";

interface MultipleChoiceProps {
  question: string;
  options: string[];
  correctAnswer: string;
  onAnswer: (answer: string) => void;
  selectedAnswer?: string;
  isCorrect?: boolean;
}

const MultipleChoice: FC<MultipleChoiceProps> = ({
  question,
  options,
  correctAnswer,
  onAnswer,
  selectedAnswer,
  isCorrect
}) => {
  return (
    <div className="space-y-4">
      <h3 className="text-[15px] md:text-[17px] font-semibold leading-snug tracking-tight text-foreground">
        {question}
      </h3>
      <div className="grid grid-cols-1 gap-2">
        {options.map((option, index) => {
          const isSelected = selectedAnswer === option;
          const isThisCorrect = option === correctAnswer;
          
          let className = "justify-start h-auto min-h-[44px] py-2.5 px-3.5 text-left text-[13px] font-medium whitespace-normal transition-colors rounded-lg border border-border";
          
          if (selectedAnswer) {
            if (isThisCorrect) {
              className += " border-primary/40 bg-primary/10 text-primary-strong";
            } else if (isSelected && !isCorrect) {
              className += " border-destructive/40 bg-destructive/5 text-destructive";
            } else {
              className += " bg-card text-muted-foreground opacity-50";
            }
          } else {
            className += " bg-card text-foreground hover:border-primary/40 hover:bg-primary/[0.04]";
          }

          return (
            <Button
              key={index}
              variant="outline"
              className={className}
              onClick={() => !selectedAnswer && onAnswer(option)}
              disabled={!!selectedAnswer}
            >
              <div className="flex items-center justify-between w-full gap-3">
                <span className="flex-1">{option}</span>
                {selectedAnswer && isThisCorrect && (
                  <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0 animate-in zoom-in duration-300">
                    <CheckCircle2 size={14} />
                  </div>
                )}
                {selectedAnswer && isSelected && !isCorrect && (
                  <div className="w-5 h-5 rounded-full bg-destructive flex items-center justify-center text-destructive-foreground shrink-0 animate-in zoom-in duration-300">
                    <XCircle size={14} />
                  </div>
                )}
              </div>
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default MultipleChoice;

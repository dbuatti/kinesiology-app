import { useState } from 'react'; import type { FC } from 'react';
import { Button } from "@/components/ui/button";
import { Check, X, RotateCw } from "lucide-react";
import { clickableProps } from '@/lib/a11y';

interface FlashcardQuestionProps {
  question: string;
  correctAnswer: string;
  explanation: string;
  onAnswer: (isCorrect: boolean) => void;
}

const FlashcardQuestion: FC<FlashcardQuestionProps> = ({
  question,
  correctAnswer,
  explanation,
  onAnswer
}) => {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div className="space-y-5">
      <div
        className={`relative w-full min-h-[240px] transition-all duration-500 [transform-style:preserve-3d] cursor-pointer ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}
        {...clickableProps(() => setIsFlipped(!isFlipped))}
      >
        {/* Front */}
        <div className="absolute inset-0 w-full h-full bg-card border border-border rounded-xl p-6 flex flex-col items-center justify-center text-center [backface-visibility:hidden]">
          <span className="text-[11px] font-medium text-muted-foreground mb-3">Theory flashcard</span>
          <h3 className="text-[17px] font-semibold tracking-tight text-foreground">
            {question}
          </h3>
          <div className="mt-6 flex items-center gap-1.5 text-muted-foreground text-[11px] font-medium">
            <RotateCw size={13} className="animate-spin-slow" /> Click to flip
          </div>
        </div>

        {/* Back */}
        <div className="absolute inset-0 w-full h-full bg-primary/5 border border-primary/25 rounded-xl p-6 flex flex-col items-center justify-center text-center [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <span className="text-[11px] font-medium text-muted-foreground mb-3">The answer</span>
          <h3 className="text-[17px] font-semibold tracking-tight text-primary-strong mb-2">
            {correctAnswer}
          </h3>
          <p className="text-[13px] text-muted-foreground leading-relaxed max-w-md">
            {explanation}
          </p>
        </div>
      </div>

      {isFlipped && (
        <div className="flex gap-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Button 
            variant="outline" 
            className="flex-1 h-9 rounded-lg border-border text-[12px] font-medium"
            onClick={() => onAnswer(false)}
          >
            <X size={15} className="mr-1.5" /> I didn’t know this
          </Button>
          <Button 
            className="flex-1 h-9 rounded-lg text-[12px] font-medium"
            onClick={() => onAnswer(true)}
          >
            <Check size={15} className="mr-1.5" /> I knew this
          </Button>
        </div>
      )}
    </div>
  );
};

export default FlashcardQuestion;

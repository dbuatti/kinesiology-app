import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateQuestion, Question, QuizCategory } from "@/utils/quiz-engine";
import QuestionRenderer from "@/components/quiz/QuestionRenderer";
import QuizSetup from "@/components/quiz/QuizSetup";
import QuizResults from "@/components/quiz/QuizResults";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Zap,
  Trophy,
  ArrowRight,
  ChevronLeft,
  BrainCircuit,
  Sparkles,
  CheckCircle2,
  XCircle,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess } from "@/utils/toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type GameStatus = 'setup' | 'playing' | 'finished';

const QuizPage = () => {
  const navigate = useNavigate();
  return <QuizTool onExit={() => navigate('/library')} />;
};

interface QuizToolProps {
  embedded?: boolean;
  onExit?: () => void;
}

export function QuizTool({ embedded = false, onExit }: QuizToolProps = {}) {
  const [status, setStatus] = useState<GameStatus>('setup');
  const [category, setCategory] = useState<QuizCategory>('All');
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | undefined>(undefined);
  const [isCorrect, setIsCorrect] = useState<boolean | undefined>(undefined);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const loadNextQuestion = useCallback(async (useAi = false) => {
    setSelectedAnswer(undefined);
    setIsCorrect(undefined);
    setShowExplanation(false);

    if (useAi) {
      setIsLoadingAi(true);
      try {
        const { data, error } = await supabase.functions.invoke('generate-quiz-question', {
          body: { category: category === 'All' ? 'Clinical Reasoning' : category }
        });

        if (error) throw error;

        const aiQuestion: Question = {
          id: `ai-${Date.now()}`,
          type: 'mcq',
          category: `AI ${category} Scenario`,
          question: data.question,
          options: data.options,
          correctAnswer: data.correctAnswer,
          explanation: data.explanation
        };
        setCurrentQuestion(aiQuestion);
      } catch (err) {
        console.error("Error loading AI question:", err);
        setCurrentQuestion(generateQuestion(category));
      } finally {
        setIsLoadingAi(false);
      }
    } else {
      setCurrentQuestion(generateQuestion(category));
    }
  }, [category]);

  const startQuiz = (selectedCat: QuizCategory) => {
    setCategory(selectedCat);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setTotalAnswered(0);
    setStatus('playing');
    loadNextQuestion();
  };

  const handleAnswer = (answer: string | boolean) => {
    if (typeof answer === 'boolean') {
      if (answer) {
        setScore(s => s + 1);
        setStreak(s => {
          const next = s + 1;
          if (next > maxStreak) setMaxStreak(next);
          return next;
        });
      } else {
        setStreak(0);
      }
      setTotalAnswered(t => t + 1);
      loadNextQuestion();
      return;
    }

    setSelectedAnswer(answer);
    const correct = answer === currentQuestion?.correctAnswer;
    setIsCorrect(correct);
    setTotalAnswered(t => t + 1);

    if (correct) {
      setScore(s => s + 1);
      setStreak(s => {
        const next = s + 1;
        if (next > maxStreak) setMaxStreak(next);
        return next;
      });
      if (streak + 1 === 5) showSuccess("5 in a row!");
    } else {
      setStreak(0);
    }
    setShowExplanation(true);
  };

  const finishQuiz = () => {
    setStatus('finished');
    localStorage.setItem('rk_last_quiz_date', new Date().toDateString());
  };

  if (status === 'setup') {
    return (
      <div className="w-full px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-4xl">
        {!embedded && onExit && (
          <Button variant="ghost" onClick={onExit} className="mb-6 h-8 rounded-lg text-[12px] font-medium text-muted-foreground">
            <ChevronLeft size={14} className="mr-1.5" /> Back to library
          </Button>
        )}
        <QuizSetup onStart={startQuiz} />
        </div>
      </div>
    );
  }

  if (status === 'finished') {
    return (
      <div className="w-full px-5 py-8 md:px-10 md:py-10">
        <QuizResults 
          score={score} 
          total={totalAnswered} 
          streak={maxStreak} 
          onRestart={() => setStatus('setup')}
          onExit={onExit ?? (() => setStatus('setup'))}
        />
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="min-h-full w-full bg-background pb-16">
      {/* Header */}
      <div className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-12 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={finishQuiz}
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
              aria-label="Close quiz"
              title="Close quiz"
            >
              <X size={16} />
            </Button>
            <div className="h-5 w-px bg-border" />
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-muted-foreground">Category</span>
              <span className="text-[12px] font-semibold text-foreground">{category}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2">
              <Trophy size={15} className="text-muted-foreground" />
              <span className="text-[13px] font-semibold tabular-nums text-foreground">{score}</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap size={15} className="fill-primary text-primary" />
              <span className="text-[13px] font-semibold tabular-nums text-foreground">{streak}</span>
            </div>
          </div>
        </div>
        <Progress value={(streak % 10) * 10} className="h-1 rounded-none bg-transparent [&>div]:bg-primary" />
      </div>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-primary-strong">
            {currentQuestion.id.startsWith('ai') ? <Sparkles size={13} /> : <BrainCircuit size={13} />}
            <span className="text-[11px] font-medium">{currentQuestion.category}</span>
          </div>
          <span className="text-[11px] font-medium text-muted-foreground">Question {totalAnswered + 1}</span>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 md:p-7">
          {isLoadingAi && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="animate-pulse text-[12px] font-medium text-primary">Consulting AI oracle…</p>
            </div>
          )}

          <QuestionRenderer
            question={currentQuestion}
            onAnswer={handleAnswer}
            selectedAnswer={selectedAnswer}
            isCorrect={isCorrect}
          />

          {showExplanation && (
            <div className="mt-6 animate-in fade-in slide-in-from-top-4 duration-500">
              <Alert className={isCorrect ? "border-primary/30 bg-primary/10" : "border-destructive/20 bg-destructive/5"}>
                <div className="flex items-start gap-3">
                  {isCorrect ? <CheckCircle2 className="mt-0.5 text-primary-strong" size={17} /> : <XCircle className="mt-0.5 text-destructive" size={17} />}
                  <div>
                    <AlertTitle className={`text-[13px] font-semibold ${isCorrect ? "text-primary-strong" : "text-destructive"}`}>
                      {isCorrect ? "Correct!" : "Not quite…"}
                    </AlertTitle>
                    <AlertDescription className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                      {currentQuestion.explanation}
                    </AlertDescription>
                  </div>
                </div>
              </Alert>
              
              <div className="mt-5 flex gap-2">
                <Button 
                  onClick={() => loadNextQuestion()} 
                  className="h-9 flex-1 rounded-lg text-[12px] font-medium"
                >
                  Next question <ArrowRight size={15} className="ml-1.5" />
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => loadNextQuestion(true)} 
                  className="h-9 rounded-lg border-border px-3 text-[12px] font-medium"
                >
                  <Sparkles size={14} className="mr-1.5" /> AI challenge
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-border bg-card p-3 text-center sm:p-4">
            <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">Accuracy</p>
            <p className="text-[18px] font-semibold tabular-nums text-foreground">
              {totalAnswered > 0 ? Math.round((score / totalAnswered) * 100) : 0}%
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3 text-center sm:p-4">
            <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">Streak</p>
            <p className="text-[18px] font-semibold tabular-nums text-primary">{streak}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3 text-center sm:p-4">
            <p className="mb-0.5 text-[11px] font-medium text-muted-foreground">Total</p>
            <p className="text-[18px] font-semibold tabular-nums text-foreground">{totalAnswered}</p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default QuizPage;
import { Card, CardContent } from "@/components/ui/card";
import {
  GraduationCap,
  Brain,
  Zap,
  Activity,
  Layers,
  Target,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { QuizCategory } from '@/utils/quiz-engine';

interface QuizSetupProps {
  onStart: (category: QuizCategory) => void;
}

const CATEGORIES: { id: QuizCategory; label: string; icon: any; desc: string }[] = [
  { id: 'All', label: 'Full mastery', icon: Sparkles, desc: 'Random questions from all categories.' },
  { id: 'Anatomy', label: 'Anatomy & nerves', icon: Brain, desc: 'Muscles, cranial nerves, and nuclei.' },
  { id: 'TCM', label: 'TCM & meridians', icon: Layers, desc: 'Channels, elements, and acupoints.' },
  { id: 'Clinical', label: 'Clinical reflexes', icon: Activity, desc: 'Primitive reflexes and stimuli.' },
  { id: 'Priority Logic', label: 'Priority logic', icon: Zap, desc: 'Clinical hierarchy and reasoning.' },
  { id: 'Methodology', label: 'FNH methodology', icon: Target, desc: 'PEACE process and NEI protocols.' },
];

const QuizSetup = ({ onStart }: QuizSetupProps) => {
  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center mx-auto text-primary-strong">
          <GraduationCap size={22} />
        </div>
        <h1 className="font-serif text-[26px] font-medium tracking-[-0.02em] text-foreground">Knowledge oracle</h1>
        <p className="text-[13px] text-muted-foreground max-w-xl mx-auto">
          Sharpen your clinical intuition with infinite practice questions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {CATEGORIES.map((cat) => (
          <Card 
            key={cat.id}
            className="group border border-border bg-card rounded-xl transition-colors hover:border-primary/40 cursor-pointer overflow-hidden"
            onClick={() => onStart(cat.id)}
          >
            <CardContent className="p-4 space-y-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-primary/10 text-primary-strong">
                <cat.icon size={18} />
              </div>
              <div>
                <h3 className="text-[13px] font-semibold tracking-tight text-foreground">{cat.label}</h3>
                <p className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed">{cat.desc}</p>
              </div>
              <div className="pt-3 flex items-center justify-between border-t border-border">
                <span className="text-[11px] font-medium text-muted-foreground">Start training</span>
                <ArrowRight size={15} className="text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default QuizSetup;

import { useState, useEffect } from "react";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Compass,
  Target,
  Wind,
  Printer,
  ChevronLeft,
  ChevronRight,
  Brain,
  Shield,
  CheckCircle2,
  RotateCcw,
  Clock,
  Zap,
  Save,
  ArrowLeft,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "rk_north_star_data";

const STEPS = [
  {
    id: "part1",
    title: "Why are you here?",
    description: "Connect with the deeper pull calling you to transformation.",
    questions: [
      { id: "q1_1", label: "What called you to this program?", sub: "Go beyond the surface reason. What was the deeper pull?" },
      { id: "q1_2", label: "What patterns or emotions are you tired of carrying?", sub: "What keeps showing up in your life that you're ready to release?" },
      { id: "q1_3", label: "If you're being completely honest, what are you avoiding or hiding from?", sub: "What part of yourself have you been unwilling to look at?" },
    ],
    icon: Sparkles,
  },
  {
    id: "part2",
    title: "What are you ready to release?",
    description: "Identify the stories and emotions that no longer serve you.",
    questions: [
      { id: "q2_1", label: "What emotions have been running your life?", sub: "Shame, fear, guilt, anger, control, perfectionism, people-pleasing?" },
      { id: "q2_2", label: "What stories about yourself are you ready to let go of?", sub: "\"I'm not good enough,\" \"I'm too much,\" \"I'm a burden,\" \"I have to do it all alone\"..." },
      { id: "q2_3", label: "What would your life look like if these patterns no longer controlled you?", sub: "Paint the picture. Be specific." },
    ],
    icon: Wind,
  },
  {
    id: "part3",
    title: "Who do you want to become?",
    description: "Visualize the version of yourself waiting on the other side.",
    questions: [
      { id: "q3_1", label: "On the other side of this work, who are you?", sub: "How do you show up? How do you feel in your body? How do you relate to others?" },
      { id: "q3_2", label: "What qualities or traits do you want to embody?", sub: "Confidence, trust, presence, authenticity, courage, compassion, power?" },
      { id: "q3_3", label: "How will your relationships, work, and health shift when you step into this version of yourself?", sub: "Describe the tangible changes in your daily life." },
    ],
    icon: Brain,
  },
  {
    id: "part4",
    title: "Your commitment",
    description: "Establish the support and actions required for your growth.",
    questions: [
      { id: "q4_1", label: "What are you willing to do to make this transformation happen?", sub: "Daily journaling, somatic practices, showing up to calls, being vulnerable?" },
      { id: "q4_2", label: "What will you do when resistance shows up?", sub: "(Because it will.)" },
      { id: "q4_3", label: "What support do you need to stay committed?", sub: "From yourself, from the community, from others in your life?" },
    ],
    icon: Shield,
  },
  {
    id: "part5",
    title: "Your intention statement",
    description: "Distill your journey into a single, powerful North Star.",
    questions: [
      { id: "intention", label: "My intention for the Integrated Healer Program is:", sub: "This is your anchor for the next 12 weeks." },
    ],
    icon: Target,
  },
];

const InteractiveIntentionWorksheet = ({ onBack }: { onBack?: () => void }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) setFormData(JSON.parse(saved));

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setUserId(user.id);
          const { data } = await supabase
            .from('north_star_intentions')
            .select('form_data')
            .eq('user_id', user.id)
            .maybeSingle();
          if (data?.form_data) setFormData(data.form_data as Record<string, string>);
        }
      } catch (err) {
        console.error("Error initializing North Star data:", err);
      } finally {
        setIsLoaded(true);
      }
    };
    init();
  }, []);

  const handleInputChange = (id: string, value: string) => {
    const newData = { ...formData, [id]: value };
    setFormData(newData);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
  };

  const saveToDatabase = async () => {
    if (!userId) {
      showError("Please log in to save your progress permanently.");
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('north_star_intentions')
        .upsert({
          user_id: userId,
          form_data: formData,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
      if (error) throw error;
      showSuccess("Progress saved to your profile.");
    } catch (error) {
      console.error("Error saving:", error);
      showError("Failed to save to database.");
    } finally {
      setIsSaving(false);
    }
  };

  const executeReset = () => {
    setShowResetConfirm(false);
    setFormData({});
    localStorage.removeItem(STORAGE_KEY);
    setCurrentStep(0);
    showSuccess("Worksheet reset.");
  };

  if (!isLoaded) return null;

  const stepData = STEPS[currentStep];
  const progress = ((currentStep + 1) / STEPS.length) * 100;
  const StepIcon = stepData.icon;

  return (
    <>
      <div className="h-full overflow-y-auto bg-background print:hidden">
        <div className="mx-auto w-full max-w-5xl px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
          {/* Header */}
          <header className="border-b border-border pb-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                {onBack && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onBack}
                    className="-ml-2 mt-0.5 h-8 shrink-0 gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft size={14} /> Back
                  </Button>
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                    Personal growth · Intention worksheet
                  </p>
                  <h1 className="mt-1 font-serif text-[24px] font-medium leading-tight tracking-[-0.02em] text-foreground sm:text-[27px]">
                    Setting Your North Star
                  </h1>
                  <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                    Clarify your yearly intention and the keystone practices that keep you on track.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={saveToDatabase}
                  disabled={isSaving}
                  className="h-8 gap-1.5 rounded-lg text-[12px]"
                >
                  <Save size={13} className={cn(isSaving && "animate-pulse")} />
                  {isSaving ? "Saving…" : "Save"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Reset worksheet"
                  title="Reset worksheet"
                  onClick={() => setShowResetConfirm(true)}
                  className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
                >
                  <RotateCcw size={14} />
                </Button>
              </div>
            </div>
          </header>

          {/* Stepper */}
          <div className="mt-5 flex flex-wrap gap-1.5">
            {STEPS.map((s, i) => {
              const complete = s.questions.every((q) => (formData[q.id] || "").trim().length > 0);
              const active = currentStep === i;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentStep(i)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors",
                    active
                      ? "border-primary/30 bg-primary/10 text-primary-strong"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className={cn("tabular-nums text-[10px] font-semibold", active ? "text-primary-strong" : "text-muted-foreground/60")}>
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline">{s.title}</span>
                  {complete && !active && <Check size={12} className="text-primary-strong" />}
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
            <section className="rounded-xl border border-border/70 bg-card">
              <div className="flex items-start gap-3 border-b border-border/60 px-5 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary-strong">
                  <StepIcon size={17} strokeWidth={1.85} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                    Part {currentStep + 1} of {STEPS.length}
                  </p>
                  <h2 className="mt-0.5 font-serif text-[20px] font-medium leading-tight tracking-[-0.015em] text-foreground">
                    {stepData.title}
                  </h2>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
                    {stepData.description}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-border/60">
                {stepData.questions.map((question) => (
                  <div key={question.id} className="px-5 py-4">
                    <label
                      htmlFor={question.id}
                      className="block text-[13px] font-semibold leading-snug tracking-tight text-foreground"
                    >
                      {question.label}
                    </label>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{question.sub}</p>
                    <textarea
                      id={question.id}
                      rows={4}
                      value={formData[question.id] || ""}
                      onChange={(e) => handleInputChange(question.id, e.target.value)}
                      placeholder="Write freely here…"
                      className="mt-2.5 min-h-[104px] w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-5 py-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
                  disabled={currentStep === 0}
                  className="h-8 gap-1.5 rounded-lg text-[12px]"
                >
                  <ChevronLeft size={14} /> Previous
                </Button>

                {currentStep < STEPS.length - 1 ? (
                  <Button
                    size="sm"
                    onClick={() => setCurrentStep((prev) => prev + 1)}
                    className="h-8 gap-1.5 rounded-lg px-3 text-[12px]"
                  >
                    Next part <ChevronRight size={14} />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      showSuccess("Worksheet complete! Remember this is your North Star.");
                      window.print();
                    }}
                    className="h-8 gap-1.5 rounded-lg px-3 text-[12px]"
                  >
                    <Printer size={13} /> Finish &amp; print
                  </Button>
                )}
              </div>
            </section>

            {/* Side note */}
            <aside className="space-y-4 lg:pt-1">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                  How to use this
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  Take a few deep breaths. Don't overthink. Let your truth emerge — your
                  intention doesn't need to be polished, it just needs to be true.
                </p>
                <div className="mt-3 border-t border-border/60 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span>Progress</span>
                    <span className="tabular-nums">{Math.round(progress)}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-card p-4">
                <div className="flex items-center gap-2 text-foreground">
                  <Clock size={14} className="text-primary" />
                  <p className="text-[12px] font-semibold">Daily practice</p>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  Read your intention every morning before journaling. When resistance shows up,
                  ask what the version of you who has realised this intention would do right now.
                </p>
                <div className="mt-3 flex items-center gap-2 text-foreground">
                  <Zap size={14} className="text-primary" />
                  <p className="text-[12px] font-semibold">Sharing is optional</p>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  Some intentions are sacred and personal — honour what feels right for you.
                </p>
              </div>
            </aside>
          </div>

          {/* Examples on final step */}
          {currentStep === STEPS.length - 1 && (
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-card p-5">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                  <Sparkles size={14} className="text-primary" /> Example intentions
                </h3>
                <div className="mt-3 space-y-2">
                  {[
                    "I am here to release the shame that has kept me small and step fully into my power as a healer and leader.",
                    "I am ready to stop abandoning myself and finally become my own number one client.",
                    "I commit to facing the fear and guilt I've been avoiding so I can show up authentically in my relationships and work.",
                    "I am here to clear the patterns that block my nervous system from feeling safe, so I can finally trust myself and life.",
                    "I am ready to stop performing and start being — to release perfectionism and embrace my messy, beautiful humanity.",
                  ].map((ex, i) => (
                    <p key={i} className="rounded-lg bg-muted/40 px-3 py-2 text-[12px] italic leading-relaxed text-muted-foreground">
                      “{ex}”
                    </p>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-card p-5">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                  <Compass size={14} className="text-primary" /> Finish the worksheet
                </h3>
                <div className="mt-3 space-y-3 text-[12px] leading-relaxed text-muted-foreground">
                  <p>
                    Your intention is clearest when it is one sentence in the present tense — what
                    you are here to release, and who you are becoming.
                  </p>
                  <p>
                    Save your progress above, then use <strong className="font-medium text-foreground">Finish &amp; print</strong> to
                    print a clean copy of every part with your answers.
                  </p>
                  <div className="flex items-start gap-2 rounded-lg bg-primary/[0.05] px-3 py-2.5 text-primary-strong">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                    <span>Progress is saved locally as you write and to your profile when signed in.</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Print view */}
      <div className="hidden bg-white p-8 text-slate-900 print:block">
        <header className="mb-6 flex items-end justify-between border-b-2 border-indigo-700 pb-2">
          <div>
            <p className="text-[7pt] font-bold uppercase tracking-[0.2em] text-indigo-600">
              Personal growth · Intention worksheet
            </p>
            <h1 className="mt-1 font-serif text-[22pt] font-bold leading-none text-indigo-950">
              Intention Reflection Sheet: Setting Your North Star
            </h1>
          </div>
          <div className="text-[8pt] font-semibold text-slate-700">Integrated Healer Program</div>
        </header>
        <div className="space-y-7">
          {STEPS.map((step, index) => (
            <section key={step.id} className="break-inside-avoid">
              <h2 className="border-b border-slate-300 pb-1 text-[13pt] font-bold text-indigo-950">
                Part {index + 1} · {step.title}
              </h2>
              <div className="mt-2 space-y-4">
                {step.questions.map((question) => (
                  <div key={question.id}>
                    <p className="text-[10pt] font-semibold leading-snug text-slate-800">
                      {question.label}
                    </p>
                    <p className="text-[8.4pt] leading-snug text-slate-500">{question.sub}</p>
                    <div className="mt-1.5 min-h-[18mm] border border-slate-300 px-2 py-1.5 text-[10pt] leading-relaxed text-slate-800">
                      {formData[question.id] || (
                        <span className="text-slate-300">Write your answer here</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        title="Clear entire worksheet?"
        description="This will reset all your Intention worksheet entries. This cannot be undone."
        confirmLabel="Clear"
        onConfirm={executeReset}
      />
    </>
  );
};

export default InteractiveIntentionWorksheet;

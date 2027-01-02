import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2 } from "lucide-react";
import { PublicShell, publicPrimaryButton } from "@/components/layout/PublicShell";
import { showError } from "@/utils/toast";
import { cn } from "@/lib/utils";

// 16px on phones so iOS doesn't zoom the page on focus.
const fieldClass = "h-12 rounded-xl text-[16px] md:text-[15px]";

const VoiceOnboardingPage = () => {
  const { email } = useParams<{ email: string }>();
  const decodedEmail = email ? decodeURIComponent(email) : "";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [mobile, setMobile] = useState("");
  const [suburb, setSuburb] = useState("");
  const [goals, setGoals] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");

  useEffect(() => {
    if (!decodedEmail) return;
    const checkExisting = async () => {
      try {
        const { data } = await supabase.functions.invoke("public-voice-onboarding-get", {
          body: { email: decodedEmail },
        });
        if (data?.onboarding_completed) {
          setSubmitted(true);
        }
        if (data?.name) {
          setStudentName(data.name);
        }
      } catch {
        // No existing record — user can fill in fresh
      }
      setLoading(false);
    };
    checkExisting();
  }, [decodedEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decodedEmail) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke("voice-submit-onboarding", {
        body: {
          email: decodedEmail,
          name: studentName.trim() || null,
          mobile: mobile.trim() || null,
          suburb: suburb.trim() || null,
          goals: goals.trim() || null,
          experienceLevel: experienceLevel.trim() || null,
          additionalNotes: additionalNotes.trim() || null,
        },
      });
      if (error) throw error;
      setSubmitted(true);
    } catch (err: any) {
      showError(err.message || "Failed to submit");
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="landing flex min-h-[100dvh] items-center justify-center bg-background" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (submitted) {
    return (
      <PublicShell
        pageTitle="Profile received · Voice Studio"
        wordmark="Voice Studio"
        homeLink={false}
        icon={CheckCircle2}
        title="You're all set"
        description="Your profile has been submitted. Daniele will review it before your first lesson — see you there."
      />
    );
  }

  return (
    <PublicShell
      pageTitle="Student profile · Voice Studio"
      wordmark="Voice Studio"
      homeLink={false}
      align="start"
      title="Tell me about your voice"
      description="A few details before your first lesson. It takes about two minutes."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-foreground">Email</p>
          <p className="break-words text-[15px] text-muted-foreground">{decodedEmail}</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-name" className="text-[13px] font-medium text-foreground">
            Full name <span className="font-normal text-muted-foreground">(required)</span>
          </Label>
          <Input
            id="voice-name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="e.g. Jane Smith"
            autoComplete="name"
            required
            className={fieldClass}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-mobile" className="text-[13px] font-medium text-foreground">
            Mobile number <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="voice-mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="e.g. 0412 345 678"
            type="tel"
            autoComplete="tel"
            className={fieldClass}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-suburb" className="text-[13px] font-medium text-foreground">
            Suburb <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="voice-suburb"
            value={suburb}
            onChange={(e) => setSuburb(e.target.value)}
            placeholder="e.g. Toorak"
            autoComplete="address-level2"
            className={fieldClass}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-goals" className="text-[13px] font-medium text-foreground">
            What do you want to work on? <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="voice-goals"
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder="e.g. breath support, range, preparing for a performance…"
            rows={4}
            className="resize-none rounded-xl text-[16px] md:text-[15px]"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-level" className="text-[13px] font-medium text-foreground">
            Experience level <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <select
            id="voice-level"
            value={experienceLevel}
            onChange={(e) => setExperienceLevel(e.target.value)}
            className={cn(fieldClass, "w-full border border-border bg-background px-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25")}
          >
            <option value="">Select…</option>
            <option value="beginner">Beginner — never had formal lessons</option>
            <option value="intermediate">Intermediate — some experience</option>
            <option value="advanced">Advanced — experienced singer</option>
            <option value="professional">Professional — performs regularly</option>
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="voice-notes" className="text-[13px] font-medium text-foreground">
            Anything else I should know? <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="voice-notes"
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="Medical considerations, preferences or questions…"
            rows={3}
            className="resize-none rounded-xl text-[16px] md:text-[15px]"
          />
        </div>

        <Button type="submit" disabled={submitting || !studentName.trim()} className={cn(publicPrimaryButton, "w-full gap-2")}>
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting ? "Sending…" : "Send my profile"}
        </Button>
      </form>
    </PublicShell>
  );
};

export default VoiceOnboardingPage;

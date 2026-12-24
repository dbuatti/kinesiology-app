import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, UserPlus, Mic } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import { cn } from "@/lib/utils";

export interface VoiceOnboardingInitial {
  name?: string;
  email?: string;
  phone?: string;
  suburb?: string;
  notes?: string;
  practice?: "voice" | "piano";
}

interface VoiceOnboardingFormProps {
  onSuccess?: () => void;
  /** Prefill (e.g. from a transcript profile). Read on mount — remount with a new `key` to apply new values. */
  initial?: VoiceOnboardingInitial;
}

const FIELD_CLASS =
  "h-9 rounded-lg text-[16px] md:text-[13px]";

const VoiceOnboardingForm = ({ onSuccess, initial }: VoiceOnboardingFormProps) => {
  const navigate = useNavigate();
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [suburb, setSuburb] = useState(initial?.suburb ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [practice, setPractice] = useState<"voice" | "piano">(initial?.practice ?? "voice");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke("voice-onboard", {
        body: {
          name: name.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          suburb: suburb.trim() || null,
          notes: notes.trim() || null,
          practice,
        },
      });

      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || "Failed to create student");

      showSuccess(`${name.trim()} added to Voice Studio!`);
      setClientId(data.clientId ?? null);
      setCreated(true);
    } catch (err: any) {
      showError(err.message || "Failed to onboard student");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="flex flex-col items-center space-y-4 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
          <CheckCircle2 size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-foreground">
            Student onboarded
          </h3>
          <p className="mx-auto max-w-md text-[13px] leading-relaxed text-muted-foreground">
            {name} has been added to Voice Studio in Notion
            {clientId ? " and to People." : email.trim() ? "." : ". Add an email to link them to People."}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {clientId && (
            <Button
              className="h-9 rounded-lg text-[13px] font-medium"
              onClick={() => navigate(`/clients/${clientId}/hub`)}
            >
              Open their profile
            </Button>
          )}
          <Button
            variant="outline"
            className="h-9 rounded-lg text-[13px] font-medium"
            onClick={() => {
              setName("");
              setEmail("");
              setPhone("");
              setSuburb("");
              setNotes("");
              setPractice("voice");
              setClientId(null);
              setCreated(false);
            }}
          >
            <UserPlus size={15} />
            Add another student
          </Button>
          {onSuccess && (
            <Button variant="ghost" className="h-9 rounded-lg text-[13px] font-medium" onClick={onSuccess}>
              Done
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name" className="text-[11px] font-medium text-muted-foreground">
          Full name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Jane Smith"
          required
          className={FIELD_CLASS}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email" className="text-[11px] font-medium text-muted-foreground">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jane@example.com"
          className={FIELD_CLASS}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone" className="text-[11px] font-medium text-muted-foreground">
          Phone number
        </Label>
        <Input
          id="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+61 4XX XXX XXX"
          className={FIELD_CLASS}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="suburb" className="text-[11px] font-medium text-muted-foreground">
          Suburb
        </Label>
        <Input
          id="suburb"
          value={suburb}
          onChange={(e) => setSuburb(e.target.value)}
          placeholder="e.g. Toorak"
          className={FIELD_CLASS}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-[11px] font-medium text-muted-foreground">Lessons in</Label>
        <div
          role="group"
          aria-label="Lesson type"
          className="inline-flex rounded-xl bg-muted/60 p-1"
        >
          {(["voice", "piano"] as const).map((p) => {
            const active = practice === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => setPractice(p)}
                className={cn(
                  "h-8 rounded-lg px-3.5 text-[12px] font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes" className="text-[11px] font-medium text-muted-foreground">
          Onboarding notes{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any additional context about the student..."
          className="min-h-[96px] max-h-[480px] resize-y rounded-lg text-[16px] md:text-[13px]"
        />
      </div>

      <Button
        type="submit"
        disabled={submitting || !name.trim()}
        className="h-9 w-full rounded-lg text-[13px] font-medium"
      >
        {submitting ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <Mic size={15} />
        )}
        {submitting ? "Onboarding…" : "Onboard to Voice Studio"}
      </Button>
    </form>
  );
};

export default VoiceOnboardingForm;

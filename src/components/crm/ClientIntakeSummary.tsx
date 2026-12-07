import { ReactNode } from "react";
import { ExternalLink, Heart, ShieldAlert, Activity, Zap, User, Brain, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { calculateIntakeCompletion } from "@/components/crm/IntakeStatusBadge";

interface ClientIntakeSummaryProps {
  data: Record<string, unknown>;
  /** Present on the client page, where the form link opens in a new tab. */
  clientId?: string;
}

function Section({ title, icon: Icon, children }: { title: string; icon?: React.ComponentType<{ size?: number; className?: string }>; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-muted/30 p-4">
      <div className="mb-2 flex items-center gap-1.5">
        {Icon && <Icon size={12} className="text-primary-strong" />}
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {title}
        </h3>
      </div>
      <div className="divide-y divide-border/60">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  const answered = value != null && String(value).trim() !== "" && String(value).trim() !== "null" && String(value).trim() !== "undefined";
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-x-4">
      <div className="text-[11px] font-medium leading-snug text-muted-foreground break-words">{label}</div>
      <div className={`text-[13px] leading-relaxed whitespace-pre-wrap break-words ${answered ? "text-foreground" : "italic text-muted-foreground/60"}`}>
        {answered ? value : "Not answered"}
      </div>
    </div>
  );
}

function MultiRow({ label, value }: { label: string; value?: string[] | null }) {
  const answered = Array.isArray(value) && value.length > 0 && value.some((v) => String(v).trim() !== "");
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-x-4">
      <div className="text-[11px] font-medium leading-snug text-muted-foreground break-words">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {answered ? (
          value!.filter((v) => String(v).trim() !== "").map((v, i) => (
            <span key={i} className="inline-flex items-center rounded-md border border-border bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary-strong break-words">
              {v}
            </span>
          ))
        ) : (
          <span className="text-[13px] italic text-muted-foreground/60">Not answered</span>
        )}
      </div>
    </div>
  );
}

const yesNo = (v: unknown): string | undefined => {
  if (v === true || v === "true" || v === "Yes" || v === "yes") return "Yes";
  if (v === false || v === "false" || v === "No" || v === "no") return "No";
  if (v == null || v === "") return undefined;
  return String(v);
};

const fmtDate = (v: unknown): string | undefined => {
  if (!v) return undefined;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString();
};

export default function ClientIntakeSummary({ data, clientId }: ClientIntakeSummaryProps) {
  // The intake form writes ~42 loosely typed columns to the clients row; the
  // summary deliberately reads them generically, like IntakeStatusBadge does.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (data || {}) as Record<string, any>;
  const arr = (v: unknown): string[] | undefined =>
    Array.isArray(v) ? v.map(String) : v ? [String(v)] : undefined;
  const { filled, total, percent } = calculateIntakeCompletion(d);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <ClipboardList size={14} className="text-primary-strong" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-foreground">Onboarding form</p>
            <p className="text-[10px] text-muted-foreground">
              {percent}% answered ({filled}/{total} fields)
              {d.onboarding_submitted_at ? ` · submitted ${fmtDate(d.onboarding_submitted_at)}` : " · not submitted"}
            </p>
          </div>
        </div>
        {clientId && (
          <Button variant="outline" size="sm" className="h-7 rounded-lg text-[11px]" asChild>
            <a href={`/onboarding/${clientId}`} target="_blank" rel="noreferrer">
              Open form <ExternalLink size={12} className="ml-1.5" />
            </a>
          </Button>
        )}
      </div>

      <Section title="Personal details" icon={User}>
        <Row label="Name" value={d.name || [d.first_name, d.second_name].filter(Boolean).join(" ")} />
        <Row label="Date of birth" value={fmtDate(d.born)} />
        <Row label="Email" value={d.email} />
        <Row label="Phone" value={d.phone} />
        <Row label="Address" value={d.home_address} />
        <MultiRow label="Suburb" value={arr(d.suburbs)} />
        <Row label="Work / daily life" value={d.occupation} />
        <Row label="Children" value={yesNo(d.children)} />
        <Row label="How they found us" value={d.referral_source} />
        <Row
          label="Emergency contact"
          value={[d.emergency_contact_name, d.emergency_contact_relationship, d.emergency_contact_phone]
            .filter(Boolean)
            .join(" · ")}
        />
      </Section>

      <Section title="What brings them here" icon={Zap}>
        <Row label="Main thing they want help with" value={d.chief_complaint} />
        <Row label="One thing they'd change" value={d.change_one_thing} />
        <Row label="Never been the same since" value={d.never_been_same_since} />
        <Row label="Intensity / disruption" value={d.health_problem_severity} />
        <Row label="Current stress level" value={d.current_stress_level != null ? `${d.current_stress_level}/10` : undefined} />
        <Row label="Seen a doctor?" value={yesNo(d.seen_medical_doctor)} />
        <Row label="Medical history and injuries" value={d.medical_history} />
        <Row label="Medications and supplements" value={d.medications_supplements} />
      </Section>

      <Section title="Symptoms & patterns" icon={Activity}>
        <Row label="Worse when stressed?" value={yesNo(d.symptoms_worse_stress)} />
        <Row label="Worse when tired / run down?" value={yesNo(d.symptoms_worse_fatigue)} />
        <Row label="Movement effect" value={d.pain_movement} />
        <Row label="Energy dips" value={d.energy_worse_time} />
        <Row label="Sleep / wake times" value={d.sleep_schedule} />
        <Row label="Sleep quality" value={d.sleep_quality_details || d.sleep_quality} />
        <Row label="Digestive health" value={d.digestive_health} />
      </Section>

      <Section title="Health history" icon={ShieldAlert}>
        <Row label="Illnesses / flare-ups" value={d.specific_illnesses} />
        <Row label="Allergies / asthma / immune reactions" value={d.allergies_asthma} />
        <Row label="COVID-19 vaccinated?" value={yesNo(d.covid_vaccinated)} />
        <Row label="How many COVID shots" value={d.covid_shots != null ? String(d.covid_shots) : undefined} />
        <Row
          label="Concussion / head injury"
          value={
            yesNo(d.concussion_history) === "Yes"
              ? `Yes — ${d.concussion_details || "no details given"}`
              : yesNo(d.concussion_history)
          }
        />
        <MultiRow label="Birth experience" value={arr(d.birthing_experience)} />
        <MultiRow label="Family health history" value={arr(d.family_medical_history)} />
        <Row label="Alcohol" value={d.alcohol_frequency} />
      </Section>

      <Section title="Nervous system & emotional patterns" icon={Heart}>
        <Row label="Most avoided feeling" value={d.avoided_emotion} />
        <Row label="Wants more of" value={d.craved_emotion} />
        <Row label="Craving most right now" value={d.most_craved_human_need} />
        <MultiRow label="Stress response" value={arr(d.stress_response)} />
        <Row label="Startled by loud noises?" value={yesNo(d.startled_by_loud_noises)} />
        <Row label="Time to settle after trigger" value={d.emotional_regulation_time} />
      </Section>

      <Section title="What they've already tried" icon={Zap}>
        <MultiRow label="Therapies / approaches" value={arr(d.therapies_used)} />
        <Row label="What helped / what didn't" value={d.therapies_success} />
        <Row label="Other" value={d.therapies_other} />
      </Section>

      <Section title="Goals & expectations" icon={Brain}>
        <Row label="What 'working' looks like" value={d.goal_working} />
        <Row label="After 12 sessions" value={d.goal_12_sessions} />
        <Row label="What helps them feel safe" value={d.goal_safe_feeling} />
        <Row label="Availability" value={d.availability_notes} />
        <Row label="Anything else" value={d.additional_notes} />
      </Section>
    </div>
  );
}

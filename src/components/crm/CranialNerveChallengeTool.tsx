import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  Info,
  ListChecks,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { showError, showSuccess } from "@/utils/toast";
import {
  CN3_CORE_DIRECTIONS,
  DAILY_STATUS_FIELDS,
  LIGHT_DIRECTIONS,
  STATUS_OPTIONS,
  SYMPTOMS,
  cn2LightField,
  cn3CoreField,
  cn3DiagonalFields,
  deleteCranialDailyLog,
  emptyDailyLog,
  emptyWeeklyReview,
  fetchCranialChallengeLogs,
  fetchCranialChallengeReviews,
  rowToDailyForm,
  rowToWeeklyReview,
  saveCranialDailyLog,
  saveCranialWeeklyReview,
  type CnStatus,
  type CranialDailyLogRow,
  type DailyLogForm,
  type DailyStatusField,
  type SymptomCode,
  type WeeklyReviewForm,
} from "@/lib/cranial-challenge";

const todayISO = () => format(new Date(), "yyyy-MM-dd");

const formatLogDate = (date: string) => {
  if (!date) return "No date";
  try {
    return format(parseISO(date), "EEE d MMM yyyy");
  } catch {
    return date;
  }
};

const summarizeNerve = (form: DailyLogForm, fields: DailyStatusField[]): CnStatus => {
  const statuses = fields.map((field) => form[field]);
  if (statuses.includes("I")) return "I";
  if (statuses.some((status) => status === "C")) return "C";
  return null;
};

const cn1Fields: DailyStatusField[] = ["cn1_stem", "cn1_point", "cn1_smell_l", "cn1_smell_r"];
const cn2Fields: DailyStatusField[] = [
  "cn2_stem",
  "cn2_point_l",
  "cn2_point_r",
  ...LIGHT_DIRECTIONS.flatMap((direction) => [
    cn2LightField("l", direction.key),
    cn2LightField("r", direction.key),
  ]),
];
const cn3Fields: DailyStatusField[] = [
  "cn3_stem",
  "cn3_lid_l",
  "cn3_lid_r",
  ...CN3_CORE_DIRECTIONS.flatMap((direction) => [
    cn3CoreField("l", direction.key),
    cn3CoreField("r", direction.key),
  ]),
  ...cn3DiagonalFields("l"),
  ...cn3DiagonalFields("r"),
];

function StatusChip({ label, value }: { label: string; value: CnStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
        value === "I"
          ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          : value === "C"
            ? "border-primary/30 bg-primary/10 text-primary-strong"
            : "border-border bg-muted text-muted-foreground",
      )}
    >
      <span className="font-medium text-muted-foreground">{label}</span>
      {value ?? "—"}
    </span>
  );
}

function StatusToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CnStatus;
  onChange: (value: CnStatus) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-2.5 py-1.5">
      <p className="min-w-0 text-[12px] font-medium leading-tight text-foreground">{label}</p>
      <div
        className="flex shrink-0 items-center rounded-lg border border-border bg-background/60 p-0.5"
        role="group"
        aria-label={label}
      >
        {STATUS_OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={String(option.value)}
              type="button"
              title={option.title}
              aria-label={`${label} — ${option.title}`}
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "h-6 w-7 rounded-md border border-transparent text-[11px] font-semibold transition-colors",
                active
                  ? option.value === "I"
                    ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : option.value === "C"
                      ? "border-primary/30 bg-primary/10 text-primary-strong"
                      : "border-border bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-medium text-muted-foreground">{children}</p>;
}

function Panel({
  title,
  description,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  description?: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <header className="flex items-start gap-3 px-5 pb-3 pt-4">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
          <Icon size={14} className="text-muted-foreground" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-7 tracking-[-0.012em] text-foreground">{title}</h2>
          {description && <p className="-mt-0.5 text-[12px] text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
      </header>
      <div className="space-y-4 px-5 pb-5">{children}</div>
    </section>
  );
}

export function CranialNerveChallengeTool() {
  const [userId, setUserId] = useState<string | null>(null);
  const [logs, setLogs] = useState<CranialDailyLogRow[]>([]);
  const [reviews, setReviews] = useState<Record<number, WeeklyReviewForm>>({
    1: emptyWeeklyReview(1),
    2: emptyWeeklyReview(2),
    3: emptyWeeklyReview(3),
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [form, setForm] = useState<DailyLogForm>(() => emptyDailyLog(todayISO()));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CranialDailyLogRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reviewWeek, setReviewWeek] = useState(1);
  const [reviewDirty, setReviewDirty] = useState(false);
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (!cancelled) setLoadError("Sign in to save your challenge.");
          return;
        }
        if (cancelled) return;
        setUserId(user.id);
        const [logRows, reviewRows] = await Promise.all([
          fetchCranialChallengeLogs(user.id),
          fetchCranialChallengeReviews(user.id),
        ]);
        if (cancelled) return;
        setLogs(logRows);
        const nextReviews: Record<number, WeeklyReviewForm> = {
          1: emptyWeeklyReview(1),
          2: emptyWeeklyReview(2),
          3: emptyWeeklyReview(3),
        };
        reviewRows.forEach((row) => {
          nextReviews[row.week_number] = rowToWeeklyReview(row);
        });
        setReviews(nextReviews);
        const date = todayISO();
        const existing = logRows.find((row) => row.log_date === date);
        setSelectedDate(date);
        setForm(existing ? rowToDailyForm(existing) : emptyDailyLog(date));
        setSavedAt(existing?.updated_at ?? null);
      } catch (err: any) {
        console.error("Error loading cranial nerve challenge:", err);
        if (!cancelled) setLoadError(err?.message || "Couldn't load your challenge data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const updateForm = (patch: Partial<DailyLogForm>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setDirty(true);
    setSavedAt(null);
  };

  const setStatus = (field: DailyStatusField, value: CnStatus) => {
    updateForm({ [field]: value } as Partial<DailyLogForm>);
  };

  const selectDate = (date: string) => {
    if (!date) return;
    setSelectedDate(date);
    const existing = logs.find((row) => row.log_date === date);
    setForm(existing ? rowToDailyForm(existing) : emptyDailyLog(date));
    setDirty(false);
    setSavedAt(existing?.updated_at ?? null);
  };

  const toggleSymptom = (code: SymptomCode) => {
    const next = form.symptoms.includes(code)
      ? form.symptoms.filter((item) => item !== code)
      : [...form.symptoms, code];
    updateForm({ symptoms: next });
  };

  const setNumberField = (field: "sleep_hours" | "screen_hours" | "stress", raw: string) => {
    const value = raw === "" ? null : Number(raw);
    updateForm({ [field]: value !== null && Number.isFinite(value) ? value : null } as Partial<DailyLogForm>);
  };

  const handleSave = async () => {
    if (!userId) return;
    if (!form.log_date) {
      showError("Add a date before saving.");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCranialDailyLog(userId, form);
      setLogs((previous) => [
        saved,
        ...previous.filter((row) => row.log_date !== saved.log_date),
      ].sort((a, b) => b.log_date.localeCompare(a.log_date)));
      setForm(rowToDailyForm(saved));
      setSelectedDate(saved.log_date);
      setDirty(false);
      setSavedAt(saved.updated_at ?? new Date().toISOString());
      showSuccess("Daily log saved.");
    } catch (err: any) {
      console.error("Error saving cranial daily log:", err);
      showError(err?.message || "Couldn't save the daily log.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCranialDailyLog(deleteTarget.id);
      setLogs((previous) => previous.filter((row) => row.id !== deleteTarget.id));
      if (deleteTarget.log_date === selectedDate) {
        setForm(emptyDailyLog(selectedDate));
        setDirty(false);
        setSavedAt(null);
      }
      setDeleteTarget(null);
      showSuccess("Daily log deleted.");
    } catch (err: any) {
      console.error("Error deleting cranial daily log:", err);
      showError(err?.message || "Couldn't delete the daily log.");
    } finally {
      setDeleting(false);
    }
  };

  const review = reviews[reviewWeek];
  const updateReview = (patch: Partial<WeeklyReviewForm>) => {
    setReviews((previous) => ({
      ...previous,
      [reviewWeek]: { ...previous[reviewWeek], ...patch },
    }));
    setReviewDirty(true);
  };

  const handleSaveReview = async () => {
    if (!userId) return;
    setSavingReview(true);
    try {
      const saved = await saveCranialWeeklyReview(userId, review);
      setReviews((previous) => ({
        ...previous,
        [reviewWeek]: rowToWeeklyReview(saved),
      }));
      setReviewDirty(false);
      showSuccess(`Week ${reviewWeek} review saved.`);
    } catch (err: any) {
      console.error("Error saving weekly review:", err);
      showError(err?.message || "Couldn't save the weekly review.");
    } finally {
      setSavingReview(false);
    }
  };

  const sortedDates = useMemo(
    () => logs.map((row) => row.log_date).sort((a, b) => a.localeCompare(b)),
    [logs],
  );
  const dayNumber = sortedDates.includes(selectedDate) ? sortedDates.indexOf(selectedDate) + 1 : null;
  const progressPercent = Math.min(100, (logs.length / 21) * 100);

  if (loading) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="animate-spin" size={20} />
        <p className="text-[13px]">Loading your 21-day challenge…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
        <p className="text-[14px] font-semibold text-foreground">Couldn't open the challenge</p>
        <p className="mt-1 text-[12px] text-muted-foreground">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        icon={ListChecks}
        title="CN I–III 21-Day Challenge"
        subtitle="Daily self-practice screen for cranial nerves I–III, saved to your account."
        actions={
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[12px] font-semibold tabular-nums text-foreground shadow-xs">
              {logs.length} / 21 days
            </span>
          </div>
        }
      />

      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <p className="font-medium text-foreground">21-day progress</p>
          <p className="text-muted-foreground">
            {logs.length >= 21 ? "Challenge complete — review your patterns." : `${Math.max(0, 21 - logs.length)} days to go`}
          </p>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span><b className="text-foreground">C</b> clear</span>
          <span><b className="text-rose-700 dark:text-rose-300">I</b> inhibited</span>
          <span><b>—</b> not tested</span>
          <span>Reflex point first, stimulus second.</span>
          <span>Wait 5–10s after a flag before the next test.</span>
        </div>
      </div>

      <Panel
        title="Daily log"
        description="Add the date, work through CN I–III, check the stems and save every field."
        icon={ClipboardCheck}
        action={
          <span className="text-[11px] text-muted-foreground">
            {savedAt ? `Saved ${format(new Date(savedAt), "h:mm a")}` : dirty ? "Unsaved changes" : "Ready"}
          </span>
        }
      >
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <FieldLabel>Log date</FieldLabel>
              <Input
                type="date"
                value={form.log_date}
                onChange={(event) => selectDate(event.target.value)}
                className="h-9 w-[170px]"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => selectDate(todayISO())}>
              Today
            </Button>
            <div className="pb-1.5 text-[11px] text-muted-foreground">
              {dayNumber ? `Day ${dayNumber} of 21` : "New day"}
              {logs.some((row) => row.log_date === form.log_date) ? " · saved entry" : ""}
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving || !userId} className="shrink-0">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? "Saving…" : "Save daily log"}
          </Button>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/[0.04] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0 text-primary" />
          <p>
            <span className="font-medium text-foreground">CN III eye guide:</span> test the eye whose eyelid point flagged.
            CN III = toward bridge of nose (medial/convergence), up, down, open eyelid slowly. CN IV = down toward tip of nose;
            CN VI = lateral only. Left/right in a movement name is the direction the eye looks, not the eye being tested.
          </p>
        </div>

        <div className="grid gap-4">
          <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-foreground">CN I — Olfactory</h3>
              <span className="text-[11px] text-muted-foreground">Stem: olfactory bulb (forebrain)</span>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              <StatusToggle
                label="Stem check — olfactory bulb (forebrain)"
                value={form.cn1_stem}
                onChange={(value) => setStatus("cn1_stem", value)}
              />
              <StatusToggle
                label="Reflex point — Yintang (between/above eyebrows)"
                value={form.cn1_point}
                onChange={(value) => setStatus("cn1_point", value)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <StatusToggle
                label="Smell — left nostril"
                value={form.cn1_smell_l}
                onChange={(value) => setStatus("cn1_smell_l", value)}
              />
              <StatusToggle
                label="Smell — right nostril"
                value={form.cn1_smell_r}
                onChange={(value) => setStatus("cn1_smell_r", value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-foreground">CN II — Optic</h3>
              <span className="text-[11px] text-muted-foreground">Stem: retina → thalamus (diencephalon)</span>
            </div>
            <div className="grid gap-2 md:grid-cols-3">
              <StatusToggle
                label="Stem check — retina → thalamus (diencephalon)"
                value={form.cn2_stem}
                onChange={(value) => setStatus("cn2_stem", value)}
              />
              <StatusToggle
                label="Reflex point — BL2 left (inner eyebrow)"
                value={form.cn2_point_l}
                onChange={(value) => setStatus("cn2_point_l", value)}
              />
              <StatusToggle
                label="Reflex point — BL2 right (inner eyebrow)"
                value={form.cn2_point_r}
                onChange={(value) => setStatus("cn2_point_r", value)}
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {(["l", "r"] as const).map((side) => (
                <div key={side} className="space-y-2 rounded-lg border border-border/70 bg-card p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {side === "l" ? "Left eye" : "Right eye"} — light directions
                  </p>
                  <div className="grid gap-1.5">
                    {LIGHT_DIRECTIONS.map((direction) => {
                      const field = cn2LightField(side, direction.key);
                      return (
                        <StatusToggle
                          key={field}
                          label={`${direction.label} (${direction.short})`}
                          value={form[field]}
                          onChange={(value) => setStatus(field, value)}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-foreground">CN III — Oculomotor</h3>
              <span className="text-[11px] text-muted-foreground">Stem: midbrain — GV26 philtrum + auditory nerve</span>
            </div>
            <div className="grid gap-2 md:grid-cols-3">
              <StatusToggle
                label="Stem check — midbrain (GV26 + auditory nerve)"
                value={form.cn3_stem}
                onChange={(value) => setStatus("cn3_stem", value)}
              />
              <StatusToggle
                label="Eyelid point — left (III / IV / VI cluster)"
                value={form.cn3_lid_l}
                onChange={(value) => setStatus("cn3_lid_l", value)}
              />
              <StatusToggle
                label="Eyelid point — right (III / IV / VI cluster)"
                value={form.cn3_lid_r}
                onChange={(value) => setStatus("cn3_lid_r", value)}
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {(["l", "r"] as const).map((side) => {
                const diagonalFields = cn3DiagonalFields(side);
                return (
                  <div key={side} className="space-y-2 rounded-lg border border-border/70 bg-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {side === "l" ? "Left eye" : "Right eye"} — isolate CN III
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        {side === "l" ? "diagonals: up-right / down-right" : "diagonals: up-left / down-left"}
                      </span>
                    </div>
                    <div className="grid gap-1.5">
                      {CN3_CORE_DIRECTIONS.map((direction) => {
                        const field = cn3CoreField(side, direction.key);
                        return (
                          <StatusToggle
                            key={field}
                            label={`${direction.label} (${direction.short})`}
                            value={form[field]}
                            onChange={(value) => setStatus(field, value)}
                          />
                        );
                      })}
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        <StatusToggle
                          label={`Optional diagonal — ${side === "l" ? "up-right" : "up-left"}`}
                          value={form[diagonalFields[0]]}
                          onChange={(value) => setStatus(diagonalFields[0], value)}
                        />
                        <StatusToggle
                          label={`Optional diagonal — ${side === "l" ? "down-right" : "down-left"}`}
                          value={form[diagonalFields[1]]}
                          onChange={(value) => setStatus(diagonalFields[1], value)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-foreground">Context &amp; notes</h3>
            <span className="text-[11px] text-muted-foreground">Track sleep, screen, stress and symptoms with the screen.</span>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <button
              type="button"
              onClick={() => updateForm({ baseline_im: !form.baseline_im })}
              aria-pressed={form.baseline_im}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[12px] font-medium transition-colors",
                form.baseline_im
                  ? "border-primary/30 bg-primary/10 text-primary-strong"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded border",
                  form.baseline_im ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
                )}
              >
                {form.baseline_im && <Check size={11} />}
              </span>
              Baseline IM strong
            </button>
            <div className="space-y-1">
              <FieldLabel>Sleep h</FieldLabel>
              <Input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={form.sleep_hours ?? ""}
                onChange={(event) => setNumberField("sleep_hours", event.target.value)}
                placeholder="e.g. 7.5"
                className="h-9 w-[100px]"
              />
            </div>
            <div className="space-y-1">
              <FieldLabel>Screen h</FieldLabel>
              <Input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={form.screen_hours ?? ""}
                onChange={(event) => setNumberField("screen_hours", event.target.value)}
                placeholder="e.g. 6"
                className="h-9 w-[100px]"
              />
            </div>
            <div className="space-y-1">
              <FieldLabel>Stress 0–5</FieldLabel>
              <Input
                type="number"
                min={0}
                max={5}
                step={1}
                value={form.stress ?? ""}
                onChange={(event) => setNumberField("stress", event.target.value)}
                placeholder="0–5"
                className="h-9 w-[90px]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Symptoms</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {SYMPTOMS.map((symptom) => {
                const active = form.symptoms.includes(symptom.code);
                return (
                  <button
                    key={symptom.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSymptom(symptom.code)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-primary/30 bg-primary/10 text-primary-strong"
                        : "border-border bg-card text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <span className="font-semibold">{symptom.code}</span>
                    <span>{symptom.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Pattern / next step / notes</FieldLabel>
            <Textarea
              value={form.notes}
              onChange={(event) => updateForm({ notes: event.target.value })}
              placeholder="What showed up, what you noticed, and what you'll check or do next…"
              rows={3}
              className="min-h-[82px]"
            />
          </div>
        </div>
      </Panel>

      <Panel
        title="Saved entries"
        description={`${logs.length} of 21 days logged — click an entry to edit it.`}
        icon={CalendarDays}
      >
        {logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-5 text-center text-[12px] text-muted-foreground">
            No daily logs yet. Fill in today's screen above and press <b className="text-foreground">Save daily log</b>.
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
            {logs.map((log) => {
              const formForLog = rowToDailyForm(log);
              const isSelected = log.log_date === selectedDate;
              const day = sortedDates.indexOf(log.log_date) + 1;
              return (
                <div
                  key={log.id}
                  className={cn(
                    "flex flex-col gap-3 p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    isSelected && "bg-primary/[0.04]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectDate(log.log_date)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-[12px] font-semibold tabular-nums text-primary">
                      {day}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-foreground">{formatLogDate(log.log_date)}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusChip label="CN I" value={summarizeNerve(formForLog, cn1Fields)} />
                        <StatusChip label="CN II" value={summarizeNerve(formForLog, cn2Fields)} />
                        <StatusChip label="CN III" value={summarizeNerve(formForLog, cn3Fields)} />
                        <StatusChip label="Stem I" value={log.cn1_stem} />
                        <StatusChip label="Stem II" value={log.cn2_stem} />
                        <StatusChip label="Stem III" value={log.cn3_stem} />
                      </span>
                      {log.notes && (
                        <span className="mt-1 block truncate text-[11px] text-muted-foreground">{log.notes}</span>
                      )}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => selectDate(log.log_date)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete log for ${formatLogDate(log.log_date)}`}
                      onClick={() => setDeleteTarget(log)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel
        title="Weekly review"
        description="Capture the pattern from each week — saved to your account."
        icon={ClipboardCheck}
        action={
          <span className="text-[11px] text-muted-foreground">
            {reviewDirty ? "Unsaved changes" : "Saved"}
          </span>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3].map((week) => (
            <Button
              key={week}
              type="button"
              size="sm"
              variant={reviewWeek === week ? "default" : "outline"}
              onClick={() => {
                setReviewWeek(week);
                setReviewDirty(false);
              }}
            >
              Week {week}
            </Button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <FieldLabel>Most frequent flag (nerve + side)</FieldLabel>
            <Input
              value={review.most_frequent_flag}
              onChange={(event) => updateReview({ most_frequent_flag: event.target.value })}
              placeholder="e.g. CN II left — light above"
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>CN III direction pattern (M / U / D / Lid)</FieldLabel>
            <Input
              value={review.cn3_direction_pattern}
              onChange={(event) => updateReview({ cn3_direction_pattern: event.target.value })}
              placeholder="e.g. Right eye medial"
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Context link (sleep · screen · stress)</FieldLabel>
            <Input
              value={review.context_link}
              onChange={(event) => updateReview({ context_link: event.target.value })}
              placeholder="What tracked with the flags?"
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Confidence 1–5</FieldLabel>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`Confidence ${value}`}
                  aria-pressed={review.confidence === value}
                  onClick={() => updateReview({ confidence: review.confidence === value ? null : value })}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border text-[12px] font-semibold transition-colors",
                    review.confidence === value
                      ? "border-primary/30 bg-primary/10 text-primary-strong"
                      : "border-border bg-card text-muted-foreground hover:bg-muted",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <FieldLabel>What I noticed / one thing to check next week</FieldLabel>
            <Textarea
              value={review.what_noticed}
              onChange={(event) => updateReview({ what_noticed: event.target.value })}
              rows={3}
              placeholder="Patterns, surprises, what you want to review…"
            />
          </div>
          <div className="space-y-1.5">
            <FieldLabel>If a correction was indicated: what / retest result / next step</FieldLabel>
            <Textarea
              value={review.correction_notes}
              onChange={(event) => updateReview({ correction_notes: event.target.value })}
              rows={3}
              placeholder="Correction, retest result and next step…"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button onClick={handleSaveReview} disabled={savingReview || !userId}>
            {savingReview ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {savingReview ? "Saving…" : `Save week ${reviewWeek} review`}
          </Button>
        </div>
      </Panel>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete this daily log?"
        description={deleteTarget ? `This will remove the log for ${formatLogDate(deleteTarget.log_date)}.` : undefined}
        confirmLabel={deleting ? "Deleting…" : "Delete log"}
        onConfirm={handleDelete}
        disabled={deleting}
      />
    </div>
  );
}

export default CranialNerveChallengeTool;

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { Check, Info, ListChecks, Loader2, Save, Trash2 } from "lucide-react";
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

function StatusControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CnStatus;
  onChange: (value: CnStatus) => void;
}) {
  return (
    <div
      className="inline-flex shrink-0 items-center rounded-lg border border-border bg-background/60 p-0.5"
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
  );
}

function StatusRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CnStatus;
  onChange: (value: CnStatus) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-1.5 last:border-b-0">
      <span className="min-w-0 text-[12px] font-medium text-foreground">{label}</span>
      <StatusControl label={label} value={value} onChange={onChange} />
    </div>
  );
}

function SectionHeader({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
      {meta && <span className="text-[11px] text-muted-foreground">{meta}</span>}
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-medium text-muted-foreground">{children}</p>;
}

type TabId = "log" | "history" | "review";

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
  const [activeTab, setActiveTab] = useState<TabId>("log");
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

  const selectDate = (date: string, openLog = false) => {
    if (!date) return;
    setSelectedDate(date);
    const existing = logs.find((row) => row.log_date === date);
    setForm(existing ? rowToDailyForm(existing) : emptyDailyLog(date));
    setDirty(false);
    setSavedAt(existing?.updated_at ?? null);
    if (openLog) setActiveTab("log");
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
      <div className="mx-auto max-w-xl p-6 text-center">
        <p className="text-[14px] font-semibold text-foreground">Couldn't open the challenge</p>
        <p className="mt-1 text-[12px] text-muted-foreground">{loadError}</p>
      </div>
    );
  }

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "log", label: "Daily log" },
    { id: "history", label: "History", count: logs.length },
    { id: "review", label: "Weekly review" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <PageHeader
        icon={ListChecks}
        title="CN I–III 21-Day Challenge"
        subtitle="Daily self-practice screen for cranial nerves I–III, saved to your account."
        actions={
          <span className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[12px] font-semibold tabular-nums text-foreground shadow-xs">
            {logs.length} / 21 days
          </span>
        }
      />

      <div className="space-y-1.5 border-y border-border py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <p className="font-medium text-foreground">21-day progress</p>
          <p className="text-muted-foreground">
            {logs.length >= 21 ? "Challenge complete — review your patterns." : `${Math.max(0, 21 - logs.length)} days to go`}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative px-3 py-2 text-[13px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-1.5 text-[11px] tabular-nums text-muted-foreground">{tab.count}</span>
              )}
              {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>

      {activeTab === "log" && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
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
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-muted-foreground">
                {savedAt ? `Saved ${format(new Date(savedAt), "h:mm a")}` : dirty ? "Unsaved changes" : "Ready"}
              </span>
              <Button onClick={handleSave} disabled={saving || !userId} className="shrink-0">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {saving ? "Saving…" : "Save daily log"}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span><b className="text-foreground">C</b> clear</span>
            <span><b className="text-rose-700 dark:text-rose-300">I</b> inhibited</span>
            <span><b>—</b> not tested</span>
            <span>Reflex point first, stimulus second.</span>
            <span>Wait 5–10s after a flag before the next test.</span>
          </div>

          <div className="flex items-start gap-2 border-l-2 border-primary/40 pl-3 text-[11px] leading-relaxed text-muted-foreground">
            <Info size={14} className="mt-0.5 shrink-0 text-primary" />
            <p>
              <span className="font-medium text-foreground">CN III eye guide:</span> test the eye whose eyelid point flagged.
              CN III = toward bridge of nose (medial/convergence), up, down, open eyelid slowly. CN IV = down toward tip of nose;
              CN VI = lateral only. Left/right in a movement name is the direction the eye looks, not the eye being tested.
            </p>
          </div>

          <section className="space-y-2">
            <SectionHeader title="CN I — Olfactory" meta="Stem: olfactory bulb (forebrain)" />
            <p className="text-[11px] text-muted-foreground">
              One reflex point: Yintang (between/above eyebrows). If it flags, use the smell stimulus one nostril at a time to lateralise left vs right.
            </p>
            <div className="grid gap-x-8 md:grid-cols-2">
              <StatusRow
                label="Stem check — olfactory bulb (forebrain)"
                value={form.cn1_stem}
                onChange={(value) => setStatus("cn1_stem", value)}
              />
              <StatusRow
                label="Reflex point (single, midline) — Yintang"
                value={form.cn1_point}
                onChange={(value) => setStatus("cn1_point", value)}
              />
              <StatusRow
                label="Smell stim — left nostril (lateralises)"
                value={form.cn1_smell_l}
                onChange={(value) => setStatus("cn1_smell_l", value)}
              />
              <StatusRow
                label="Smell stim — right nostril (lateralises)"
                value={form.cn1_smell_r}
                onChange={(value) => setStatus("cn1_smell_r", value)}
              />
            </div>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <SectionHeader title="CN II — Optic" meta="Stem: retina → thalamus (diencephalon)" />
            <div className="grid gap-x-8 md:grid-cols-2">
              <StatusRow
                label="Stem check — retina → thalamus (diencephalon)"
                value={form.cn2_stem}
                onChange={(value) => setStatus("cn2_stem", value)}
              />
              <StatusRow
                label="Reflex point — BL2 left (inner eyebrow)"
                value={form.cn2_point_l}
                onChange={(value) => setStatus("cn2_point_l", value)}
              />
              <StatusRow
                label="Reflex point — BL2 right (inner eyebrow)"
                value={form.cn2_point_r}
                onChange={(value) => setStatus("cn2_point_r", value)}
              />
            </div>
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-1.5 pr-3 text-left text-[11px] font-medium text-muted-foreground">Light direction</th>
                  <th className="pb-1.5 text-center text-[11px] font-medium text-muted-foreground">Left eye</th>
                  <th className="pb-1.5 text-center text-[11px] font-medium text-muted-foreground">Right eye</th>
                </tr>
              </thead>
              <tbody>
                {LIGHT_DIRECTIONS.map((direction) => {
                  const leftField = cn2LightField("l", direction.key);
                  const rightField = cn2LightField("r", direction.key);
                  return (
                    <tr key={direction.key} className="border-b border-border/60 last:border-b-0">
                      <td className="py-1.5 pr-3 text-foreground">
                        {direction.label} <span className="text-muted-foreground">({direction.short})</span>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <StatusControl
                          label={`${direction.label} — left eye`}
                          value={form[leftField]}
                          onChange={(value) => setStatus(leftField, value)}
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <StatusControl
                          label={`${direction.label} — right eye`}
                          value={form[rightField]}
                          onChange={(value) => setStatus(rightField, value)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <SectionHeader title="CN III — Oculomotor" meta="Stem: midbrain — GV26 philtrum + auditory nerve" />
            <div className="grid gap-x-8 md:grid-cols-2">
              <StatusRow
                label="Stem check — midbrain (GV26 + auditory nerve)"
                value={form.cn3_stem}
                onChange={(value) => setStatus("cn3_stem", value)}
              />
              <StatusRow
                label="Eyelid point — left (III / IV / VI cluster)"
                value={form.cn3_lid_l}
                onChange={(value) => setStatus("cn3_lid_l", value)}
              />
              <StatusRow
                label="Eyelid point — right (III / IV / VI cluster)"
                value={form.cn3_lid_r}
                onChange={(value) => setStatus("cn3_lid_r", value)}
              />
            </div>
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-1.5 pr-3 text-left text-[11px] font-medium text-muted-foreground">Isolate CN III</th>
                  <th className="pb-1.5 text-center text-[11px] font-medium text-muted-foreground">Left eye</th>
                  <th className="pb-1.5 text-center text-[11px] font-medium text-muted-foreground">Right eye</th>
                </tr>
              </thead>
              <tbody>
                {CN3_CORE_DIRECTIONS.map((direction) => {
                  const leftField = cn3CoreField("l", direction.key);
                  const rightField = cn3CoreField("r", direction.key);
                  return (
                    <tr key={direction.key} className="border-b border-border/60 last:border-b-0">
                      <td className="py-1.5 pr-3 text-foreground">
                        {direction.label} <span className="text-muted-foreground">({direction.short})</span>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <StatusControl
                          label={`${direction.label} — left eye`}
                          value={form[leftField]}
                          onChange={(value) => setStatus(leftField, value)}
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <StatusControl
                          label={`${direction.label} — right eye`}
                          value={form[rightField]}
                          onChange={(value) => setStatus(rightField, value)}
                        />
                      </td>
                    </tr>
                  );
                })}
                {(() => {
                  const [leftUp, leftDown] = cn3DiagonalFields("l");
                  const [rightUp, rightDown] = cn3DiagonalFields("r");
                  return (
                    <>
                      <tr className="border-b border-border/60">
                        <td className="py-1.5 pr-3 text-foreground">
                          Optional diagonal — up
                          <span className="block text-[10px] text-muted-foreground">left eye up-right · right eye up-left</span>
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <StatusControl
                            label="Optional diagonal up — left eye (up-right)"
                            value={form[leftUp]}
                            onChange={(value) => setStatus(leftUp, value)}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <StatusControl
                            label="Optional diagonal up — right eye (up-left)"
                            value={form[rightUp]}
                            onChange={(value) => setStatus(rightUp, value)}
                          />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 pr-3 text-foreground">
                          Optional diagonal — down
                          <span className="block text-[10px] text-muted-foreground">left eye down-right · right eye down-left</span>
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <StatusControl
                            label="Optional diagonal down — left eye (down-right)"
                            value={form[leftDown]}
                            onChange={(value) => setStatus(leftDown, value)}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <StatusControl
                            label="Optional diagonal down — right eye (down-left)"
                            value={form[rightDown]}
                            onChange={(value) => setStatus(rightDown, value)}
                          />
                        </td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <SectionHeader title="Context & notes" meta="Sleep, screen, stress and symptoms." />
            <div className="flex flex-wrap items-end gap-4">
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
          </section>
        </div>
      )}

      {activeTab === "history" && (
        <div>
          <p className="mb-3 text-[12px] text-muted-foreground">
            {logs.length} of 21 days logged — click an entry to edit it.
          </p>
          {logs.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-muted-foreground">
              No daily logs yet. Fill in today's screen and press <b className="text-foreground">Save daily log</b>.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {logs.map((log) => {
                const formForLog = rowToDailyForm(log);
                const isSelected = log.log_date === selectedDate;
                const day = sortedDates.indexOf(log.log_date) + 1;
                return (
                  <div
                    key={log.id}
                    className={cn(
                      "flex flex-col gap-3 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                      isSelected && "bg-primary/[0.03]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => selectDate(log.log_date, true)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <span className="w-6 shrink-0 pt-0.5 text-[12px] font-semibold tabular-nums text-primary">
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
                      <Button variant="outline" size="sm" onClick={() => selectDate(log.log_date, true)}>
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
        </div>
      )}

      {activeTab === "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
            <span className="text-[11px] text-muted-foreground">
              {reviewDirty ? "Unsaved changes" : "Saved"}
            </span>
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
        </div>
      )}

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

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { addDays, format, parseISO } from "date-fns";
import { ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Clipboard, ListChecks, Loader2, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { showError, showSuccess } from "@/utils/toast";
import { PATHWAY_DIRECTION } from "@/lib/pathway-direction";
import {
  PATHWAY_SHORT_LABEL,
} from "@/components/crm/reflex-corrections/types";
import { correctionSummary } from "@/lib/corrections";
import { CranialNerveCorrectionPanel } from "@/components/crm/CranialNerveCorrectionPanel";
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
import {
  CRANIAL_PATHWAY_NAMES,
  cranialStatusText,
  fetchCranialChallengeStates,
  formatAllLogsReport,
  formatDailyLogReport,
  type CranialChallengeStateRow,
} from "@/lib/cranial-corrections";

const todayISO = () => format(new Date(), "yyyy-MM-dd");

const formatLogDate = (date: string) => {
  if (!date) return "No date";
  try {
    return format(parseISO(date), "EEE d MMM yyyy");
  } catch {
    return date;
  }
};

const formatShortLogDate = (date: string) => {
  try {
    return format(parseISO(date), "EEE d MMM");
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

const cn1Fields: DailyStatusField[] = ["cn1_point", "cn1_smell_l", "cn1_smell_r"];
const cn2Fields: DailyStatusField[] = [
  "cn2_point_l",
  "cn2_point_r",
  ...LIGHT_DIRECTIONS.flatMap((direction) => [
    cn2LightField("l", direction.key),
    cn2LightField("r", direction.key),
  ]),
];
const cn3Fields: DailyStatusField[] = [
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
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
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
              "h-11 w-11 rounded-md border border-transparent text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:h-8 md:w-9 md:text-[12px]",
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
  eyebrow,
}: {
  label: string;
  value: CnStatus;
  onChange: (value: CnStatus) => void;
  eyebrow?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 py-2 last:border-b-0 md:gap-4 md:py-1.5">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        {eyebrow && (
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {eyebrow}
          </span>
        )}
        <span className="min-w-0 text-[14px] font-medium leading-snug text-foreground md:text-[13px]">{label}</span>
      </span>
      <StatusControl label={label} value={value} onChange={onChange} />
    </div>
  );
}

function ReportStatus({ status, cleared = false }: { status: CnStatus; cleared?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
          status === "I"
            ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            : status === "C"
              ? "border-primary/30 bg-primary/10 text-primary-strong"
              : "border-border bg-muted text-muted-foreground",
        )}
      >
        <span aria-hidden>{status === "I" ? "↓" : status === "C" ? "✓" : "—"}</span>
        {cranialStatusText(status)}
      </span>
      {cleared && (
        <span className="rounded-full border border-cleared/25 bg-cleared/10 px-1.5 py-0.5 text-[11px] font-semibold text-cleared">
          cleared
        </span>
      )}
    </span>
  );
}

function ReportRow({ label, status, cleared }: { label: string; status: CnStatus; cleared?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 py-1.5 last:border-b-0">
      <span className="text-[13px] text-foreground">{label}</span>
      <ReportStatus status={status} cleared={cleared} />
    </div>
  );
}

function SectionHeader({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="font-serif text-[18px] font-medium leading-tight tracking-[-0.015em] text-primary-strong">
        {title}
      </h2>
      {meta && <span className="text-[11px] text-muted-foreground">{meta}</span>}
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-medium text-muted-foreground md:text-[11px]">{children}</p>;
}

/** The save action, pinned above the tab bar on phones so it never needs a
 *  scroll back to the top. Portalled: the hub's panes would trap `sticky`. */
function PhoneActionBar({ status, children }: { status: string; children: ReactNode }) {
  return createPortal(
    <div
      data-page-action-bar
      className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 border-t border-border bg-background/95 px-3 py-2 backdrop-blur-xl md:hidden print:hidden"
    >
      <button
        type="button"
        aria-label="Back to top"
        title="Back to top"
        onClick={() => document.getElementById("main-scroll-container")?.scrollTo({ top: 0, behavior: "smooth" })}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
      >
        <ArrowUp size={18} />
      </button>
      <p aria-live="polite" className="min-w-0 flex-1 text-[12px] leading-tight text-muted-foreground">
        {status}
      </p>
      {children}
    </div>,
    document.body,
  );
}

type TabId = "log" | "history" | "corrections" | "review";

export function CranialNerveChallengeTool() {
  const [userId, setUserId] = useState<string | null>(null);
  const [logs, setLogs] = useState<CranialDailyLogRow[]>([]);
  const [states, setStates] = useState<Record<string, CranialChallengeStateRow>>({});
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
  const [reportDate, setReportDate] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reviewWeek, setReviewWeek] = useState(1);
  const [dirtyWeeks, setDirtyWeeks] = useState<number[]>([]);
  const [savedWeeks, setSavedWeeks] = useState<number[]>([]);
  const [savingReview, setSavingReview] = useState(false);
  /** A date the user tried to open while the current log had unsaved changes. */
  const [pendingDate, setPendingDate] = useState<{ date: string; openLog: boolean } | null>(null);
  const [eyeGuideOpen, setEyeGuideOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);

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
        const [logRows, reviewRows, stateRows] = await Promise.all([
          fetchCranialChallengeLogs(user.id),
          fetchCranialChallengeReviews(user.id),
          fetchCranialChallengeStates(user.id),
        ]);
        if (cancelled) return;
        setLogs(logRows);
        setStates(stateRows);
        const nextReviews: Record<number, WeeklyReviewForm> = {
          1: emptyWeeklyReview(1),
          2: emptyWeeklyReview(2),
          3: emptyWeeklyReview(3),
        };
        reviewRows.forEach((row) => {
          nextReviews[row.week_number] = rowToWeeklyReview(row);
        });
        setReviews(nextReviews);
        setSavedWeeks(reviewRows.map((row) => row.week_number));
        const date = todayISO();
        const existing = logRows.find((row) => row.log_date === date);
        setSelectedDate(date);
        setForm(existing ? rowToDailyForm(existing) : emptyDailyLog(date));
        setSavedAt(existing?.updated_at ?? null);
        setReportDate(logRows[0]?.log_date ?? null);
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
    if (date === selectedDate) {
      if (openLog) setActiveTab("log");
      return;
    }
    if (dirty) {
      setPendingDate({ date, openLog });
      return;
    }
    openDate(date, openLog);
  };

  const openDate = (date: string, openLog = false) => {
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

  const setNumberField = (field: "sleep_hours" | "screen_hours", raw: string) => {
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
      setReportDate(saved.log_date);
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
      const remaining = logs.filter((row) => row.id !== deleteTarget.id);
      setLogs(remaining);
      if (deleteTarget.log_date === selectedDate) {
        setForm(emptyDailyLog(selectedDate));
        setDirty(false);
        setSavedAt(null);
      }
      if (reportDate === deleteTarget.log_date) {
        setReportDate(remaining[0]?.log_date ?? null);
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

  const handleCorrectionStateChange = (row: CranialChallengeStateRow) => {
    setStates((previous) => ({ ...previous, [row.log_date]: row }));
  };

  const review = reviews[reviewWeek];
  const updateReview = (patch: Partial<WeeklyReviewForm>) => {
    setReviews((previous) => ({
      ...previous,
      [reviewWeek]: { ...previous[reviewWeek], ...patch },
    }));
    setDirtyWeeks((previous) => (previous.includes(reviewWeek) ? previous : [...previous, reviewWeek]));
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
      setDirtyWeeks((previous) => previous.filter((week) => week !== reviewWeek));
      setSavedWeeks((previous) => (previous.includes(reviewWeek) ? previous : [...previous, reviewWeek]));
      showSuccess(`Week ${reviewWeek} review saved.`);
    } catch (err: any) {
      console.error("Error saving weekly review:", err);
      showError(err?.message || "Couldn't save the weekly review.");
    } finally {
      setSavingReview(false);
    }
  };

  const copyToClipboard = async (key: string, text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showSuccess(message);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch (err) {
      console.error("Error copying results:", err);
      showError("Couldn't copy to the clipboard.");
    }
  };

  const sortedDates = useMemo(
    () => logs.map((row) => row.log_date).sort((a, b) => a.localeCompare(b)),
    [logs],
  );
  const dayNumber = sortedDates.includes(selectedDate) ? sortedDates.indexOf(selectedDate) + 1 : null;
  const isToday = selectedDate === todayISO();
  const logStatus = savedAt ? `Saved ${format(new Date(savedAt), "h:mm a")}` : dirty ? "Unsaved changes" : "Nothing to save yet";
  const reviewStatus = dirtyWeeks.includes(reviewWeek)
    ? "Unsaved changes"
    : savedWeeks.includes(reviewWeek)
      ? "Saved"
      : "Not started";
  const progressPercent = Math.min(100, (logs.length / 21) * 100);
  const currentLog = logs.find((row) => row.log_date === selectedDate) ?? null;
  const activeReportLog =
    logs.find((row) => row.log_date === reportDate) ?? logs[0] ?? null;
  const activeReportDay = activeReportLog
    ? sortedDates.indexOf(activeReportLog.log_date) + 1
    : null;
  const activeReportState = activeReportLog ? states[activeReportLog.log_date] : undefined;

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
        <p className="text-[15px] font-semibold text-foreground">Couldn't open the challenge</p>
        <p className="mt-1 text-[13px] text-muted-foreground">{loadError}</p>
      </div>
    );
  }

  const tabs: { id: TabId; label: string; short?: string; count?: number }[] = [
    { id: "log", label: "Daily log", short: "Log" },
    { id: "history", label: "History", count: logs.length },
    { id: "corrections", label: "Corrections" },
    { id: "review", label: "Weekly review", short: "Review" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 pb-20 md:space-y-5 md:pb-0">
      {/* On phones the tool switcher above already names this page */}
      <PageHeader
        className="hidden md:flex"
        icon={ListChecks}
        title="CN I–III 21-Day Challenge"
        subtitle="Daily self-practice screen for cranial nerves I–III, saved to your account."
        actions={
          <span className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[13px] font-semibold tabular-nums text-foreground shadow-xs">
            {logs.length} / 21 days
          </span>
        }
      />

      <div className="space-y-1.5 md:border-y md:border-border md:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <p className="font-medium tabular-nums text-foreground">
            <span className="md:hidden">{logs.length} of 21 days logged</span>
            <span className="hidden md:inline">21-day progress</span>
          </p>
          <p className="text-muted-foreground">
            {logs.length >= 21 ? "Challenge complete — review your patterns." : `${Math.max(0, 21 - logs.length)} days to go`}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div role="tablist" aria-label="Challenge sections" className="grid grid-cols-4 border-b border-border md:flex md:items-center md:gap-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative h-11 whitespace-nowrap px-1 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:h-auto md:px-3 md:py-2",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.short ? (
                <>
                  <span className="md:hidden">{tab.short}</span>
                  <span className="hidden md:inline">{tab.label}</span>
                </>
              ) : (
                tab.label
              )}
              {tab.count !== undefined && (
                <span className="ml-1 text-[11px] tabular-nums md:ml-1.5 text-muted-foreground">{tab.count}</span>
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
              <div className="w-full space-y-1 md:w-auto">
                <FieldLabel>Log date</FieldLabel>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Previous day"
                    title="Previous day"
                    onClick={() => selectDate(format(addDays(parseISO(selectedDate), -1), "yyyy-MM-dd"))}
                    className="h-11 w-11 shrink-0 md:h-9 md:w-9"
                  >
                    <ChevronLeft />
                  </Button>
                  <Input
                    type="date"
                    aria-label="Log date"
                    value={form.log_date}
                    max={todayISO()}
                    onChange={(event) => selectDate(event.target.value)}
                    className="h-11 min-w-0 flex-1 appearance-none text-[16px] md:h-9 md:w-[170px] md:flex-none md:text-[13px]"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Next day"
                    title="Next day"
                    disabled={selectedDate >= todayISO()}
                    onClick={() => selectDate(format(addDays(parseISO(selectedDate), 1), "yyyy-MM-dd"))}
                    className="h-11 w-11 shrink-0 md:h-9 md:w-9"
                  >
                    <ChevronRight />
                  </Button>
                  <Button
                    variant="outline"
                    disabled={isToday}
                    onClick={() => selectDate(todayISO())}
                    className="h-11 shrink-0 rounded-lg text-[13px] md:h-9"
                  >
                    Today
                  </Button>
                </div>
              </div>
              <div className="md:pb-1.5 text-[11px] text-muted-foreground">
                {dayNumber ? `Day ${dayNumber} of 21` : "New day"}
                {logs.some((row) => row.log_date === form.log_date) ? " · saved entry" : ""}
              </div>
            </div>
            <div className="hidden items-center gap-3 md:flex">
              <span className="text-[11px] text-muted-foreground">
                {logStatus}
              </span>
              <Button onClick={handleSave} disabled={saving || !userId} className="h-9 shrink-0 rounded-lg text-[13px]">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {saving ? "Saving…" : "Save daily log"}
              </Button>
            </div>
          </div>

          <PhoneActionBar status={logStatus}>
            <Button onClick={handleSave} disabled={saving || !userId} className="h-11 shrink-0 rounded-xl px-5 text-[14px]">
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Saving…" : "Save log"}
            </Button>
          </PhoneActionBar>

          <section className="space-y-2 border-b border-border pb-4 md:pb-3">
            <SectionHeader
              title="Baseline IM"
              meta="Test first — before the cranial nerve reflex points."
            />
            <button
              type="button"
              onClick={() => updateForm({ baseline_im: !form.baseline_im })}
              aria-pressed={form.baseline_im}
              className={cn(
                "flex h-12 w-full items-center gap-3 rounded-lg border px-3 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:inline-flex md:h-9 md:w-auto md:gap-2 md:text-[13px]",
                form.baseline_im
                  ? "border-primary/30 bg-primary/10 text-primary-strong"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded border md:h-4 md:w-4",
                  form.baseline_im ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
                )}
              >
                {form.baseline_im && <Check size={11} />}
              </span>
              Baseline IM strong
            </button>
          </section>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground md:text-[11px]">
            <span><b className="text-foreground">C</b> clear</span>
            <span><b className="text-rose-700 dark:text-rose-300">I</b> inhibited</span>
            <span><b>—</b> not tested</span>
            <span>Reflex point first, stimulus second.</span>
            <span>Wait 5–10s after a flag before the next test.</span>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5">
              <div className="flex min-w-0 flex-col md:flex-row md:flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2 className="shrink-0 font-serif text-[18px] font-medium leading-tight tracking-[-0.015em] text-primary-strong">CN I — Olfactory</h2>
                <span className="text-[14px] font-medium leading-snug text-foreground md:text-[13px]">Reflex point — Yintang (midline)</span>
              </div>
              <StatusControl
                label="Reflex point (single, midline) — Yintang"
                value={form.cn1_point}
                onChange={(value) => setStatus("cn1_point", value)}
              />
            </div>
            <p className="text-[12px] text-muted-foreground md:text-[11px]">
              One reflex point. If it flags, use the smell stim one nostril at a time to lateralise left vs right.
            </p>
            {form.cn1_point === "I" && (
              <div className="grid gap-x-8 md:grid-cols-2">
                    <StatusRow
                      label="Smell stim — left nostril"
                      value={form.cn1_smell_l}
                      onChange={(value) => setStatus("cn1_smell_l", value)}
                    />
                    <StatusRow
                      label="Smell stim — right nostril"
                      value={form.cn1_smell_r}
                      onChange={(value) => setStatus("cn1_smell_r", value)}
                    />
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <SectionHeader title="CN II — Optic" />
            <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
              {(["l", "r"] as const).map((side) => (
                <div key={side} className={cn("space-y-1", side === "r" && "md:border-l md:border-border md:pl-6")}>
                  <StatusRow
                    eyebrow={side === "l" ? "Left eye" : "Right eye"}
                    label={`Reflex point — BL2 ${side === "l" ? "left" : "right"} (inner eyebrow)`}
                    value={form[side === "l" ? "cn2_point_l" : "cn2_point_r"]}
                    onChange={(value) => setStatus(side === "l" ? "cn2_point_l" : "cn2_point_r", value)}
                  />
                  {form[side === "l" ? "cn2_point_l" : "cn2_point_r"] === "I" && (
                    <div className="pt-1">
                      <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                        Light stims
                      </p>
                      <div className="space-y-0">
                        {LIGHT_DIRECTIONS.map((direction) => {
                          const field = cn2LightField(side, direction.key);
                          return (
                            <StatusRow
                              key={field}
                              label={`${direction.label} (${direction.short})`}
                              value={form[field]}
                              onChange={(value) => setStatus(field, value)}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <SectionHeader title="CN III — Oculomotor" />
            <div className="border-l-2 border-primary/40 pl-3">
              <button
                type="button"
                onClick={() => setEyeGuideOpen((open) => !open)}
                aria-expanded={eyeGuideOpen}
                className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:min-h-0 md:w-auto md:justify-start md:text-[12px]"
              >
                Eye direction guide
                <ChevronDown size={15} className={cn("shrink-0 text-muted-foreground transition-transform", eyeGuideOpen && "rotate-180")} />
              </button>
              {eyeGuideOpen && (
                <p className="pb-1 pt-1 text-[12px] leading-relaxed text-muted-foreground md:text-[11px]">
                  Test the eye whose eyelid point flagged. CN III = toward bridge of nose (medial/convergence), up, down, open eyelid slowly.
                  CN IV = down toward tip of nose; CN VI = lateral only. Left/right in a movement name is the direction the eye looks, not
                  the eye being tested.
                </p>
              )}
            </div>
            <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
              {(["l", "r"] as const).map((side) => {
                const diagonalFields = cn3DiagonalFields(side);
                return (
                  <div key={side} className={cn("space-y-1", side === "r" && "md:border-l md:border-border md:pl-6")}>
                    <StatusRow
                      eyebrow={side === "l" ? "Left eye" : "Right eye"}
                      label={`Eyelid point — ${side === "l" ? "left" : "right"} (III / IV / VI cluster)`}
                      value={form[side === "l" ? "cn3_lid_l" : "cn3_lid_r"]}
                      onChange={(value) => setStatus(side === "l" ? "cn3_lid_l" : "cn3_lid_r", value)}
                    />
                    {form[side === "l" ? "cn3_lid_l" : "cn3_lid_r"] === "I" && (
                      <div className="pt-1">
                        <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                          Isolate CN III
                        </p>
                        <div className="space-y-0">
                          {CN3_CORE_DIRECTIONS.map((direction) => {
                            const field = cn3CoreField(side, direction.key);
                            return (
                              <StatusRow
                                key={field}
                                label={`${direction.label} (${direction.short})`}
                                value={form[field]}
                                onChange={(value) => setStatus(field, value)}
                              />
                            );
                          })}
                          <StatusRow
                            label={side === "l" ? "Optional diagonal — up-right" : "Optional diagonal — up-left"}
                            value={form[diagonalFields[0]]}
                            onChange={(value) => setStatus(diagonalFields[0], value)}
                          />
                          <StatusRow
                            label={side === "l" ? "Optional diagonal — down-right" : "Optional diagonal — down-left"}
                            value={form[diagonalFields[1]]}
                            onChange={(value) => setStatus(diagonalFields[1], value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <SectionHeader title="Context & notes" meta="Sleep, screen, stress and symptoms." />
            <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:flex md:flex-wrap md:items-end md:gap-4">
              {([
                { field: "sleep_hours", label: "Sleep (hours)", placeholder: "7.5" },
                { field: "screen_hours", label: "Screen (hours)", placeholder: "6" },
              ] as const).map(({ field, label, placeholder }) => (
                <div key={field} className="space-y-1.5">
                  <FieldLabel>{label}</FieldLabel>
                  <Input
                    type="number"
                    inputMode="decimal"
                    aria-label={label}
                    min={0}
                    max={24}
                    step={0.5}
                    value={form[field] ?? ""}
                    onChange={(event) => setNumberField(field, event.target.value)}
                    placeholder={placeholder}
                    className="h-11 w-full text-[16px] md:h-9 md:w-[110px] md:text-[13px]"
                  />
                </div>
              ))}
              <div className="col-span-2 space-y-1.5">
                <FieldLabel>Stress (0 calm – 5 high)</FieldLabel>
                <div role="group" aria-label="Stress, 0 to 5" className="grid grid-cols-6 gap-1.5">
                  {[0, 1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Stress ${value}`}
                      aria-pressed={form.stress === value}
                      onClick={() => updateForm({ stress: form.stress === value ? null : value })}
                      className={cn(
                        "flex h-11 items-center justify-center rounded-lg border text-[15px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:h-9 md:w-9 md:text-[13px]",
                        form.stress === value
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
            <div className="space-y-1.5">
              <FieldLabel>Symptoms</FieldLabel>
              <div className="flex flex-wrap gap-2 md:gap-1.5">
                {SYMPTOMS.map((symptom) => {
                  const active = form.symptoms.includes(symptom.code);
                  return (
                    <button
                      key={symptom.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSymptom(symptom.code)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:px-2.5 md:py-1 md:text-[11px]",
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
                className="min-h-[84px] text-[16px] md:text-[13px]"
              />
            </div>
          </section>
        </div>
      )}

      {activeTab === "history" && (
        <div className="space-y-5">
          {!activeReportLog ? (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              No daily logs yet. Fill in today's screen and press <b className="text-foreground">Save daily log</b>.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary-strong">
                    Saved daily report
                  </p>
                  <h2 className="mt-1 font-serif text-[24px] font-medium leading-tight tracking-[-0.02em] text-foreground">
                    {formatLogDate(activeReportLog.log_date)}
                  </h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    Day {activeReportDay} of 21
                    {activeReportLog.updated_at ? ` · saved ${format(new Date(activeReportLog.updated_at), "h:mm a")}` : ""}
                    {` · ${logs.length} of 21 days logged`}
                  </p>
                </div>
                <div className="grid grid-cols-2 items-center gap-2 md:flex md:flex-wrap">
                  <Button
                    variant="outline"
                    onClick={() =>
                      copyToClipboard(
                        "report",
                        formatDailyLogReport(activeReportLog, {
                          dayNumber: activeReportDay,
                          totalDays: 21,
                          state: activeReportState,
                        }),
                        "Results copied to clipboard.",
                      )
                    }
                    className="h-11 rounded-lg px-3 text-[13px] md:h-9"
                  >
                    {copiedKey === "report" ? <Check size={14} /> : <Clipboard size={14} />}
                    Copy results
                  </Button>
                  {logs.length > 1 && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        copyToClipboard(
                          "all",
                          formatAllLogsReport(logs, states),
                          "All results copied to clipboard.",
                        )
                      }
                      className="h-11 rounded-lg px-3 text-[13px] md:h-9"
                    >
                      {copiedKey === "all" ? <Check size={14} /> : <Clipboard size={14} />}
                      Copy all days
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => selectDate(activeReportLog.log_date, true)} className="h-11 rounded-lg px-3 text-[13px] md:h-9">
                    Edit log
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete log for ${formatLogDate(activeReportLog.log_date)}`}
                    onClick={() => setDeleteTarget(activeReportLog)}
                    className="h-11 w-full gap-2 border border-border text-[13px] text-muted-foreground hover:text-destructive md:h-9 md:w-9 md:border-0"
                  >
                    <Trash2 size={14} />
                    <span className="md:hidden">Delete</span>
                  </Button>
                </div>
              </div>

              {logs.length > 1 && (
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar md:mx-0 md:flex-wrap md:gap-1.5 md:px-0">
                  {logs.map((log) => {
                    const active = log.log_date === activeReportLog.log_date;
                    return (
                      <button
                        key={log.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setReportDate(log.log_date)}
                        className={cn(
                          "h-11 shrink-0 whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 md:h-auto md:px-2.5 md:py-1 md:text-[11px]",
                          active
                            ? "border-primary/30 bg-primary/10 text-primary-strong"
                            : "border-border bg-card text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {formatShortLogDate(log.log_date)}
                      </button>
                    );
                  })}
                </div>
              )}

              {(() => {
                const reportForm = rowToDailyForm(activeReportLog);
                const isCleared = (field: DailyStatusField) =>
                  activeReportState?.cleared_fields?.includes(field) ?? false;
                return (
                  <>
                    <div className="grid grid-cols-2 gap-3 border-b border-border pb-3 sm:grid-cols-4">
                      <div>
                        <FieldLabel>Baseline IM</FieldLabel>
                        <p className="text-[13px] font-medium text-foreground">
                          {reportForm.baseline_im ? "Strong" : "Not recorded"}
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Sleep</FieldLabel>
                        <p className="text-[13px] font-medium text-foreground">
                          {reportForm.sleep_hours ?? "—"} h
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Screen</FieldLabel>
                        <p className="text-[13px] font-medium text-foreground">
                          {reportForm.screen_hours ?? "—"} h
                        </p>
                      </div>
                      <div>
                        <FieldLabel>Stress</FieldLabel>
                        <p className="text-[13px] font-medium text-foreground">
                          {reportForm.stress ?? "—"} / 5
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <StatusChip label="CN I" value={summarizeNerve(reportForm, cn1Fields)} />
                      <StatusChip label="CN II" value={summarizeNerve(reportForm, cn2Fields)} />
                      <StatusChip label="CN III" value={summarizeNerve(reportForm, cn3Fields)} />
                    </div>

                    <section className="space-y-3 border-t border-border pt-4">
                      <SectionHeader title="CN I — Olfactory" />
                      <div className="max-w-md">
                        <ReportRow label="Reflex point (single, midline) — Yintang" status={reportForm.cn1_point} cleared={isCleared("cn1_point")} />
                      </div>
                      <div className="grid gap-x-8 md:grid-cols-2">
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Left</p>
                          <ReportRow label="Smell stim — left nostril" status={reportForm.cn1_smell_l} cleared={isCleared("cn1_smell_l")} />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Right</p>
                          <ReportRow label="Smell stim — right nostril" status={reportForm.cn1_smell_r} cleared={isCleared("cn1_smell_r")} />
                        </div>
                      </div>
                    </section>

                    <section className="space-y-3 border-t border-border pt-4">
                      <SectionHeader title="CN II — Optic" />
                      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                        {(["l", "r"] as const).map((side) => (
                          <div key={side} className={cn("space-y-1", side === "r" && "md:border-l md:border-border md:pl-6")}>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              {side === "l" ? "Left eye" : "Right eye"}
                            </p>
                            <ReportRow
                              label={`Reflex point — BL2 ${side === "l" ? "left" : "right"}`}
                              status={reportForm[side === "l" ? "cn2_point_l" : "cn2_point_r"]}
                              cleared={isCleared(side === "l" ? "cn2_point_l" : "cn2_point_r")}
                            />
                            <div className="pt-1">
                              <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                                Light stims
                              </p>
                              {LIGHT_DIRECTIONS.every((direction) => !reportForm[cn2LightField(side, direction.key)]) ? (
                                <p className="py-1.5 text-[13px] text-muted-foreground">Not tested</p>
                              ) : LIGHT_DIRECTIONS.map((direction) => {
                                const field = cn2LightField(side, direction.key);
                                return (
                                  <ReportRow
                                    key={direction.key}
                                    label={`${direction.label} (${direction.short})`}
                                    status={reportForm[field]}
                                    cleared={isCleared(field)}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-3 border-t border-border pt-4">
                      <SectionHeader title="CN III — Oculomotor" />
                      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                        {(["l", "r"] as const).map((side) => {
                          const diagonalFields = cn3DiagonalFields(side);
                          return (
                            <div key={side} className={cn("space-y-1", side === "r" && "md:border-l md:border-border md:pl-6")}>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                {side === "l" ? "Left eye" : "Right eye"}
                              </p>
                              <ReportRow
                                label={`Eyelid point — ${side === "l" ? "left" : "right"}`}
                                status={reportForm[side === "l" ? "cn3_lid_l" : "cn3_lid_r"]}
                                cleared={isCleared(side === "l" ? "cn3_lid_l" : "cn3_lid_r")}
                              />
                              <div className="pt-1">
                                <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                                  Isolate CN III
                                </p>
                                {[...CN3_CORE_DIRECTIONS.map((direction) => cn3CoreField(side, direction.key)), ...diagonalFields].every((field) => !reportForm[field]) ? (
                                  <p className="py-1.5 text-[13px] text-muted-foreground">Not tested</p>
                                ) : (
                                <>
                                {CN3_CORE_DIRECTIONS.map((direction) => {
                                  const field = cn3CoreField(side, direction.key);
                                  return (
                                    <ReportRow
                                      key={direction.key}
                                      label={`${direction.label} (${direction.short})`}
                                      status={reportForm[field]}
                                      cleared={isCleared(field)}
                                    />
                                  );
                                })}
                                <ReportRow
                                  label={side === "l" ? "Optional diagonal — up-right" : "Optional diagonal — up-left"}
                                  status={reportForm[diagonalFields[0]]}
                                  cleared={isCleared(diagonalFields[0])}
                                />
                                <ReportRow
                                  label={side === "l" ? "Optional diagonal — down-right" : "Optional diagonal — down-left"}
                                  status={reportForm[diagonalFields[1]]}
                                  cleared={isCleared(diagonalFields[1])}
                                />
                                </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    <section className="space-y-2 border-t border-border pt-4">
                      <SectionHeader title="Context & notes" />
                      <div className="flex flex-wrap gap-1.5">
                        {reportForm.symptoms.length > 0 ? (
                          SYMPTOMS.filter((symptom) => reportForm.symptoms.includes(symptom.code)).map((symptom) => (
                            <span
                              key={symptom.code}
                              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                            >
                              <span className="font-semibold text-foreground">{symptom.code}</span>
                              {symptom.label}
                            </span>
                          ))
                        ) : (
                          <span className="text-[13px] text-muted-foreground">No symptoms recorded.</span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">
                        {reportForm.notes?.trim() || "No notes recorded."}
                      </p>
                    </section>

                    {(() => {
                      const reportPriorities = activeReportState?.priorities ?? {};
                      const priorityKeys = (["cn1", "cn2", "cn3"] as const)
                        .filter((key) => reportPriorities[key])
                        .sort((a, b) => (reportPriorities[a] === "primary" ? 0 : 1) - (reportPriorities[b] === "primary" ? 0 : 1));
                      const hasCorrections = (activeReportState?.corrections?.length ?? 0) > 0;
                      if (priorityKeys.length === 0 && !hasCorrections) return null;
                      return (
                        <section className="space-y-2 border-t border-border pt-4">
                          <SectionHeader title="Corrections" />
                          {priorityKeys.length > 0 && (
                            <div className="space-y-1 text-[13px] text-muted-foreground">
                              {priorityKeys.map((key) => (
                                <p key={key}>
                                  {reportPriorities[key] === "primary" ? "Primary priority:" : "Priority:"}{" "}
                                  <span className="font-medium text-foreground">
                                    {CRANIAL_PATHWAY_NAMES[key]}
                                  </span>
                                </p>
                              ))}
                            </div>
                          )}
                          {hasCorrections ? (
                            <div className="divide-y divide-border/60">
                              {activeReportState!.corrections.map((saved) => {
                                const correction = saved.correction;
                                const direction = PATHWAY_DIRECTION[correction.direction];
                                const Icon = direction.Icon;
                                const summary = correctionSummary({
                                  ...correction,
                                  finding: saved.pathway_name,
                                  source: "item",
                                } as any);
                                return (
                                  <div key={saved.id} className="py-2">
                                    <p className={cn("flex flex-wrap items-center gap-1.5 text-[13px] font-medium", direction.strong)}>
                                      <Icon size={12} />
                                      {saved.pathway_name}
                                      <span className="font-normal text-muted-foreground">
                                        · {PATHWAY_SHORT_LABEL[correction.pathway]} · {correction.direction}
                                      </span>
                                    </p>
                                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{summary}</p>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </section>
                      );
                    })()}
                  </>
                );
              })()}
            </>
          )}
        </div>
      )}

      {activeTab === "corrections" && (
        <CranialNerveCorrectionPanel
          userId={userId ?? ""}
          logDate={selectedDate}
          log={currentLog}
          state={states[selectedDate]}
          isToday={selectedDate === todayISO()}
          dirty={dirty}
          onStateChange={handleCorrectionStateChange}
          onOpenDailyLog={() => setActiveTab("log")}
        />
      )}

      {activeTab === "review" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-3 gap-1.5 md:flex md:flex-none">
              {[1, 2, 3].map((week) => {
                const active = reviewWeek === week;
                return (
                  <Button
                    key={week}
                    type="button"
                    variant="outline"
                    aria-pressed={active}
                    onClick={() => setReviewWeek(week)}
                    className={cn(
                      "h-11 rounded-lg text-[13px] md:h-9",
                      active && "border-primary/30 bg-primary/10 text-primary-strong",
                    )}
                  >
                    Week {week}
                  </Button>
                );
              })}
            </div>
            <span className="hidden text-[11px] text-muted-foreground md:inline">
              {reviewStatus}
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <FieldLabel>Most frequent flag (nerve + side)</FieldLabel>
              <Input
                value={review.most_frequent_flag}
                onChange={(event) => updateReview({ most_frequent_flag: event.target.value })}
                placeholder="e.g. CN II left — light above"
                className="h-11 text-[16px] md:h-9 md:text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>CN III direction pattern (M / U / D / Lid)</FieldLabel>
              <Input
                value={review.cn3_direction_pattern}
                onChange={(event) => updateReview({ cn3_direction_pattern: event.target.value })}
                placeholder="e.g. Right eye medial"
                className="h-11 text-[16px] md:h-9 md:text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>Context link (sleep · screen · stress)</FieldLabel>
              <Input
                value={review.context_link}
                onChange={(event) => updateReview({ context_link: event.target.value })}
                placeholder="What tracked with the flags?"
                className="h-11 text-[16px] md:h-9 md:text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>Confidence 1–5</FieldLabel>
              <div role="group" aria-label="Confidence, 1 to 5" className="grid grid-cols-5 gap-1.5 md:flex">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Confidence ${value}`}
                    aria-pressed={review.confidence === value}
                    onClick={() => updateReview({ confidence: review.confidence === value ? null : value })}
                    className={cn(
                      "flex h-11 items-center justify-center rounded-lg border text-[15px] md:h-9 md:w-9 md:text-[13px] font-semibold transition-colors",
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
                className="text-[16px] md:text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel>If a correction was indicated: what / retest result / next step</FieldLabel>
              <Textarea
                value={review.correction_notes}
                onChange={(event) => updateReview({ correction_notes: event.target.value })}
                rows={3}
                placeholder="Correction, retest result and next step…"
                className="text-[16px] md:text-[13px]"
              />
            </div>
          </div>
          <PhoneActionBar status={`Week ${reviewWeek} · ${reviewStatus}`}>
            <Button onClick={handleSaveReview} disabled={savingReview || !userId} className="h-11 shrink-0 rounded-xl px-5 text-[14px]">
              {savingReview ? <Loader2 className="animate-spin" /> : <Save />}
              {savingReview ? "Saving…" : "Save review"}
            </Button>
          </PhoneActionBar>
          <div className="hidden items-center justify-end gap-2 md:flex">
            <Button onClick={handleSaveReview} disabled={savingReview || !userId} className="h-9 rounded-lg text-[13px]">
              {savingReview ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {savingReview ? "Saving…" : `Save week ${reviewWeek} review`}
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDate)}
        onOpenChange={(open) => { if (!open) setPendingDate(null); }}
        title="Discard unsaved changes?"
        description={`Your changes to ${formatLogDate(selectedDate)} haven't been saved. Opening another day will lose them.`}
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        onConfirm={() => {
          if (pendingDate) openDate(pendingDate.date, pendingDate.openLog);
          setPendingDate(null);
        }}
      />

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

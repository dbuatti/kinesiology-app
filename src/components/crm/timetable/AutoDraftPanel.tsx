import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Loader2, Wand2, CalendarClock, AlertTriangle, Check, X, Plane, Search, Clock, Mail, BookmarkPlus, Copy, PenLine, SlidersHorizontal, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { format } from "date-fns";
import {
  practiceFormat,
  practiceDatetimeLocal,
  parsePracticeDatetimeLocal,
  practiceDateKey,
  practiceWeekKey,
  practiceWallToUtc,
} from "@/utils/practice-time";
import { showSuccess, showError } from "@/utils/toast";
import { cn } from "@/lib/utils";
import {
  autoDraftScheduleAnchored,
  computePreferredTime,
  computeCapacityInsights,
  parseAvailabilityText,
  type SchedulerClient,
  type OpenSlot,
  type BusyBlock,
  type Assignment,
  type Unplaced,
  type AvailabilityWindow,
} from "@/utils/timetable-scheduler";
import { Lightbulb } from "lucide-react";
import { DRAFT_SERVICES, defaultServiceId, serviceFor } from "@/config/integrations";
import { clickableProps } from "@/lib/a11y";

// ── Inputs from the parent page (already-loaded data) ────────────────────────
export interface AutoDraftClient {
  key: string; // "fnh:<id>" or "voice:<email>"
  kind: "fnh" | "voice";
  id: string; // client_id (fnh) or email (voice)
  name: string;
  email: string | null;
  pastSessions: Date[];
  /** Real bookings already in the future — don't re-draft these weeks. */
  upcomingSessions?: Date[];
  /** Practice week keys (Mon-based) that are already occupied by this same
   *  person's sessions in the OTHER kind (FNH vs voice) — never draft here. */
  blockedWeeks?: string[];
  lastSessionAt: Date | null;
  timeKnown: boolean;
  /** Their usual session length in minutes (30/45/60), inferred from history. */
  typicalDurationMin?: number | null;
}

interface AutoDraftPanelProps {
  clients: AutoDraftClient[];
  openSlots: OpenSlot[];
  busyBlocks: BusyBlock[];
  takenSlotStarts: string[];
  fnhDurationMin: number;
  voiceDurationMin: number;
  onAccept: (input: {
    kind: "fnh" | "voice";
    clientId?: string | null;
    studentName?: string | null;
    studentEmail?: string | null;
    slotStart: string;
    slotEnd: string;
    eventTypeId?: string | null;
  }) => Promise<unknown>;
  /** Emits the current draft so the parent can preview it on the fortnight calendar. */
  onDraftChange?: (assignments: Assignment[]) => void;
  /** Clients currently away, keyed by client key → until date + reason. */
  awayByKey?: Record<string, { until: string; reason: string | null }>;
  /** Set/clear a client's away status (untilISO null clears it). */
  onSetAway?: (key: string, untilISO: string | null, reason?: string) => void;
  /** The fortnight calendar, rendered between the controls and the review list. */
  calendarPreview?: ReactNode;
  /** Recorded scheduling prefs per client key: availability windows, note, cadence. */
  availabilityByKey?: Record<string, { windows: AvailabilityWindow[]; note: string | null; cadenceDays: number | null; bufferBeforeMin: number | null; sessionLengthMin: number | null; eventTypeId: string | null }>;
  /** Merge-save a client's scheduling prefs (only passed fields change). */
  onSavePrefs?: (
    key: string,
    patch: { windows?: AvailabilityWindow[]; note?: string | null; cadenceDays?: number | null; bufferBeforeMin?: number | null; sessionLengthMin?: number | null; eventTypeId?: string | null },
  ) => void;
  /** Email a client the time they've been penciled in for. Resolves on success. */
  onEmailTimes?: (assignment: Assignment, message?: string) => Promise<unknown>;
  /** Already-booked sessions per client key: pencilled (proposed) + confirmed,
   *  so the timeline visualiser can show them alongside fresh drafts. */
  existingByKey?: Record<string, { start: string; status: "pencilled" | "confirmed" }[]>;
}

// Median gap (days) between consecutive sessions — a simple cadence estimate.
function medianGapDays(dates: Date[]): number | null {
  if (dates.length < 2) return null;
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    gaps.push((sorted[i].getTime() - sorted[i - 1].getTime()) / 86_400_000);
  }
  gaps.sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const val = gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
  const rounded = Math.round(val);
  if (rounded >= 3 && rounded <= 180) return rounded;

  // Fallback: if the median is out of range, try the most common gap (mode).
  // Helps irregular histories where the median lands on an unusable value but
  // a clear modal cadence exists (e.g. a mix of 7- and 14-day gaps).
  const counts = new Map<number, number>();
  for (const g of gaps) {
    const r = Math.round(g);
    if (r < 3 || r > 180) continue;
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  let bestGap = 0;
  let bestCount = 0;
  counts.forEach((c, g) => {
    if (c > bestCount) {
      bestCount = c;
      bestGap = g;
    }
  });
  return bestCount > 0 ? bestGap : null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// Weekdays on primary tint, weekends muted — scannable by day without
// borrowing clinical status hues (warning/rose) for decoration.
const WEEKDAY_CHIP = [
  "bg-muted text-muted-foreground",
  "bg-primary/10 text-primary-strong",
  "bg-primary/10 text-primary-strong",
  "bg-primary/10 text-primary-strong",
  "bg-primary/10 text-primary-strong",
  "bg-primary/10 text-primary-strong",
  "bg-muted text-muted-foreground",
];

function defaultProposalMessage(a: Assignment): string {
  const first = (a.name || "there").split(" ")[0];
  const when = practiceFormat(a.slotStart, "EEEE d MMMM 'at' h:mm a");
  return `Hi ${first},\n\nI've pencilled you in for ${when}. Does that work for you? Just reply and let me know — if it's not quite right, tell me what suits and I'll move it.\n\nAll the best,\nDaniele`;
}

function cadenceLabel(days: number): string {
  if (days === 7) return "Weekly";
  if (days === 14) return "Fortnightly";
  if (days === 21) return "3-weekly";
  if (days === 28) return "Monthly";
  return `Every ${days}d`;
}

function fmtHHMM(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return format(new Date(2000, 0, 1, h, m), "h:mma").toLowerCase();
}

function windowLabel(w: AvailabilityWindow): string {
  const dayPart = w.days.length === 0 ? "Any day" : w.days.map((d) => WEEKDAYS[d]).join("/");
  let timePart = "";
  if (w.from && w.to) timePart = `${fmtHHMM(w.from)}–${fmtHHMM(w.to)}`;
  else if (w.from) timePart = `from ${fmtHHMM(w.from)}`;
  else if (w.to) timePart = `until ${fmtHHMM(w.to)}`;
  return timePart ? `${dayPart} ${timePart}` : dayPart;
}

const DAY_TOGGLES = [
  { d: 1, l: "Mon" },
  { d: 2, l: "Tue" },
  { d: 3, l: "Wed" },
  { d: 4, l: "Thu" },
  { d: 5, l: "Fri" },
  { d: 6, l: "Sat" },
  { d: 0, l: "Sun" },
];

const CADENCE_OPTIONS: { label: string; days: number | null }[] = [
  { label: "Auto", days: null },
  { label: "Weekly", days: 7 },
  { label: "Fortnightly", days: 14 },
  { label: "3-weekly", days: 21 },
  { label: "Monthly", days: 28 },
];

function AvailabilityEditor({
  windows,
  note,
  cadenceDays,
  bufferBeforeMin,
  sessionLengthMin,
  eventTypeId,
  kind,
  onSave,
}: {
  windows: AvailabilityWindow[];
  note: string | null;
  cadenceDays: number | null;
  bufferBeforeMin: number | null;
  sessionLengthMin: number | null;
  eventTypeId: string | null;
  kind: "fnh" | "voice";
  onSave: (patch: { windows?: AvailabilityWindow[]; note?: string | null; cadenceDays?: number | null; bufferBeforeMin?: number | null; sessionLengthMin?: number | null; eventTypeId?: string | null }) => void;
}) {
  const [days, setDays] = useState<number[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [text, setText] = useState(note ?? "");

  const toggleDay = (d: number) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));

  const add = () => {
    onSave({ windows: [...windows, { days: [...days].sort(), from: from || null, to: to || null }] });
    setDays([]);
    setFrom("");
    setTo("");
  };

  const parseText = () => {
    const parsed = parseAvailabilityText(text);
    if (parsed.length === 0) return;
    onSave({ windows: parsed, note: text }); // replace windows with the parsed set + keep the raw note
  };

  return (
    <div className="mt-2 rounded-xl border border-border/60 bg-muted/20 p-2.5 space-y-2.5" onClick={(e) => e.stopPropagation()}>
      {/* Cadence */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium text-muted-foreground/70 mr-0.5">Sees me</span>
        {CADENCE_OPTIONS.map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => onSave({ cadenceDays: opt.days })}
            aria-pressed={(cadenceDays ?? null) === opt.days}
            className={cn(
              "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
              (cadenceDays ?? null) === opt.days
                ? "bg-primary/10 text-primary-strong border-primary/30"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Session length */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium text-muted-foreground/70 mr-0.5">Length</span>
        {[{ l: "Auto", v: null }, { l: "30m", v: 30 }, { l: "45m", v: 45 }, { l: "60m", v: 60 }].map((o) => (
          <button
            key={o.l}
            type="button"
            onClick={() => onSave({ sessionLengthMin: o.v })}
            aria-pressed={(sessionLengthMin ?? null) === o.v}
            className={cn(
              "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
              (sessionLengthMin ?? null) === o.v
                ? "bg-primary/10 text-primary-strong border-primary/30"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {o.l}
          </button>
        ))}
      </div>

      {/* Service / rate — the Cal.com event type booked at confirm time */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium text-muted-foreground/70 mr-0.5">Books as</span>
        <button
          type="button"
          onClick={() => onSave({ eventTypeId: null })}
          aria-pressed={!eventTypeId}
          className={cn(
            "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
            !eventTypeId ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          Auto
        </button>
        {DRAFT_SERVICES.filter((s) => s.kind === kind).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSave({ eventTypeId: s.id })}
            aria-pressed={eventTypeId === s.id}
            className={cn(
              "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
              eventTypeId === s.id ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label.replace(/^(FNH|Voice) · /, "")}
          </button>
        ))}
      </div>

      {/* Buffer before (online prep etc.) */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium text-muted-foreground/70 mr-0.5">Gap before</span>
        {[0, 15, 30].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onSave({ bufferBeforeMin: m === 0 ? null : m })}
            aria-pressed={(bufferBeforeMin ?? 0) === m}
            className={cn(
              "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
              (bufferBeforeMin ?? 0) === m
                ? "bg-primary/10 text-primary-strong border-primary/30"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {m === 0 ? "None" : `${m}m`}
          </button>
        ))}
      </div>

      {windows.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {windows.map((w, i) => (
            <span key={i} className="flex items-center gap-1 rounded-lg bg-primary/10 text-primary-strong text-[11px] font-semibold pl-2 pr-1 py-0.5">
              {windowLabel(w)}
              <button
                type="button"
                onClick={() => onSave({ windows: windows.filter((_, j) => j !== i) })}
                aria-label={`Remove window ${windowLabel(w)}`}
                title="Remove window"
                className="rounded-md p-0.5 hover:bg-destructive/10 hover:text-destructive-strong focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Paste-a-note shortcut */}
      <div className="space-y-1.5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder={'Type it: "Wed anytime, Tue until 2pm, Fri anytime" or "any day from 5:30pm"'}
          className="w-full text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-2 py-1.5 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="button"
          onClick={parseText}
          disabled={!text.trim()}
          className="text-[11px] font-medium text-primary-strong rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 transition-colors hover:bg-primary/15 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
        >
          Read from text
        </button>
      </div>

      <div className="text-[11px] font-medium text-muted-foreground/70">Or set manually</div>
      <div className="flex flex-wrap gap-1">
        {DAY_TOGGLES.map(({ d, l }) => (
          <button
            key={d}
            type="button"
            onClick={() => toggleDay(d)}
            aria-pressed={days.includes(d)}
            aria-label={`Available ${l}`}
            className={cn(
              "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
              days.includes(d) ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {l}
          </button>
        ))}
        <span className="text-[11px] text-muted-foreground self-center ml-0.5">{days.length === 0 ? "= any day" : ""}</span>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] text-muted-foreground">from</span>
        <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className="text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-1.5 py-0.5" />
        <span className="text-[11px] text-muted-foreground">to</span>
        <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className="text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-1.5 py-0.5" />
        <button
          type="button"
          onClick={add}
          disabled={!from && !to && days.length === 0}
          className="text-[11px] font-medium text-primary-strong rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-0.5 transition-colors hover:bg-primary/15 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
        >
          Add window
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground leading-snug">
        e.g. Nikki → any day, from 5:30pm. Maria → add "Wed" (any time), "Tue until 2:00pm", "Fri" (any time).
      </p>
    </div>
  );
}

function prefTimeText(pastSessions: Date[], timeKnown: boolean): string {
  const p = computePreferredTime(pastSessions);
  if (!p) return "";
  if (!timeKnown) return "time flexible";
  const h = Math.floor(p.minutesOfDay / 60);
  const m = p.minutesOfDay % 60;
  return format(new Date(2000, 0, 1, h, m), "h:mm a");
}

export default function AutoDraftPanel({
  clients,
  openSlots,
  busyBlocks,
  takenSlotStarts,
  fnhDurationMin,
  voiceDurationMin,
  onAccept,
  onDraftChange,
  awayByKey = {},
  onSetAway,
  calendarPreview,
  availabilityByKey = {},
  onSavePrefs,
  onEmailTimes,
  existingByKey = {},
}: AutoDraftPanelProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [awayEditKey, setAwayEditKey] = useState<string | null>(null);
  const [awayDraft, setAwayDraft] = useState<string>("");
  const [availEditKey, setAvailEditKey] = useState<string | null>(null);
  const [emailedKeys, setEmailedKeys] = useState<Set<string>>(new Set());
  const [emailingKey, setEmailingKey] = useState<string | null>(null);

  // Saved sets — named groups of clients, kept locally on this device.
  const [savedSets, setSavedSets] = useState<{ name: string; keys: string[] }[]>(() => {
    try {
      const raw = localStorage.getItem("timetable_autodraft_sets");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const persistSets = (sets: { name: string; keys: string[] }[]) => {
    setSavedSets(sets);
    try {
      localStorage.setItem("timetable_autodraft_sets", JSON.stringify(sets));
    } catch {
      /* ignore */
    }
  };
  // null = the "Save this set" dialog is closed.
  const [setName, setSetName] = useState<string | null>(null);
  const saveCurrentSet = () => {
    const name = setName?.trim();
    if (selected.size === 0 || !name) return;
    const keys = [...selected];
    persistSets([...savedSets.filter((s) => s.name !== name), { name, keys }]);
    setSetName(null);
  };

  const copyDraft = async () => {
    if (!result) return;
    const byDay = new Map<string, Assignment[]>();
    for (const a of result.assignments) {
      const key = practiceFormat(a.slotStart, "EEE d MMM");
      (byDay.get(key) ?? byDay.set(key, []).get(key)!).push(a);
    }
    const lines: string[] = [`Draft timetable — ${result.assignments.length} placed`, ""];
    for (const [day, items] of [...byDay.entries()].sort(
      (x, y) => x[1][0].slotStart.getTime() - y[1][0].slotStart.getTime(),
    )) {
      lines.push(day);
      for (const a of items.sort((p, q) => p.slotStart.getTime() - q.slotStart.getTime())) {
        lines.push(`  ${practiceFormat(a.slotStart, "h:mm a")} · ${a.name} (${a.kind === "voice" ? "Voice" : "FNH"}) — ${a.reason}`);
      }
      lines.push("");
    }
    if (result.unplaced.length) {
      lines.push("Couldn't place:");
      const grouped = result.unplaced.reduce<Record<string, { name: string; count: number; reason: string }>>((acc, u) => {
        const k = u.clientId.split("#")[0];
        if (!acc[k]) acc[k] = { name: u.name, count: 0, reason: u.reason };
        acc[k].count += 1;
        return acc;
      }, {});
      for (const g of Object.values(grouped)) {
        lines.push(`  - ${g.name}${g.count > 1 ? ` (${g.count} sessions)` : ""}: ${g.reason}`);
      }
    }
    // Also list already pencilled-in and confirmed sessions (across selected
    // clients) so the copied summary is the full picture, not just fresh drafts.
    const nameByKey = new Map(clients.map((c) => [c.key, { name: c.name, kind: c.kind }]));
    const collect = (status: "pencilled" | "confirmed") => {
      const rows: { t: number; label: string }[] = [];
      for (const [key, list] of Object.entries(existingByKey)) {
        const meta = nameByKey.get(key);
        for (const e of list) {
          if (e.status !== status) continue;
          const t = new Date(e.start).getTime();
          if (isNaN(t)) continue;
          rows.push({ t, label: `  ${practiceFormat(new Date(t), "EEE d MMM · h:mm a")} · ${meta?.name ?? key} (${meta?.kind === "voice" ? "Voice" : "FNH"})` });
        }
      }
      return rows.sort((a, b) => a.t - b.t).map((r) => r.label);
    };
    const pencilled = collect("pencilled");
    const confirmed = collect("confirmed");
    // Already-booked (real Cal.com) sessions from each selected client's upcoming
    // list, minus any that are actually proposals (deduped by time).
    const bookedRows: { t: number; label: string }[] = [];
    for (const c of clients) {
      const propTimes = new Set((existingByKey[c.key] ?? []).map((e) => new Date(e.start).getTime()));
      for (const d of c.upcomingSessions ?? []) {
        const t = d.getTime();
        if (isNaN(t) || propTimes.has(t)) continue;
        bookedRows.push({ t, label: `  ${practiceFormat(new Date(t), "EEE d MMM · h:mm a")} · ${c.name} (${c.kind === "voice" ? "Voice" : "FNH"})` });
      }
    }
    const booked = bookedRows.sort((a, b) => a.t - b.t).map((r) => r.label);
    if (booked.length) { lines.push("", "Already booked:", ...booked); }
    if (confirmed.length) { lines.push("", "Confirmed:", ...confirmed); }
    if (pencilled.length) { lines.push("", "Pencilled in:", ...pencilled); }
    const text = lines.join("\n").trim();
    try {
      await navigator.clipboard.writeText(text);
      showSuccess("Copied — draft, pencilled & confirmed. Paste anywhere.");
    } catch {
      showError("Couldn't copy. Your browser may block clipboard access.");
    }
  };

  const [emailModal, setEmailModal] = useState<{ a: Assignment; message: string } | null>(null);

  const emailOne = async (a: Assignment, message?: string) => {
    if (!onEmailTimes || !a.email) return;
    setEmailingKey(a.clientId);
    try {
      await onEmailTimes(a, message);
      setEmailedKeys((prev) => new Set(prev).add(a.clientId));
      setEmailModal(null);
    } finally {
      setEmailingKey(null);
    }
  };

  // Which Cal.com event type (service/rate) to book for a client: their explicit
  // choice, else the service that matches the ACTUAL length of the drafted slot
  // (scheduler-set or manually overridden time), else the per-kind default. This
  // keeps a 45-min voice draft bookable as a 45-min voice lesson rather than a
  // 60-min one when the client only has a typical-duration hint, not a stored length.
  const resolveEventTypeId = (a: Assignment) => {
    const baseKey = a.clientId.split("#")[0];
    const explicit = availabilityByKey[baseKey]?.eventTypeId;
    if (explicit) return explicit;
    const slotDur = Math.round((a.slotEnd.getTime() - a.slotStart.getTime()) / 60_000);
    return defaultServiceId(a.kind, slotDur);
  };

  // Pencil in a single drafted session.
  const [pencilingKey, setPencilingKey] = useState<string | null>(null);
  const pencilOne = async (a: Assignment) => {
    if (acceptedKeys.has(a.clientId)) return;
    const original = clients.find((c) => c.key === a.clientId.split("#")[0]);
    setPencilingKey(a.clientId);
    try {
      await onAccept({
        kind: a.kind,
        clientId: a.kind === "fnh" ? original?.id ?? null : null,
        studentName: a.name,
        studentEmail: a.kind === "voice" ? a.email ?? original?.id ?? null : null,
        slotStart: a.slotStart.toISOString(),
        slotEnd: a.slotEnd.toISOString(),
        eventTypeId: resolveEventTypeId(a),
      });
      const next = new Set(acceptedKeys);
      next.add(a.clientId);
      setAcceptedKeys(next);
      // Drop the penciled-in item from the fortnight preview — it now exists as
      // a real proposal, so the sky draft chip would otherwise keep showing.
      if (result) onDraftChange?.(result.assignments.filter((x) => !next.has(x.clientId)));
    } catch {
      /* toast handled upstream */
    } finally {
      setPencilingKey(null);
    }
  };
  // Manually override a drafted session's date/time before pencilling it in.
  const [editTimeKey, setEditTimeKey] = useState<string | null>(null);
  const [timeDraft, setTimeDraft] = useState<string>("");
  const applyTimeOverride = (a: Assignment) => {
    if (!timeDraft) return;
    const newStart = parsePracticeDatetimeLocal(timeDraft);
    if (!newStart) return;
    const durMs = a.slotEnd.getTime() - a.slotStart.getTime();
    const newEnd = new Date(newStart.getTime() + durMs);
    setResult((prev) => {
      if (!prev) return prev;
      const assignments = prev.assignments.map((x) =>
        x.clientId === a.clientId
          ? { ...x, slotStart: newStart, slotEnd: newEnd, reason: `set by you — ${practiceFormat(newStart, "EEE h:mm a")}`, lowConfidence: false }
          : x,
      );
      onDraftChange?.(assignments.filter((x) => !acceptedKeys.has(x.clientId)));
      return { ...prev, assignments };
    });
    setEditTimeKey(null);
    setTimeDraft("");
  };
  const [search, setSearch] = useState("");
  const [showNoHistory, setShowNoHistory] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [groupByKind, setGroupByKind] = useState(true);
  const [preferFortnightly, setPreferFortnightly] = useState(true);
  const [horizonWeeks, setHorizonWeeks] = useState(12);
  const [preferDays, setPreferDays] = useState<number[]>([1, 2, 3]);
  const togglePreferDay = (d: number) =>
    setPreferDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  const [result, setResult] = useState<{ assignments: Assignment[]; unplaced: Unplaced[] } | null>(null);
  const [visualKey, setVisualKey] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [acceptedKeys, setAcceptedKeys] = useState<Set<string>>(new Set());

  // Order by MOST-RECENT first (clients you've seen/scheduled lately float up),
  // then by how often you see them, then name. Away clients sink to the bottom.
  const sortedClients = useMemo(
    () =>
      [...clients].sort((a, b) => {
        const aAway = !!awayByKey[a.key];
        const bAway = !!awayByKey[b.key];
        if (aAway !== bAway) return aAway ? 1 : -1;
        const at = a.lastSessionAt?.getTime() ?? 0;
        const bt = b.lastSessionAt?.getTime() ?? 0;
        if (bt !== at) return bt - at;
        if (b.pastSessions.length !== a.pastSessions.length) {
          return b.pastSessions.length - a.pastSessions.length;
        }
        return a.name.localeCompare(b.name);
      }),
    [clients, awayByKey],
  );

  // Capacity insights — "open up more Thursdays" style nudges. Computed across
  // ALL clients (not just selected) so it reflects your whole overdue picture.
  const insights = useMemo(() => {
    const asScheduler: SchedulerClient[] = clients
      .filter((c) => !awayByKey[c.key]) // don't nag about clients who are away
      .map((c) => ({
      id: c.key,
      kind: c.kind,
      name: c.name,
      pastSessions: c.pastSessions,
      intervalDays: medianGapDays(c.pastSessions),
      lastSessionAt: c.lastSessionAt,
      timeKnown: c.timeKnown,
    }));
    return computeCapacityInsights(asScheduler, openSlots).slice(0, 3);
  }, [clients, openSlots, awayByKey]);

  // How many open slots Cal.com actually returned, bucketed by week from today.
  // Makes it obvious whether an empty later week is a supply problem (0 slots
  // came back) vs. the scheduler dropping a session it could have placed.
  const supplyByWeek = useMemo(() => {
    const DAY = 86_400_000;
    const now = Date.now();
    const buckets: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const s of openSlots) {
      const wk = Math.floor((s.start.getTime() - now) / (7 * DAY));
      if (wk >= 0 && wk < buckets.length) buckets[wk] += 1;
    }
    return buckets;
  }, [openSlots]);

  const noHistoryCount = useMemo(
    () => sortedClients.filter((c) => c.pastSessions.length === 0).length,
    [sortedClients],
  );

  const visibleClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) return sortedClients.filter((c) => c.name.toLowerCase().includes(q));
    // Default: only clients with history (the actionable ones); toggle to reveal the rest.
    return showNoHistory ? sortedClients : sortedClients.filter((c) => c.pastSessions.length > 0);
  }, [sortedClients, search, showNoHistory]);

  const awayCount = useMemo(
    () => sortedClients.filter((c) => awayByKey[c.key]).length,
    [sortedClients, awayByKey],
  );

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const selectAllShown = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const c of visibleClients) if (!awayByKey[c.key]) next.add(c.key);
      return next;
    });

  const generate = () => {
    const rawChosen = clients.filter((c) => selected.has(c.key) && !awayByKey[c.key]);
    // Drop duplicate records for the same person + kind (e.g. two client rows
    // with the same email), keeping the first, so they aren't scheduled twice.
    const seenPersonKind = new Set<string>();
    const chosen = rawChosen.filter((c) => {
      const pk = c.email ? `e:${c.email.trim().toLowerCase()}` : `n:${c.name.trim().toLowerCase()}`;
      const key = `${pk}:${c.kind}`;
      if (seenPersonKind.has(key)) return false;
      seenPersonKind.add(key);
      return true;
    });
    if (chosen.length === 0) {
      showError("Select at least one available client to draft.");
      return;
    }
    if (openSlots.length === 0) {
      showError("No open Cal.com slots loaded — refresh the timetable first.");
      return;
    }
    // Expand each client into a RECURRING series across the planning window:
    // a weekly client gets a session ~every 7 days, fortnightly ~every 14, etc.
    // Each instance carries the date it should land near.
    const DAY = 86_400_000;
    const nowMs = Date.now();
    // Weeks (from today) that actually have open Cal.com slots. Instances that
    // would land in a zero-supply week aren't drafted at all — they'd only pad
    // the "couldn't place" list with weeks that have no availability, which reads
    // as a failure when it's just an empty calendar.
    const weeksWithSupply = new Set<number>();
    for (const s of openSlots) weeksWithSupply.add(Math.floor((s.start.getTime() - nowMs) / (7 * DAY)));
    const slotsEnd = openSlots.reduce((m, s) => Math.max(m, s.start.getTime()), nowMs + 84 * DAY);
    // Only draft as far ahead as the chosen horizon.
    const windowEndMs = Math.min(slotsEnd, nowMs + horizonWeeks * 7 * DAY);
    const MAX_INSTANCES = 14;

    // Build the recurring instances for everyone. `stretch` = push inferred-weekly
    // clients to a fortnight (only ever inferred cadence — an explicit Weekly is
    // never stretched).
    const personKey = (c: AutoDraftClient) =>
      c.email ? `e:${c.email.trim().toLowerCase()}` : `n:${c.name.trim().toLowerCase()}`;

    // For each person, collect the weeks they're already booked in the OTHER
    // kind, so a draft never lands in a week where they already have a session
    // of the other service (e.g. an FNH draft in a week they already have a
    // voice lesson).
    const blockedByPerson = new Map<string, Set<string>>();
    for (const c of chosen) {
      const pk = personKey(c);
      if (!blockedByPerson.has(pk)) blockedByPerson.set(pk, new Set());
    }
    for (const c of chosen) {
      const pk = personKey(c);
      const otherWeeks = new Set<string>();
      for (const o of chosen) {
        if (o === c || personKey(o) !== pk || o.kind === c.kind) continue;
        for (const d of o.upcomingSessions ?? []) otherWeeks.add(practiceWeekKey(d));
      }
      // also account for all clients (not just chosen) of the other kind
      for (const o of clients) {
        if (o === c || personKey(o) !== pk || o.kind === c.kind) continue;
        for (const d of o.upcomingSessions ?? []) otherWeeks.add(practiceWeekKey(d));
      }
      for (const w of otherWeeks) blockedByPerson.get(pk)!.add(w);
    }

    const buildClients = (stretch: boolean): SchedulerClient[] => {
    const schedulerClients: SchedulerClient[] = [];
    for (const c of chosen) {
      const pk = personKey(c);
      const blockedWeeks = [...(blockedByPerson.get(pk) ?? new Set())];
      let interval = availabilityByKey[c.key]?.cadenceDays ?? medianGapDays(c.pastSessions);
      if (stretch && interval && interval < 14 && availabilityByKey[c.key]?.cadenceDays == null) {
        interval = 14;
      }
      const base = {
        kind: c.kind,
        name: c.name,
        email: c.email,
        pastSessions: c.pastSessions,
        intervalDays: interval,
        lastSessionAt: c.lastSessionAt,
        // Explicit per-client length wins, else inferred, else per-kind default.
        durationMin:
          availabilityByKey[c.key]?.sessionLengthMin ??
          c.typicalDurationMin ??
          (c.kind === "fnh" ? fnhDurationMin : voiceDurationMin),
        timeKnown: c.timeKnown,
        availability: availabilityByKey[c.key]?.windows,
        preBufferMin: availabilityByKey[c.key]?.bufferBeforeMin ?? undefined,
        upcomingSessions: c.upcomingSessions,
        blockedWeeks: blockedWeeks,
      };

      if (!interval) {
        // No cadence → a single next session.
        schedulerClients.push({ ...base, id: c.key });
        continue;
      }

      // Anchor the series to their NEXT booked session (else their most recent
      // past one) and count forward by the cadence, so drafts fill the gaps
      // between existing bookings on the same rhythm (booked 27 Oct fortnightly
      // → 10 Nov, 24 Nov…). Anchoring on the LATEST booking instead jumped past
      // every gap and, once that pushed the series beyond the horizon, dropped
      // to an untargeted draft that ignored the cadence entirely.
      // The PLACEMENT band is kept tight so a session can shuffle to its home
      // weekday within the same week without slipping into the next/prev week.
      const placeBand = 3;
      const upcoming = (c.upcomingSessions ?? []).map((d) => d.getTime()).filter((u) => !isNaN(u));
      const bookedWeeks = new Set(upcoming.map((u) => practiceWeekKey(new Date(u))));
      for (const w of blockedWeeks ?? []) bookedWeeks.add(w);
      const anchor = upcoming.length ? Math.min(...upcoming) : c.lastSessionAt?.getTime() ?? 0;
      let t = anchor ? anchor + interval * DAY : nowMs;
      if (t < nowMs) t = nowMs;
      let i = 0;
      while (t <= windowEndMs && i < MAX_INSTANCES) {
        // Skip a cadence date whose week they're already booked in.
        const covered = bookedWeeks.has(practiceWeekKey(new Date(t)));
        // Skip weeks with no Cal.com availability at all (don't manufacture an
        // "unplaceable" instance for an empty week).
        const hasSupply = weeksWithSupply.has(Math.floor((t - nowMs) / (7 * DAY)));
        if (!covered && hasSupply) {
          schedulerClients.push({ ...base, id: `${c.key}#${i}`, targetDate: new Date(t), targetWindowDays: placeBand });
        }
        t += interval * DAY;
        i++;
      }
      // Nothing in range: a single next session — but only for someone with no
      // bookings. A client booked through the horizon needs no draft at all.
      if (i === 0 && upcoming.length === 0) schedulerClients.push({ ...base, id: c.key });
    }
    return schedulerClients;
    };

    const runDraft = (stretch: boolean) =>
      autoDraftScheduleAnchored({
        clients: buildClients(stretch),
        openSlots,
        busyBlocks,
        takenSlotStarts,
        groupByKind,
        preferredWeekdays: preferDays,
      });

    // Draft at natural cadence first (weekly stays weekly). Only when that leaves
    // clients unplaced — i.e. a week was genuinely over-full — do we retry with
    // inferred-weekly clients stretched to a fortnight, and keep it if it places
    // more. This way "Aim for fortnightly" kicks in only when needed, so
    // genuinely-weekly clients aren't spaced out by default.
    let res = runDraft(false);
    if (preferFortnightly && res.unplaced.length > 0) {
      const stretched = runDraft(true);
      if (stretched.assignments.length >= res.assignments.length) res = stretched;
    }
    setResult(res);
    setAcceptedKeys(new Set());
    onDraftChange?.(res.assignments);
  };

  const acceptAll = async () => {
    if (!result) return;
    setAccepting(true);
    let ok = 0;
    const done = new Set(acceptedKeys);
    try {
      for (const a of result.assignments) {
        if (done.has(a.clientId)) continue;
        const original = clients.find((c) => c.key === a.clientId.split("#")[0]);
        try {
          await onAccept({
            kind: a.kind,
            clientId: a.kind === "fnh" ? original?.id ?? null : null,
            studentName: a.name,
            studentEmail: a.kind === "voice" ? a.email ?? original?.id ?? null : null,
            slotStart: a.slotStart.toISOString(),
            slotEnd: a.slotEnd.toISOString(),
            eventTypeId: resolveEventTypeId(a),
          });
          done.add(a.clientId);
          ok++;
        } catch (e) {
          console.error("Failed to pencil in", a.name, e);
        }
      }
      setAcceptedKeys(done);
      // Drop penciled-in items from the preview — they now exist as real proposals.
      onDraftChange?.(result.assignments.filter((a) => !done.has(a.clientId)));
      showSuccess(`Penciled in ${ok} session${ok === 1 ? "" : "s"} as drafts.`);
    } catch (e) {
      showError((e as { message?: string } | undefined)?.message || "Failed to save drafts.");
    } finally {
      setAccepting(false);
    }
  };

  const pendingCount = result ? result.assignments.filter((a) => !acceptedKeys.has(a.clientId)).length : 0;
  const preferDaysLabel =
    preferDays.length === 0
      ? "All days"
      : DAY_TOGGLES.filter(({ d }) => preferDays.includes(d))
          .map(({ l }) => l)
          .join(", ");

  return (
    <div className="space-y-4">
      {/* Capacity insights */}
      {insights.length > 0 && (
        <div className="rounded-xl border border-warning/20 bg-warning/[0.06] p-4 space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-warning-strong">
            <Lightbulb size={13} /> Where to open up
          </div>
          {insights.map((ins) => (
            <p key={ins.weekday} className="text-[13px] text-foreground leading-relaxed">
              {ins.message}
            </p>
          ))}
        </div>
      )}

      {/* Client picker */}
      <div className="rounded-2xl border border-border/60 overflow-hidden">
        <div className="px-4 py-2.5 bg-muted/40 border-b border-border/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
              {selected.size} selected{awayCount > 0 && ` · ${awayCount} away`}
            </span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={selectAllShown} className="rounded-lg px-1 py-0.5 text-[11px] font-semibold text-primary-strong transition-colors hover:bg-primary/10">
                Select shown
              </button>
              {selected.size > 0 && (
                <button type="button" onClick={() => setSelected(new Set())} className="rounded-lg px-1 py-0.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                  Clear
                </button>
              )}
            </div>
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients…"
              className="w-full text-[16px] md:text-[13px] rounded-lg border border-border bg-background pl-8 pr-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Saved sets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <BookmarkPlus size={12} className="text-muted-foreground" />
            {savedSets.length === 0 && (
              <span className="text-[11px] text-muted-foreground">No saved sets yet</span>
            )}
            {savedSets.map((set) => (
              <span key={set.name} className="group flex items-center rounded-lg bg-muted/70 text-[11px] font-medium overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSelected(new Set(set.keys))}
                  title={`Load ${set.keys.length} clients`}
                  className="pl-2.5 pr-1.5 py-0.5 hover:bg-primary/10 hover:text-primary-strong"
                >
                  {set.name} <span className="text-muted-foreground tabular-nums">({set.keys.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => persistSets(savedSets.filter((s) => s.name !== set.name))}
                  title="Delete set"
                  aria-label={`Delete set ${set.name}`}
                  className="px-1.5 py-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive-strong"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
            {selected.size > 0 && (
              <button type="button" onClick={() => setSetName("")} className="text-[11px] font-semibold text-primary-strong hover:text-primary rounded-lg border border-primary/30 px-2 py-0.5 transition-colors hover:bg-primary/10">
                Save current
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2 p-3">
          {visibleClients.map((c) => {
            const p = computePreferredTime(c.pastSessions);
            const timeText = prefTimeText(c.pastSessions, c.timeKnown);
            const noHistory = c.pastSessions.length === 0;
            const away = awayByKey[c.key];
            const editingAway = awayEditKey === c.key;
            const isSel = selected.has(c.key);
            return (
              <div
                key={c.key}
                {...(!away ? clickableProps(() => toggle(c.key)) : {})}
                className={cn(
                  "px-3 py-2.5 rounded-lg transition-colors",
                  away
                    ? "bg-muted/20 opacity-70 cursor-default"
                    : isSel
                      ? "bg-primary/10 ring-1 ring-inset ring-primary/25 cursor-pointer"
                      : "hover:bg-muted/40 cursor-pointer",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    checked={isSel}
                    disabled={!!away}
                    onClick={(e) => e.stopPropagation()}
                    onCheckedChange={() => toggle(c.key)}
                  />
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold",
                      c.kind === "voice" ? "bg-chart-destructive/10 text-chart-destructive" : "bg-primary/10 text-primary-strong",
                    )}
                  >
                    {(c.name || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="min-w-0 break-words text-[13px] font-semibold leading-snug text-foreground">{c.name}</span>
                      <span
                        className={cn(
                          "text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0",
                          c.kind === "voice" ? "bg-chart-destructive/10 text-chart-destructive" : "bg-primary/10 text-primary-strong",
                        )}
                      >
                        {c.kind === "voice" ? "Voice" : "FNH"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      {away ? (
                        <span className="text-[11px] text-destructive-strong font-medium">
                          {away.until >= "2900-01-01"
                            ? "Off the books (indefinite)"
                            : `Away until ${practiceFormat(practiceWallToUtc(Number(away.until.slice(0, 4)), Number(away.until.slice(5, 7)), Number(away.until.slice(8, 10)), 0, 0), "d MMM")}`}
                        </span>
                      ) : noHistory ? (
                        <span className="text-[11px] text-warning-strong font-medium">No history yet</span>
                      ) : (
                        <>
                          {p && (
                            <span className={cn("text-[11px] font-semibold rounded-md px-1.5 py-0.5", WEEKDAY_CHIP[p.weekday])}>
                              {WEEKDAYS[p.weekday]}
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {timeText}
                            {c.pastSessions.length > 0 && ` · ${c.pastSessions.length}×`}
                            {(c.upcomingSessions?.length ?? 0) > 0 && (
                              <span className="text-primary-strong"> · {c.upcomingSessions!.length} booked</span>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Availability + away controls */}
                  {!away && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setAvailEditKey(availEditKey === c.key ? null : c.key); }}
                      title="Set availability (when they can come)"
                      aria-label={`Set availability for ${c.name}`}
                      aria-expanded={availEditKey === c.key}
                      className={cn(
                        "shrink-0 p-1 rounded-lg transition-colors hover:bg-primary/10 hover:text-primary-strong focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                        (availabilityByKey[c.key]?.windows?.length || availEditKey === c.key) ? "text-primary-strong bg-primary/10" : "text-muted-foreground",
                      )}
                    >
                      <Clock size={14} />
                    </button>
                  )}
                  {away ? (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSetAway?.(c.key, null); }}
                      title="Mark as back / available"
                      className="text-[11px] font-semibold text-destructive-strong hover:opacity-80 shrink-0"
                    >
                      Back
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setAwayDraft(""); setAwayEditKey(editingAway ? null : c.key); }}
                      title="Mark away / off the books"
                      aria-label={`Mark ${c.name} away or off the books`}
                      aria-expanded={editingAway}
                      className={cn("shrink-0 p-1 rounded-lg transition-colors hover:text-destructive-strong hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25", editingAway && "text-destructive-strong bg-destructive/10")}
                    >
                      <Plane size={14} />
                    </button>
                  )}
                </div>

                {/* Availability + cadence summary chips */}
                {!away && availEditKey !== c.key &&
                  ((availabilityByKey[c.key]?.windows?.length ?? 0) > 0 || availabilityByKey[c.key]?.cadenceDays != null) && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {availabilityByKey[c.key]?.cadenceDays != null && (
                        <span className="rounded-md bg-muted text-muted-foreground text-[11px] font-semibold px-2 py-0.5">
                          {cadenceLabel(availabilityByKey[c.key]!.cadenceDays!)}
                        </span>
                      )}
                      {(availabilityByKey[c.key]?.windows ?? []).map((w, i) => (
                        <span key={i} className="rounded-md bg-primary/10 text-primary-strong text-[11px] font-semibold px-2 py-0.5">
                          {windowLabel(w)}
                        </span>
                      ))}
                    </div>
                  )}

                {availEditKey === c.key && !away && (
                  <AvailabilityEditor
                    windows={availabilityByKey[c.key]?.windows ?? []}
                    note={availabilityByKey[c.key]?.note ?? null}
                    cadenceDays={availabilityByKey[c.key]?.cadenceDays ?? null}
                    bufferBeforeMin={availabilityByKey[c.key]?.bufferBeforeMin ?? null}
                    sessionLengthMin={availabilityByKey[c.key]?.sessionLengthMin ?? null}
                    eventTypeId={availabilityByKey[c.key]?.eventTypeId ?? null}
                    kind={c.kind}
                    onSave={(patch) => onSavePrefs?.(c.key, patch)}
                  />
                )}

                {editingAway && !away && (
                  <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="text-[11px] text-muted-foreground">Away until</span>
                    <input
                      type="date"
                      value={awayDraft}
                      className="text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-2 py-1"
                      min={practiceDateKey(new Date())}
                      onChange={(e) => setAwayDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={!awayDraft || awayDraft < practiceDateKey(new Date())}
                      onClick={() => {
                        onSetAway?.(c.key, awayDraft);
                        setAwayEditKey(null);
                        setAwayDraft("");
                      }}
                      className="text-[11px] font-semibold text-primary-strong hover:text-primary-strong rounded-lg border border-primary/40 px-2 py-0.5 transition-colors hover:bg-primary/10 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Set
                    </button>
                    <span className="text-[11px] text-muted-foreground">or</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSetAway?.(c.key, "2999-01-01");
                        setAwayEditKey(null);
                        setAwayDraft("");
                      }}
                      className="text-[11px] font-semibold text-destructive-strong hover:opacity-80 rounded-lg border border-destructive/30 px-2 py-0.5 transition-colors hover:bg-destructive/10"
                    >
                      Off the books indefinitely
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {visibleClients.length === 0 && (
            <div className="px-4 py-8 text-center text-[13px] text-muted-foreground">
              {search ? "No clients match your search." : "No clients with history yet."}
            </div>
          )}
        </div>
        {!search && noHistoryCount > 0 && (
          <button
            type="button"
            onClick={() => setShowNoHistory((v) => !v)}
            aria-expanded={showNoHistory}
            className="w-full px-4 py-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground bg-muted/30 border-t border-border/40"
          >
            {showNoHistory ? "Hide" : "Show"} {noHistoryCount} client{noHistoryCount === 1 ? "" : "s"} with no history yet
          </button>
        )}
      </div>

      {/* Selected clients as removable chips */}
      {selected.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {clients
            .filter((c) => selected.has(c.key))
            .map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => toggle(c.key)}
                className="group flex items-center gap-1 rounded-lg bg-muted/60 hover:bg-destructive/10 pl-2.5 pr-1.5 py-0.5 text-[13px] font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                title="Remove from draft"
              >
                {c.name}
                <X size={11} className="text-muted-foreground group-hover:text-destructive" />
              </button>
            ))}
        </div>
      )}

      {/* Secondary draft settings collapse behind a disclosure so the client
          picker and primary Generate action stay the focus. */}
      <Collapsible open={settingsOpen} onOpenChange={setSettingsOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            aria-expanded={settingsOpen}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
          >
            <SlidersHorizontal size={13} className="shrink-0" />
            Draft settings
            <span className="hidden sm:inline truncate font-normal text-muted-foreground/70">
              · {groupByKind ? "Batch by type" : "Mixed types"} · {horizonWeeks} weeks · {preferDaysLabel}
            </span>
            <ChevronDown
              size={13}
              className={cn("shrink-0 transition-transform", settingsOpen && "rotate-180")}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground cursor-pointer select-none">
              <Checkbox checked={groupByKind} onCheckedChange={(v) => setGroupByKind(!!v)} />
              Batch same type together
            </label>
            <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground cursor-pointer select-none">
              <Checkbox checked={preferFortnightly} onCheckedChange={(v) => setPreferFortnightly(!!v)} />
              <span title="Only stretches inferred-weekly clients to fortnightly when a week is over-full; explicit Weekly is never stretched.">
                Fortnightly if full
              </span>
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">Draft</span>
              {[2, 4, 8, 12].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setHorizonWeeks(w)}
                  aria-pressed={horizonWeeks === w}
                  aria-label={`Draft ${w} weeks ahead`}
                  className={cn(
                    "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                    horizonWeeks === w ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {w}w
                </button>
              ))}
              <span className="text-[11px] font-medium text-muted-foreground">ahead</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-muted-foreground mr-0.5">Prioritise days</span>
            {DAY_TOGGLES.map(({ d, l }) => (
              <button
                key={d}
                type="button"
                onClick={() => togglePreferDay(d)}
                aria-pressed={preferDays.includes(d)}
                aria-label={`Prioritise ${l}`}
                className={cn(
                  "text-[11px] font-semibold rounded-lg px-2 py-0.5 border transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                  preferDays.includes(d) ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {l}
              </button>
            ))}
            {preferDays.length === 0 && <span className="text-[11px] text-muted-foreground">= all days</span>}
          </div>

          {/* Open-slot supply per week — a week showing 0 means Cal.com returned no
              bookable slots then (extend availability), not a scheduler bug. */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[11px] font-medium text-muted-foreground mr-0.5">Open slots</span>
            {supplyByWeek.slice(0, horizonWeeks).map((n, i) => (
              <span
                key={i}
                title={`Week ${i + 1} from today: ${n} open slot${n === 1 ? "" : "s"} returned by Cal.com`}
                className={cn(
                  "text-[11px] font-semibold tabular-nums rounded-md px-2 py-0.5 border",
                  n === 0
                    ? "border-destructive/30 text-destructive-strong bg-destructive/10"
                    : "border-primary/30 text-primary-strong bg-primary/10",
                )}
              >
                W{i + 1}:{n}
              </span>
            ))}
            {supplyByWeek.slice(0, horizonWeeks).some((n) => n === 0) && (
              <span className="text-[11px] text-destructive-strong">
                Weeks at 0 = no Cal.com availability that week
              </span>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Sticky so it's always reachable without scrolling to the end of the
          client list. */}
      <div className="sticky bottom-2 z-20 py-1">
        <Button
          onClick={generate}
          disabled={selected.size === 0}
          className="w-full h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover shadow-xs text-[13px] font-medium disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          <Wand2 className="h-4 w-4 mr-2" />
          {selected.size > 0 ? `Draft ${selected.size} client${selected.size === 1 ? "" : "s"}` : "Generate draft timetable"}
        </Button>
      </div>

      {/* Calendar preview — your commitments + the blue draft, between controls and review */}
      {calendarPreview}

      {/* Results — the review list, under the calendar */}
      {result && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-[13px] font-semibold tracking-tight text-foreground">
                {result.assignments.length > 0
                  ? `Here's what I came up with — ${result.assignments.length} placed`
                  : "I couldn't place anyone with the current openings"}
              </p>
              {result.unplaced.length > 0 && (
                <p className="text-[11px] text-warning-strong mt-0.5">{result.unplaced.length} still need a slot (see below)</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={copyDraft}
                className="h-8 rounded-lg text-[12px]"
              >
                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
              </Button>
              {pendingCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={acceptAll}
                  disabled={accepting}
                  className="h-8 rounded-lg border-primary/40 text-[12px] text-primary-strong hover:bg-primary/10 hover:text-primary-strong"
                >
                  {accepting ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Check className="h-3.5 w-3.5 mr-1.5" />}
                  Pencil in all ({pendingCount})
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {result.assignments.map((a) => {
            const accepted = acceptedKeys.has(a.clientId);
            return (
              <div
                key={a.clientId}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-3 rounded-xl border transition-colors",
                  accepted ? "border-primary/30 bg-primary/5" : "border-border/60 bg-card",
                )}
              >
                <CalendarClock size={16} className={cn("shrink-0", a.lowConfidence ? "text-warning-strong" : "text-primary-strong")} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 break-words text-[13px] font-semibold text-foreground">{a.name}</span>
                    {a.lowConfidence && (
                      <Badge className="text-[11px] font-semibold border-none px-1.5 py-0 rounded-full bg-warning/10 text-warning-strong">
                        Guess
                      </Badge>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                    {practiceFormat(a.slotStart, "EEE d MMM · h:mm a")} — {a.reason}
                  </div>
                  {editTimeKey === a.clientId && !accepted && (
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="datetime-local"
                        value={timeDraft}
                        onChange={(e) => setTimeDraft(e.target.value)}
                        className="text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-2 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => applyTimeOverride(a)}
                        disabled={!timeDraft}
                        className="text-[11px] font-semibold text-primary-strong hover:text-primary-strong rounded-lg border border-primary/40 px-2 py-0.5 transition-colors hover:bg-primary/10 disabled:opacity-40"
                      >
                        Save time
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditTimeKey(null); setTimeDraft(""); }}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-foreground rounded-lg border border-border px-2 py-0.5 transition-colors hover:bg-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!accepted && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditTimeKey(editTimeKey === a.clientId ? null : a.clientId);
                        setTimeDraft(practiceDatetimeLocal(a.slotStart));
                      }}
                      title="Change this time"
                      aria-expanded={editTimeKey === a.clientId}
                      className={cn(
                        "flex items-center gap-1 text-[11px] font-semibold rounded-lg border px-2 py-0.5 transition-colors",
                        editTimeKey === a.clientId
                          ? "text-foreground bg-muted border-border"
                          : "text-muted-foreground hover:text-foreground border-border hover:bg-muted/60",
                      )}
                    >
                      <Clock size={11} /> Time
                    </button>
                  )}
                  {accepted ? (
                    <span className="text-[11px] font-semibold text-primary-strong flex items-center gap-1">
                      <Check size={12} /> Penciled
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pencilOne(a)}
                      disabled={pencilingKey === a.clientId}
                      title="Pencil this session in"
                      className="flex items-center gap-1 text-[11px] font-semibold text-primary-strong hover:text-primary-strong rounded-lg border border-primary/30 px-2 py-0.5 transition-colors hover:bg-primary/10 disabled:opacity-50"
                    >
                      {pencilingKey === a.clientId ? <Loader2 size={11} className="animate-spin" /> : <PenLine size={11} />}
                      Pencil in
                    </button>
                  )}
                  {onEmailTimes && a.email && (
                    emailedKeys.has(a.clientId) ? (
                      <span className="text-[11px] font-semibold text-primary-strong flex items-center gap-1">
                        <Check size={12} /> Emailed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEmailModal({ a, message: defaultProposalMessage(a) })}
                        title="Email this client their proposed time"
                        className="flex items-center gap-1 text-[11px] font-semibold text-primary-strong hover:text-primary rounded-lg border border-primary/30 px-2 py-0.5 transition-colors hover:bg-primary/10"
                      >
                        <Mail size={11} /> Email
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
          </div>

          {result.unplaced.length > 0 && (
            <div className="rounded-xl border border-warning/20 bg-warning/[0.06] p-4 space-y-2">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-warning-strong">
                <AlertTriangle size={13} /> Couldn't place
              </div>
              {Object.values(
                result.unplaced.reduce<Record<string, { name: string; count: number; reason: string }>>((acc, u) => {
                  const base = u.clientId.split("#")[0];
                  if (!acc[base]) acc[base] = { name: u.name, count: 0, reason: u.reason };
                  acc[base].count += 1;
                  return acc;
                }, {}),
              ).map((g) => (
                <div key={g.name} className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <X size={12} className="mt-0.5 shrink-0 text-warning-strong" />
                  <span>
                    <span className="font-semibold text-foreground">{g.name}</span>
                    {g.count > 1 ? ` — ${g.count} sessions` : ""} — {g.reason}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Client cadence visualiser ─────────────────────────────────────
          Pick a selected client and see their whole plotted-out series —
          drafted / pencilled / confirmed, colour-coded, week-separated, with
          the gap between each session, so you can eyeball who you're seeing and
          how often, and catch anyone you're about to miss. */}
      {selected.size > 0 && (
        <div className="rounded-xl border border-border bg-card p-3 space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
            <CalendarClock size={13} /> Client cadence check
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Left: selected clients */}
            <div className="w-full sm:w-40 sm:shrink-0 space-y-1">
              {clients.filter((c) => selected.has(c.key)).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setVisualKey(c.key)}
                  aria-pressed={visualKey === c.key}
                  className={cn(
                    "w-full text-left text-[13px] font-medium rounded-lg px-2 py-1.5 border transition-colors break-words",
                    visualKey === c.key ? "bg-primary/10 text-primary-strong border-primary/30" : "border-border/60 hover:bg-muted",
                  )}
                >
                  {c.name}
                  <span className={cn("ml-1 text-[11px]", visualKey === c.key ? "text-primary-strong opacity-70" : "text-muted-foreground")}>
                    {c.kind === "voice" ? "Voice" : "FNH"}
                  </span>
                </button>
              ))}
            </div>
            {/* Right: the picked client's timeline */}
            <div className="min-w-0 flex-1">
              {(() => {
                if (!visualKey) return <div className="text-[11px] text-muted-foreground py-8 text-center">Pick a client to see their schedule.</div>;
                const c = clients.find((x) => x.key === visualKey);
                if (!c) return null;
                const svc = serviceFor(availabilityByKey[c.key]?.eventTypeId) ?? serviceFor(defaultServiceId(c.kind, availabilityByKey[c.key]?.sessionLengthMin ?? null));
                const cadDays = availabilityByKey[c.key]?.cadenceDays ?? null;

                type Ev = { t: number; status: "confirmed" | "pencilled" | "draft" };
                const evs: Ev[] = [];
                for (const e of existingByKey[c.key] ?? []) {
                  const t = new Date(e.start).getTime();
                  if (!isNaN(t)) evs.push({ t, status: e.status });
                }
                for (const a of result?.assignments ?? []) {
                  if (a.clientId.split("#")[0] !== c.key) continue;
                  evs.push({ t: a.slotStart.getTime(), status: "draft" });
                }
                evs.sort((x, y) => x.t - y.t);
                if (evs.length === 0) return <div className="text-[11px] text-muted-foreground py-8 text-center">No drafted, pencilled or confirmed sessions yet.</div>;

                const DAY = 86_400_000;
                const gaps = evs.slice(1).map((e, i) => Math.round((e.t - evs[i].t) / DAY));
                const medGap = gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : null;
                const cadenceLbl = cadDays === 7 ? "Weekly" : cadDays === 14 ? "Fortnightly" : cadDays === 21 ? "3-weekly" : cadDays === 28 ? "Monthly"
                  : medGap == null ? "—" : medGap <= 8 ? "~Weekly" : medGap <= 17 ? "~Fortnightly" : medGap <= 24 ? "~3-weekly" : "~Monthly";
                const weekKey = (t: number) => practiceWeekKey(new Date(t));

                const statusStyle: Record<Ev["status"], string> = {
                  confirmed: "border-l-4 border-primary/50 bg-primary/5",
                  pencilled: "border-l-4 border-warning/60 bg-warning/5",
                  draft: "border-l-4 border-muted-foreground/40 bg-muted/40",
                };

                return (
                  <div className="space-y-2">
                    {/* Summary */}
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-semibold text-foreground">{c.name}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold">{c.kind === "voice" ? "Voice" : "FNH"}</span>
                      {svc && <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold">{svc.label.replace(/^(FNH|Voice) · /, "")} · ${svc.price}</span>}
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold">{cadenceLbl}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{evs.length} session{evs.length === 1 ? "" : "s"}</span>
                    </div>
                    {/* Timeline, week-separated, empty weeks skipped */}
                    <div className="space-y-0.5">
                      {evs.map((e, i) => {
                        const newWeek = i > 0 && weekKey(e.t) !== weekKey(evs[i - 1].t);
                        const gap = i > 0 ? Math.round((e.t - evs[i - 1].t) / DAY) : null;
                        return (
                          <div key={i}>
                            {newWeek && (
                              <div className="flex items-center gap-2 my-1">
                                <div className="h-px flex-1 bg-border" />
                                <span className="text-[11px] text-muted-foreground tabular-nums">{gap}d gap</span>
                                <div className="h-px flex-1 bg-border" />
                              </div>
                            )}
                            <div className={cn("flex items-center justify-between rounded-lg px-2 py-1", statusStyle[e.status])}>
                              <span className="text-[11px] text-foreground tabular-nums">{practiceFormat(new Date(e.t), "EEE d MMM · h:mm a")}</span>
                              <span className="text-[11px] font-medium text-muted-foreground capitalize">{e.status}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Email confirmation modal — review/edit before sending */}
      <Dialog open={!!emailModal} onOpenChange={(o) => { if (!o) setEmailModal(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Email {emailModal?.a.name}</DialogTitle>
          </DialogHeader>
          {emailModal && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
                <span>To {emailModal.a.email}</span>
                <span>·</span>
                <input
                  type="datetime-local"
                  value={practiceDatetimeLocal(emailModal.a.slotStart)}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) return;
                    const ns = parsePracticeDatetimeLocal(v);
                    if (!ns) return;
                    const cid = emailModal.a.clientId;
                    setEmailModal((m) => {
                      if (!m) return m;
                      const durMs = m.a.slotEnd.getTime() - m.a.slotStart.getTime();
                      const na: Assignment = { ...m.a, slotStart: ns, slotEnd: new Date(ns.getTime() + durMs), reason: `set by you — ${practiceFormat(ns, "EEE h:mm a")}`, lowConfidence: false };
                      return { a: na, message: defaultProposalMessage(na) };
                    });
                    setResult((prev) => {
                      if (!prev) return prev;
                      const assignments = prev.assignments.map((x) => {
                        if (x.clientId !== cid) return x;
                        const durMs = x.slotEnd.getTime() - x.slotStart.getTime();
                        return { ...x, slotStart: ns, slotEnd: new Date(ns.getTime() + durMs), reason: `set by you — ${practiceFormat(ns, "EEE h:mm a")}`, lowConfidence: false };
                      });
                      onDraftChange?.(assignments.filter((x) => !acceptedKeys.has(x.clientId)));
                      return { ...prev, assignments };
                    });
                  }}
                  className="text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-2 py-1"
                />
              </div>
              <textarea
                value={emailModal.message}
                onChange={(e) => setEmailModal((m) => (m ? { ...m, message: e.target.value } : m))}
                rows={9}
                className="w-full text-[16px] md:text-[13px] rounded-lg border border-border bg-background px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEmailModal(null)}>Cancel</Button>
            <Button
              onClick={() => emailModal && emailOne(emailModal.a, emailModal.message)}
              disabled={!!emailModal && emailingKey === emailModal.a.clientId}
              
            >
              {emailModal && emailingKey === emailModal.a.clientId ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Mail size={14} className="mr-1.5" />}
              Send email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={setName !== null} onOpenChange={(open) => { if (!open) setSetName(null); }}>
        <DialogContent className="max-w-sm">
          <form onSubmit={(e) => { e.preventDefault(); saveCurrentSet(); }} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Save this set of clients</DialogTitle>
              <DialogDescription>
                {savedSets.some((s) => s.name === setName?.trim())
                  ? "A set with this name exists — saving replaces it."
                  : `${selected.size} client${selected.size === 1 ? "" : "s"}, ready to pick again next time.`}
              </DialogDescription>
            </DialogHeader>
            <Input autoFocus aria-label="Set name" placeholder="e.g. Fortnightly regulars" value={setName ?? ""} onChange={(e) => setSetName(e.target.value)} />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setSetName(null)}>Cancel</Button>
              <Button type="submit" disabled={!setName?.trim()}>Save set</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

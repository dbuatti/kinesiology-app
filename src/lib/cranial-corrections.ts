import { format, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { PATHWAY_SHORT_LABEL, type ItemCorrection } from "@/components/crm/reflex-corrections/types";
import {
  CN3_CORE_DIRECTIONS,
  DAILY_STATUS_FIELDS,
  LIGHT_DIRECTIONS,
  SYMPTOMS,
  cn2LightField,
  cn3CoreField,
  cn3DiagonalFields,
  rowToDailyForm,
  type CnStatus,
  type CranialDailyLogRow,
  type DailyLogForm,
  type DailyStatusField,
} from "@/lib/cranial-challenge";

export type CranialPathwayKey = "cn1" | "cn2" | "cn3";

export const CRANIAL_PATHWAY_NAMES: Record<CranialPathwayKey, string> = {
  cn1: "CN I — Olfactory",
  cn2: "CN II — Optic",
  cn3: "CN III — Oculomotor",
};

export interface CranialFieldMeta {
  key: DailyStatusField;
  pathway: CranialPathwayKey;
  nerveName: string;
  label: string;
  side: "L" | "R" | "midline";
  kind: "reflex" | "stim";
}

const fieldEntries: Array<[DailyStatusField, Omit<CranialFieldMeta, "key">]> = [
  ["cn1_point", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Reflex point — Yintang", side: "midline", kind: "reflex" }],
  ["cn1_smell_l", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Smell stim — left nostril", side: "L", kind: "stim" }],
  ["cn1_smell_r", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Smell stim — right nostril", side: "R", kind: "stim" }],
  ["cn2_point_l", { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: "Reflex point — BL2 left", side: "L", kind: "reflex" }],
  ["cn2_point_r", { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: "Reflex point — BL2 right", side: "R", kind: "reflex" }],
  ["cn3_lid_l", { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Eyelid point — left (III / IV / VI cluster)", side: "L", kind: "reflex" }],
  ["cn3_lid_r", { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Eyelid point — right (III / IV / VI cluster)", side: "R", kind: "reflex" }],
];

for (const direction of LIGHT_DIRECTIONS) {
  fieldEntries.push([
    cn2LightField("l", direction.key),
    { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: `Left eye light — ${direction.label} (${direction.short})`, side: "L", kind: "stim" },
  ]);
  fieldEntries.push([
    cn2LightField("r", direction.key),
    { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: `Right eye light — ${direction.label} (${direction.short})`, side: "R", kind: "stim" },
  ]);
}

for (const direction of CN3_CORE_DIRECTIONS) {
  fieldEntries.push([
    cn3CoreField("l", direction.key),
    { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: `Left eye isolate — ${direction.label} (${direction.short})`, side: "L", kind: "stim" },
  ]);
  fieldEntries.push([
    cn3CoreField("r", direction.key),
    { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: `Right eye isolate — ${direction.label} (${direction.short})`, side: "R", kind: "stim" },
  ]);
}

const [cn3LeftUp, cn3LeftDown] = cn3DiagonalFields("l");
const [cn3RightUp, cn3RightDown] = cn3DiagonalFields("r");
fieldEntries.push(
  [cn3LeftUp, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Left eye isolate — up-right (optional diagonal)", side: "L", kind: "stim" }],
  [cn3LeftDown, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Left eye isolate — down-right (optional diagonal)", side: "L", kind: "stim" }],
  [cn3RightUp, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Right eye isolate — up-left (optional diagonal)", side: "R", kind: "stim" }],
  [cn3RightDown, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Right eye isolate — down-left (optional diagonal)", side: "R", kind: "stim" }],
);

export const CRANIAL_FIELD_META = Object.fromEntries(
  fieldEntries.map(([key, meta]) => [key, { key, ...meta }]),
) as Record<DailyStatusField, CranialFieldMeta>;

export interface InhibitedPathway {
  key: CranialPathwayKey;
  name: string;
  displayName: string;
  fields: DailyStatusField[];
}

export function deriveInhibitedPathways(log: DailyLogForm): InhibitedPathway[] {
  return (Object.keys(CRANIAL_PATHWAY_NAMES) as CranialPathwayKey[])
    .map((key) => {
      const fields = DAILY_STATUS_FIELDS.filter(
        (field) => CRANIAL_FIELD_META[field]?.pathway === key && log[field] === "I",
      );
      if (fields.length === 0) return null;
      const sides = new Set(
        fields
          .map((field) => CRANIAL_FIELD_META[field].side)
          .filter((side): side is "L" | "R" => side === "L" || side === "R"),
      );
      const sideLabel = sides.size === 1 ? ` (${Array.from(sides)[0]})` : sides.size > 1 ? " (bilateral)" : "";
      return {
        key,
        name: CRANIAL_PATHWAY_NAMES[key],
        displayName: `${CRANIAL_PATHWAY_NAMES[key]}${sideLabel}`,
        fields,
      };
    })
    .filter((pathway): pathway is InhibitedPathway => pathway !== null);
}

export interface SavedCranialCorrection {
  id: string;
  pathway_key: CranialPathwayKey;
  pathway_name: string;
  correction: ItemCorrection;
}

export interface CranialChallengeStateRow {
  user_id: string;
  log_date: string;
  priority_pathway: CranialPathwayKey | null;
  corrections: SavedCranialCorrection[];
  cleared_fields: DailyStatusField[];
  updated_at?: string;
}

const normalizePriority = (value: unknown): CranialPathwayKey | null =>
  value === "cn1" || value === "cn2" || value === "cn3" ? value : null;

const normalizeClearedFields = (value: unknown): DailyStatusField[] => {
  if (!Array.isArray(value)) return [];
  const valid = new Set<string>(DAILY_STATUS_FIELDS);
  return value.filter((item): item is DailyStatusField => typeof item === "string" && valid.has(item));
};

/**
 * `corrections` JSONB holds both saved corrections and cleared-after-correction
 * field keys, so no extra column is needed:
 *   { version: 2, items: SavedCranialCorrection[], cleared_fields: string[] }
 * Legacy rows may be a plain array of SavedCranialCorrection.
 */
const parseCorrectionsPayload = (value: unknown): {
  corrections: SavedCranialCorrection[];
  clearedFields: DailyStatusField[];
} => {
  if (Array.isArray(value)) {
    return { corrections: value as SavedCranialCorrection[], clearedFields: [] };
  }
  if (value && typeof value === "object") {
    const payload = value as { items?: unknown; cleared_fields?: unknown };
    return {
      corrections: Array.isArray(payload.items) ? (payload.items as SavedCranialCorrection[]) : [],
      clearedFields: normalizeClearedFields(payload.cleared_fields),
    };
  }
  return { corrections: [], clearedFields: [] };
};

const rowToState = (row: any): CranialChallengeStateRow => {
  const { corrections, clearedFields } = parseCorrectionsPayload(row?.corrections);
  return {
    user_id: row.user_id,
    log_date: row.log_date,
    priority_pathway: normalizePriority(row.priority_pathway),
    corrections,
    cleared_fields: clearedFields,
    updated_at: row.updated_at,
  };
};

export async function fetchCranialChallengeStates(
  userId: string,
): Promise<Record<string, CranialChallengeStateRow>> {
  const { data, error } = await supabase
    .from("cranial_nerve_challenge_state")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;
  const map: Record<string, CranialChallengeStateRow> = {};
  (data ?? []).forEach((row: any) => {
    map[row.log_date] = rowToState(row);
  });
  return map;
}

export async function saveCranialChallengeState(
  userId: string,
  logDate: string,
  patch: {
    priority_pathway?: CranialPathwayKey | null;
    corrections?: SavedCranialCorrection[];
    cleared_fields?: DailyStatusField[];
  },
): Promise<CranialChallengeStateRow> {
  const payload: Record<string, unknown> = {
    user_id: userId,
    log_date: logDate,
    updated_at: new Date().toISOString(),
  };
  if (patch.priority_pathway !== undefined) payload.priority_pathway = patch.priority_pathway;
  if (patch.corrections !== undefined || patch.cleared_fields !== undefined) {
    payload.corrections = {
      version: 2,
      items: patch.corrections ?? [],
      cleared_fields: patch.cleared_fields ?? [],
    };
  }
  const { data, error } = await supabase
    .from("cranial_nerve_challenge_state")
    .upsert(payload, { onConflict: "user_id,log_date" })
    .select("*")
    .single();
  if (error) throw error;
  return rowToState(data);
}

export const cranialStatusText = (status: CnStatus): string => {
  if (status === "C") return "Clear";
  if (status === "I") return "Inhibited";
  return "Not tested";
};

export function formatDailyLogReport(
  log: CranialDailyLogRow,
  options: {
    dayNumber?: number | null;
    totalDays?: number;
    state?: CranialChallengeStateRow;
  } = {},
): string {
  const form = rowToDailyForm(log);
  const cleared = new Set<DailyStatusField>(options.state?.cleared_fields ?? []);
  const statusFor = (field: DailyStatusField): string => {
    const base = cranialStatusText(form[field]);
    return cleared.has(field) ? `${base} (cleared after correction)` : base;
  };
  const dateLabel = (() => {
    try {
      return format(parseISO(log.log_date), "EEE d MMM yyyy");
    } catch {
      return log.log_date;
    }
  })();
  const dayPart = options.dayNumber
    ? ` (Day ${options.dayNumber}${options.totalDays ? ` of ${options.totalDays}` : ""})`
    : "";
  const lines: string[] = [
    `CN I–III Daily Self-Practice — ${dateLabel}${dayPart}`,
    "",
    `Baseline IM: ${form.baseline_im ? "Strong" : "Not recorded"}`,
    "",
    "CN I — Olfactory",
    `  Reflex point — Yintang: ${statusFor("cn1_point")}`,
    `  Left nostril — smell stim: ${statusFor("cn1_smell_l")}`,
    `  Right nostril — smell stim: ${statusFor("cn1_smell_r")}`,
    "",
    "CN II — Optic",
    `  Left eye — BL2 reflex point: ${statusFor("cn2_point_l")}`,
    ...LIGHT_DIRECTIONS.map(
      (direction) => {
        const field = cn2LightField("l", direction.key);
        return `    Left eye — ${direction.label}: ${statusFor(field)}`;
      },
    ),
    `  Right eye — BL2 reflex point: ${statusFor("cn2_point_r")}`,
    ...LIGHT_DIRECTIONS.map(
      (direction) => {
        const field = cn2LightField("r", direction.key);
        return `    Right eye — ${direction.label}: ${statusFor(field)}`;
      },
    ),
    "",
    "CN III — Oculomotor",
    `  Left eye — eyelid reflex point: ${statusFor("cn3_lid_l")}`,
    ...CN3_CORE_DIRECTIONS.map(
      (direction) => {
        const field = cn3CoreField("l", direction.key);
        return `    Left eye — ${direction.label}: ${statusFor(field)}`;
      },
    ),
    `    Left eye — optional diagonal up-right: ${statusFor("cn3_l_up_right")}`,
    `    Left eye — optional diagonal down-right: ${statusFor("cn3_l_down_right")}`,
    `  Right eye — eyelid reflex point: ${statusFor("cn3_lid_r")}`,
    ...CN3_CORE_DIRECTIONS.map(
      (direction) => {
        const field = cn3CoreField("r", direction.key);
        return `    Right eye — ${direction.label}: ${statusFor(field)}`;
      },
    ),
    `    Right eye — optional diagonal up-left: ${statusFor("cn3_r_up_left")}`,
    `    Right eye — optional diagonal down-left: ${statusFor("cn3_r_down_left")}`,
    "",
    "Context",
    `  Sleep: ${form.sleep_hours ?? "—"} h · Screen: ${form.screen_hours ?? "—"} h · Stress: ${form.stress ?? "—"}/5`,
    `  Symptoms: ${
      SYMPTOMS.filter((symptom) => form.symptoms.includes(symptom.code))
        .map((symptom) => `${symptom.code} ${symptom.label}`)
        .join(", ") || "None recorded"
    }`,
    `  Notes: ${form.notes?.trim() || "—"}`,
  ];

  if (options.state?.priority_pathway) {
    lines.push("", `Priority pathway: ${CRANIAL_PATHWAY_NAMES[options.state.priority_pathway]}`);
  }
  if (options.state?.corrections?.length) {
    lines.push("", "Corrections");
    options.state.corrections.forEach((saved) => {
      const correction = saved.correction;
      lines.push(
        `  ${saved.pathway_name} — ${PATHWAY_SHORT_LABEL[correction.pathway]} · ${correction.direction}${
          correction.note ? ` — ${correction.note}` : ""
        }`,
      );
    });
  }
  if (cleared.size > 0) {
    lines.push("", "Cleared after correction (original inhibition preserved)");
    cleared.forEach((field) => {
      const meta = CRANIAL_FIELD_META[field];
      lines.push(`  ${meta?.nerveName ?? meta?.pathway ?? "CN"} — ${meta?.label ?? field}`);
    });
  }
  return lines.join("\n");
}

export function formatAllLogsReport(
  logs: CranialDailyLogRow[],
  states: Record<string, CranialChallengeStateRow> = {},
): string {
  const ordered = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date));
  return ordered
    .map((log, index) =>
      formatDailyLogReport(log, {
        dayNumber: index + 1,
        totalDays: ordered.length,
        state: states[log.log_date],
      }),
    )
    .join("\n\n————————————————————\n\n");
}

const CRANIAL_HISTORY_NAMES: Record<CranialPathwayKey, string> = {
  cn1: "CN I: Olfactory",
  cn2: "CN II: Optic",
  cn3: "CN III: Oculomotor",
};

const cranialHistoryFields = (
  pathway: CranialPathwayKey,
  side: "L" | "R",
): DailyStatusField[] =>
  DAILY_STATUS_FIELDS.filter((field) => {
    const meta = CRANIAL_FIELD_META[field];
    if (meta.pathway !== pathway) return false;
    // Reflex point is the nerve: lateral points belong to their side, and a
    // midline point (CN I Yintang) applies to both sides.
    return meta.side === side || meta.side === "midline";
  });

/**
 * Convert a 21-day challenge daily log into the same `priority_pattern` shape
 * the appointment pathway tools write, so Practice Hub progress (Neurological
 * Evolution + Brainstem Tone) includes daily self-practice findings.
 * Reflex point = the nerve; a cleared field resolves that nerve for the day.
 */
export const cranialLogToPriorityPattern = (
  log: DailyLogForm,
  clearedFields: DailyStatusField[] = [],
): string => {
  const cleared = new Set(clearedFields);
  const cranialNerves: Record<string, string> = {};
  (Object.keys(CRANIAL_HISTORY_NAMES) as CranialPathwayKey[]).forEach((pathway) => {
    (["L", "R"] as const).forEach((side) => {
      const fields = cranialHistoryFields(pathway, side);
      const inhibited = fields.filter((field) => log[field] === "I");
      const tested = fields.filter((field) => log[field] === "I" || log[field] === "C");
      if (inhibited.length === 0 && tested.length === 0) return;
      const uncleared = inhibited.filter((field) => !cleared.has(field));
      cranialNerves[`${CRANIAL_HISTORY_NAMES[pathway]} (${side})`] =
        inhibited.length > 0 && uncleared.length === 0 ? "Clear" : uncleared.length > 0 ? "Inhibited" : "Clear";
    });
  });
  return JSON.stringify({ cranialNerves });
};

export interface CranialHistoryAppointment {
  id: string;
  date: string;
  priority_pattern: string;
  notes: string | null;
  is_cranial_log: true;
}

export const cranialLogsToHistoryAppointments = (
  logs: CranialDailyLogRow[],
  states: Record<string, CranialChallengeStateRow> = {},
): CranialHistoryAppointment[] =>
  logs
    .map((log) => ({
      id: `cranial-log-${log.log_date}`,
      date: `${log.log_date}T12:00:00`,
      priority_pattern: cranialLogToPriorityPattern(
        rowToDailyForm(log),
        states[log.log_date]?.cleared_fields ?? [],
      ),
      notes: log.notes || null,
      is_cranial_log: true as const,
    }))
    .filter((app) => Object.keys(JSON.parse(app.priority_pattern).cranialNerves ?? {}).length > 0);

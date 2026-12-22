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
}

const fieldEntries: Array<[DailyStatusField, Omit<CranialFieldMeta, "key">]> = [
  ["cn1_point", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Reflex point — Yintang", side: "midline" }],
  ["cn1_smell_l", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Smell stim — left nostril", side: "L" }],
  ["cn1_smell_r", { pathway: "cn1", nerveName: CRANIAL_PATHWAY_NAMES.cn1, label: "Smell stim — right nostril", side: "R" }],
  ["cn2_point_l", { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: "Reflex point — BL2 left", side: "L" }],
  ["cn2_point_r", { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: "Reflex point — BL2 right", side: "R" }],
  ["cn3_lid_l", { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Eyelid point — left (III / IV / VI cluster)", side: "L" }],
  ["cn3_lid_r", { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Eyelid point — right (III / IV / VI cluster)", side: "R" }],
];

for (const direction of LIGHT_DIRECTIONS) {
  fieldEntries.push([
    cn2LightField("l", direction.key),
    { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: `Left eye light — ${direction.label} (${direction.short})`, side: "L" },
  ]);
  fieldEntries.push([
    cn2LightField("r", direction.key),
    { pathway: "cn2", nerveName: CRANIAL_PATHWAY_NAMES.cn2, label: `Right eye light — ${direction.label} (${direction.short})`, side: "R" },
  ]);
}

for (const direction of CN3_CORE_DIRECTIONS) {
  fieldEntries.push([
    cn3CoreField("l", direction.key),
    { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: `Left eye isolate — ${direction.label} (${direction.short})`, side: "L" },
  ]);
  fieldEntries.push([
    cn3CoreField("r", direction.key),
    { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: `Right eye isolate — ${direction.label} (${direction.short})`, side: "R" },
  ]);
}

const [cn3LeftUp, cn3LeftDown] = cn3DiagonalFields("l");
const [cn3RightUp, cn3RightDown] = cn3DiagonalFields("r");
fieldEntries.push(
  [cn3LeftUp, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Left eye isolate — up-right (optional diagonal)", side: "L" }],
  [cn3LeftDown, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Left eye isolate — down-right (optional diagonal)", side: "L" }],
  [cn3RightUp, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Right eye isolate — up-left (optional diagonal)", side: "R" }],
  [cn3RightDown, { pathway: "cn3", nerveName: CRANIAL_PATHWAY_NAMES.cn3, label: "Right eye isolate — down-left (optional diagonal)", side: "R" }],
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
  updated_at?: string;
}

const normalizeCorrections = (value: unknown): SavedCranialCorrection[] =>
  Array.isArray(value) ? (value as SavedCranialCorrection[]) : [];

const normalizePriority = (value: unknown): CranialPathwayKey | null =>
  value === "cn1" || value === "cn2" || value === "cn3" ? value : null;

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
    map[row.log_date] = {
      ...row,
      priority_pathway: normalizePriority(row.priority_pathway),
      corrections: normalizeCorrections(row.corrections),
    };
  });
  return map;
}

export async function saveCranialChallengeState(
  userId: string,
  logDate: string,
  patch: {
    priority_pathway?: CranialPathwayKey | null;
    corrections?: SavedCranialCorrection[];
  },
): Promise<CranialChallengeStateRow> {
  const { data, error } = await supabase
    .from("cranial_nerve_challenge_state")
    .upsert(
      {
        user_id: userId,
        log_date: logDate,
        ...patch,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,log_date" },
    )
    .select("*")
    .single();
  if (error) throw error;
  const row = data as any;
  return {
    ...row,
    priority_pathway: normalizePriority(row.priority_pathway),
    corrections: normalizeCorrections(row.corrections),
  };
}

export async function clearCranialLogFields(
  userId: string,
  logDate: string,
  fields: DailyStatusField[],
): Promise<CranialDailyLogRow> {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  fields.forEach((field) => {
    patch[field] = "C";
  });
  const { data, error } = await supabase
    .from("cranial_nerve_daily_logs")
    .update(patch)
    .eq("user_id", userId)
    .eq("log_date", logDate)
    .select("*")
    .single();
  if (error) throw error;
  return data as CranialDailyLogRow;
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
    `  Reflex point — Yintang: ${cranialStatusText(form.cn1_point)}`,
    `  Left nostril — smell stim: ${cranialStatusText(form.cn1_smell_l)}`,
    `  Right nostril — smell stim: ${cranialStatusText(form.cn1_smell_r)}`,
    "",
    "CN II — Optic",
    `  Left eye — BL2 reflex point: ${cranialStatusText(form.cn2_point_l)}`,
    ...LIGHT_DIRECTIONS.map(
      (direction) => `    Left eye — ${direction.label}: ${cranialStatusText(form[cn2LightField("l", direction.key)])}`,
    ),
    `  Right eye — BL2 reflex point: ${cranialStatusText(form.cn2_point_r)}`,
    ...LIGHT_DIRECTIONS.map(
      (direction) => `    Right eye — ${direction.label}: ${cranialStatusText(form[cn2LightField("r", direction.key)])}`,
    ),
    "",
    "CN III — Oculomotor",
    `  Left eye — eyelid reflex point: ${cranialStatusText(form.cn3_lid_l)}`,
    ...CN3_CORE_DIRECTIONS.map(
      (direction) => `    Left eye — ${direction.label}: ${cranialStatusText(form[cn3CoreField("l", direction.key)])}`,
    ),
    `    Left eye — optional diagonal up-right: ${cranialStatusText(form.cn3_l_up_right)}`,
    `    Left eye — optional diagonal down-right: ${cranialStatusText(form.cn3_l_down_right)}`,
    `  Right eye — eyelid reflex point: ${cranialStatusText(form.cn3_lid_r)}`,
    ...CN3_CORE_DIRECTIONS.map(
      (direction) => `    Right eye — ${direction.label}: ${cranialStatusText(form[cn3CoreField("r", direction.key)])}`,
    ),
    `    Right eye — optional diagonal up-left: ${cranialStatusText(form.cn3_r_up_left)}`,
    `    Right eye — optional diagonal down-left: ${cranialStatusText(form.cn3_r_down_left)}`,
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

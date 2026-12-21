import { supabase } from "@/integrations/supabase/client";

export type CnStatus = "C" | "I" | null;

export const STATUS_OPTIONS: { value: CnStatus; label: string; title: string }[] = [
  { value: null, label: "—", title: "Not tested" },
  { value: "C", label: "C", title: "Clear" },
  { value: "I", label: "I", title: "Inhibited" },
];

export const SYMPTOMS = [
  { code: "HA", label: "Headache" },
  { code: "LS", label: "Light sensitivity" },
  { code: "SC", label: "Smell change" },
  { code: "ES", label: "Eye strain" },
  { code: "DZ", label: "Dizziness" },
  { code: "BF", label: "Brain fog" },
  { code: "NJ", label: "Neck/jaw tension" },
] as const;

export type SymptomCode = (typeof SYMPTOMS)[number]["code"];

export const LIGHT_DIRECTIONS = [
  { key: "straight", label: "Straight on", short: "Str" },
  { key: "above", label: "From above", short: "Abv" },
  { key: "below", label: "From below", short: "Blw" },
  { key: "lateral", label: "Lateral side", short: "Lat" },
  { key: "medial", label: "Medial side", short: "Med" },
] as const;

export type LightDirectionKey = (typeof LIGHT_DIRECTIONS)[number]["key"];

export const CN3_CORE_DIRECTIONS = [
  { key: "medial", label: "Bridge / medial", short: "M" },
  { key: "up", label: "Up", short: "U" },
  { key: "down", label: "Down", short: "D" },
  { key: "lid", label: "Open eyelid slowly", short: "Lid" },
] as const;

export type Cn3CoreKey = (typeof CN3_CORE_DIRECTIONS)[number]["key"];

export const DAILY_STATUS_FIELDS = [
  "cn1_stem",
  "cn1_point",
  "cn1_smell_l",
  "cn1_smell_r",
  "cn2_stem",
  "cn2_point_l",
  "cn2_point_r",
  "cn2_light_l_straight",
  "cn2_light_l_above",
  "cn2_light_l_below",
  "cn2_light_l_lateral",
  "cn2_light_l_medial",
  "cn2_light_r_straight",
  "cn2_light_r_above",
  "cn2_light_r_below",
  "cn2_light_r_lateral",
  "cn2_light_r_medial",
  "cn3_stem",
  "cn3_lid_l",
  "cn3_lid_r",
  "cn3_l_medial",
  "cn3_l_up",
  "cn3_l_down",
  "cn3_l_lid",
  "cn3_l_up_right",
  "cn3_l_down_right",
  "cn3_r_medial",
  "cn3_r_up",
  "cn3_r_down",
  "cn3_r_lid",
  "cn3_r_up_left",
  "cn3_r_down_left",
] as const;

export type DailyStatusField = (typeof DAILY_STATUS_FIELDS)[number];

export type DailyLogForm = {
  log_date: string;
  baseline_im: boolean;
  sleep_hours: number | null;
  screen_hours: number | null;
  stress: number | null;
  symptoms: SymptomCode[];
  notes: string;
} & Record<DailyStatusField, CnStatus>;

export type CranialDailyLogRow = DailyLogForm & {
  id: string;
  user_id: string;
  created_at?: string;
  updated_at?: string;
};

export const cn2LightField = (side: "l" | "r", direction: LightDirectionKey): DailyStatusField =>
  `cn2_light_${side}_${direction}` as DailyStatusField;

export const cn3CoreField = (side: "l" | "r", direction: Cn3CoreKey): DailyStatusField =>
  `cn3_${side}_${direction}` as DailyStatusField;

export const cn3DiagonalFields = (side: "l" | "r"): [DailyStatusField, DailyStatusField] =>
  side === "l"
    ? ["cn3_l_up_right", "cn3_l_down_right"]
    : ["cn3_r_up_left", "cn3_r_down_left"];

export const emptyDailyLog = (date: string): DailyLogForm => {
  const statuses = Object.fromEntries(
    DAILY_STATUS_FIELDS.map((field) => [field, null]),
  ) as Record<DailyStatusField, CnStatus>;
  return {
    log_date: date,
    baseline_im: false,
    ...statuses,
    sleep_hours: null,
    screen_hours: null,
    stress: null,
    symptoms: [],
    notes: "",
  };
};

const normalizeStatus = (value: unknown): CnStatus =>
  value === "C" || value === "I" ? value : null;

const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const rowToDailyForm = (row: Partial<CranialDailyLogRow>): DailyLogForm => {
  const base = emptyDailyLog(row.log_date || "");
  DAILY_STATUS_FIELDS.forEach((field) => {
    base[field] = normalizeStatus(row[field]);
  });
  return {
    ...base,
    baseline_im: Boolean(row.baseline_im),
    sleep_hours: toNumberOrNull(row.sleep_hours),
    screen_hours: toNumberOrNull(row.screen_hours),
    stress: toNumberOrNull(row.stress),
    symptoms: Array.isArray(row.symptoms) ? (row.symptoms as SymptomCode[]) : [],
    notes: row.notes ?? "",
  };
};

export type WeeklyReviewForm = {
  week_number: number;
  most_frequent_flag: string;
  cn3_direction_pattern: string;
  context_link: string;
  confidence: number | null;
  what_noticed: string;
  correction_notes: string;
};

export type CranialWeeklyReviewRow = WeeklyReviewForm & {
  id: string;
  user_id: string;
  created_at?: string;
  updated_at?: string;
};

export const emptyWeeklyReview = (week: number): WeeklyReviewForm => ({
  week_number: week,
  most_frequent_flag: "",
  cn3_direction_pattern: "",
  context_link: "",
  confidence: null,
  what_noticed: "",
  correction_notes: "",
});

export const rowToWeeklyReview = (row: Partial<CranialWeeklyReviewRow>): WeeklyReviewForm => ({
  week_number: row.week_number ?? 1,
  most_frequent_flag: row.most_frequent_flag ?? "",
  cn3_direction_pattern: row.cn3_direction_pattern ?? "",
  context_link: row.context_link ?? "",
  confidence: toNumberOrNull(row.confidence),
  what_noticed: row.what_noticed ?? "",
  correction_notes: row.correction_notes ?? "",
});

export async function fetchCranialChallengeLogs(userId: string): Promise<CranialDailyLogRow[]> {
  const { data, error } = await supabase
    .from("cranial_nerve_daily_logs")
    .select("*")
    .eq("user_id", userId)
    .order("log_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CranialDailyLogRow[];
}

export async function fetchCranialChallengeReviews(userId: string): Promise<CranialWeeklyReviewRow[]> {
  const { data, error } = await supabase
    .from("cranial_nerve_challenge_reviews")
    .select("*")
    .eq("user_id", userId)
    .order("week_number", { ascending: true });
  if (error) throw error;
  return (data ?? []) as CranialWeeklyReviewRow[];
}

export async function saveCranialDailyLog(userId: string, form: DailyLogForm): Promise<CranialDailyLogRow> {
  const { data, error } = await supabase
    .from("cranial_nerve_daily_logs")
    .upsert(
      {
        ...form,
        user_id: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,log_date" },
    )
    .select("*")
    .single();
  if (error) throw error;
  return data as CranialDailyLogRow;
}

export async function deleteCranialDailyLog(id: string): Promise<void> {
  const { error } = await supabase.from("cranial_nerve_daily_logs").delete().eq("id", id);
  if (error) throw error;
}

export async function saveCranialWeeklyReview(userId: string, form: WeeklyReviewForm): Promise<CranialWeeklyReviewRow> {
  const { data, error } = await supabase
    .from("cranial_nerve_challenge_reviews")
    .upsert(
      {
        ...form,
        user_id: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,week_number" },
    )
    .select("*")
    .single();
  if (error) throw error;
  return data as CranialWeeklyReviewRow;
}

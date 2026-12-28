import { CORRECTION_PROCESSES } from "@/data/correction-processes";
import { ALL_PATHWAYS } from "@/data/pathway-logic-data";

// Names that are correction *processes*, not assessment findings. They can be
// selected inside the correction wizard, but must never be a priority pathway
// or offered as a "finding to correct".
const CORRECTION_PROCESS_NAMES = Array.from(
  new Set([
    ...CORRECTION_PROCESSES.map((p) => p.title),
    ...ALL_PATHWAYS.map((p) => p.label),
    ...ALL_PATHWAYS.map((p) => p.label.split(" (")[0]),
  ]),
).map((name) => name.toLowerCase());

/** True for process labels such as "Mechanoreceptor (Unconscious)" or "Emotional (Pulse Point)". */
export const isCorrectionProcessName = (name: string): boolean => {
  const n = name.toLowerCase();
  return CORRECTION_PROCESS_NAMES.some((p) => n === p || n.startsWith(`${p} (`));
};

/**
 * The priority pathway is saved as a human label —
 * `"Right Ankle (R) — Inhibited · Muscles"` — while the correction dropdown is
 * keyed by the plain finding name (`"Right Ankle (R)"`). Recover that name so a
 * pathway chosen in Align is actually selectable (and preselected) in Correct.
 * Correction processes are never findings, so they return null.
 */
export const findingNameFromPathway = (pathway?: string | null): string | null => {
  if (!pathway || pathway === "CUSTOM") return null;
  const withoutCategory = pathway.split(" · ")[0];
  const withoutStatus = withoutCategory.split(" — ")[0].trim();
  if (!withoutStatus || isCorrectionProcessName(withoutStatus)) return null;
  return withoutStatus;
};

/**
 * A stored priority pathway must name a finding. Older sessions could save a
 * correction process (e.g. "Mechanoreceptor (Unconscious)") there; treat those
 * as unset instead of displaying a process as the pathway.
 */
export const priorityPathwayValue = (pathway?: unknown): string => {
  if (typeof pathway !== "string") return "";
  const value = pathway.trim();
  if (!value) return "";
  if (value === "CUSTOM") return value;
  return findingNameFromPathway(value) ? value : "";
};

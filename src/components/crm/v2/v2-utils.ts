import { CATEGORY_LABELS } from "./categoryConstants";
import { safeParse } from "@/utils/safe-json";
import { splitCranialNervePattern } from "@/lib/cranial-stim-findings";

export const INHIBITED_STATUSES = ["Inhibited", "Inhibition", "Hypertonic", "Hypotonic"] as const;

export const isInhibitedStatus = (status: string): boolean =>
  (INHIBITED_STATUSES as readonly string[]).includes(status);

/** Only these categories contain actual assessment findings that need correcting.
 *  "mechanoreceptor" and similar keys are correction processes, not findings. */
export const FINDING_CATEGORIES = ["muscles", "primitiveReflexes", "cranialNerves", "brainZones"];

export const isFindingCategory = (catKey: string): boolean =>
  FINDING_CATEGORIES.includes(catKey);

export const parseSideFromName = (fullName: string): { baseName: string; side?: "L" | "R" } => {
  const sideMatch = fullName.match(/\(([LR])\)$/);
  return {
    baseName: fullName.replace(/ \([LR]\)$/, "").trim(),
    side: sideMatch ? (sideMatch[1] as "L" | "R") : undefined,
  };
};

export const priorityKey = (catKey: string, fullName: string): string => `${catKey}|${fullName}`;

/** Legacy key written by the old `itemPriorityKey()` helper. */
export const legacyPriorityKey = (catKey: string, fullName: string): string =>
  `priority:${catKey}:${fullName}`;

export const stimPriorityKey = (stimKey: string): string => `stim|${stimKey}`;

export type FindingPriority = "priority" | "primary";

/** Old data used several spellings for the same two priority tiers. */
export const normalizeFindingPriority = (value: unknown): FindingPriority | null => {
  if (value === "primary" || value === "primary_priority" || value === "primary priority") return "primary";
  if (value === "priority") return "priority";
  return null;
};

/** Read a finding's tier from either the current key or legacy key formats. */
export const getFindingPriority = (
  priorities: Record<string, string | undefined>,
  catKey: string,
  fullName: string,
): FindingPriority | null => {
  const current = normalizeFindingPriority(priorities[priorityKey(catKey, fullName)]);
  if (current) return current;
  const legacy = normalizeFindingPriority(priorities[legacyPriorityKey(catKey, fullName)]);
  if (legacy) return legacy;
  if (catKey === "primitiveReflexes") {
    const legacyReflex = normalizeFindingPriority(priorities[`reflex:${fullName}`]);
    if (legacyReflex) return legacyReflex;
  }
  return null;
};

export const findingLabel = (catKey: string, baseName: string, side?: "L" | "R", status?: string): string => {
  const sidePart = side ? ` (${side})` : "";
  const statusPart = status ? ` — ${status}` : "";
  const categoryPart = CATEGORY_LABELS[catKey] ? ` · ${CATEGORY_LABELS[catKey]}` : "";
  return `${baseName}${sidePart}${statusPart}${categoryPart}`;
};

export interface PatternFinding {
  catKey: string;
  fullName: string;
  baseName: string;
  status: string;
  side?: "L" | "R";
  /** Backwards-compatible boolean: true for both priority tiers. */
  priority: boolean;
  priorityLevel: FindingPriority | null;
}

export const parsePattern = (raw: string | object | null | undefined): Record<string, Record<string, string>> => {
  if (!raw) return {};
  if (typeof raw === "string") return safeParse<Record<string, Record<string, string>>>(raw, {});
  return raw as Record<string, Record<string, string>>;
};

export const getInhibitedFindings = (raw: string | object | null | undefined): PatternFinding[] => {
  const pattern = parsePattern(raw);
  const priorities = pattern.priorities || {};
  const items: PatternFinding[] = [];

  Object.entries(pattern).forEach(([catKey, categoryItems]) => {
    if (catKey === "priorities") return;
    // Only standard assessment categories contain findings to correct.
    // "mechanoreceptor" and similar keys are correction processes, not findings.
    if (!isFindingCategory(catKey)) return;
    // A checked stim implies its nerve is dysfunctional, but the stim is not a
    // pathway. Split first so the parent nerve is the only finding/route shown.
    const nerveEntries = catKey === "cranialNerves"
      ? Object.entries(splitCranialNervePattern(categoryItems).findings)
      : Object.entries(categoryItems || {});
    nerveEntries.forEach(([fullName, status]) => {
      if (!isInhibitedStatus(String(status))) return;
      const { baseName, side } = parseSideFromName(fullName);
      const priorityLevel = getFindingPriority(priorities, catKey, fullName);
      items.push({
        catKey,
        fullName,
        baseName,
        status: String(status),
        side,
        priority: priorityLevel !== null,
        priorityLevel,
      });
    });
  });

  return items;
};

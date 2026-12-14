import { describe, it, expect } from "vitest";
import {
  collectCorrectionRecords,
  correctionSummary,
  upsertQuickCorrectionRecord,
} from "@/lib/corrections";
import type { ItemCorrection } from "@/components/crm/reflex-corrections/types";

const CATEGORY = "primitiveReflexes";
const NAME = "Moro Reflex";

const planned: ItemCorrection = {
  id: "plan-1",
  pathway: "cortical",
  direction: "efferent",
  holding: false,
  applied: false,
  details: {
    zone1: { category: "Cortical", name: "Pre-Frontal Cortex", side: "R" },
    zone2: { category: "Subcortical", name: "Limbic System", side: "L" },
    method: "3 min",
    correctionTimerMinutes: 3,
    correctionTimerRemainingSeconds: 180,
    correctionTimerCompleted: false,
  },
  createdAt: "2026-12-15T00:00:00.000Z",
  updatedAt: "2026-12-15T00:00:00.000Z",
};

const save = (appointment: { priority_pattern?: string | null; metadata?: string | null }, correction: ItemCorrection) =>
  upsertQuickCorrectionRecord({ appointment, category: CATEGORY, name: NAME, correction });

describe("planned corrections", () => {
  it("saves a plan without marking it applied or clear", () => {
    const next = save({ priority_pattern: "{}", metadata: "{}" }, planned);
    const { pattern, metadata } = next;

    const stored = pattern.itemCorrections[`${CATEGORY}:${NAME}`][0];
    expect(stored.applied).toBe(false);
    expect(stored.holding).toBe(false);
    expect(stored.details.zone1).toEqual({ category: "Cortical", name: "Pre-Frontal Cortex", side: "R" });
    expect(stored.details.zone2).toEqual({ category: "Subcortical", name: "Limbic System", side: "L" });

    expect(metadata.corrections[0].status).toBe("planned");
    expect(metadata.corrections[0].applied).toBe(false);
    expect(metadata.protocol_logs["quick:plan-1"].status).toBe("planned");

    const [record] = collectCorrectionRecords({ priority_pattern: JSON.stringify(next.pattern), metadata: JSON.stringify(next.metadata) });
    expect(record.status).toBe("planned");
    expect(record.applied).toBe(false);
    expect(record.holding).toBe(false);
    expect(correctionSummary(record)).toContain("Planned");
  });

  it("promotes a plan to applied and clear when applied", () => {
    const first = save({ priority_pattern: "{}", metadata: "{}" }, planned);
    const second = save(
      { priority_pattern: JSON.stringify(first.pattern), metadata: JSON.stringify(first.metadata) },
      { ...planned, applied: true, holding: true, updatedAt: "2026-12-15T00:05:00.000Z" },
    );
    expect(second.metadata.corrections[0].status).toBe("clear");
    expect(second.metadata.protocol_logs["quick:plan-1"].status).toBe("clear");

    const [record] = collectCorrectionRecords({ priority_pattern: JSON.stringify(second.pattern), metadata: JSON.stringify(second.metadata) });
    expect(record.status).toBe("clear");
    expect(record.applied).toBe(true);
    expect(record.holding).toBe(true);
    expect(correctionSummary(record)).not.toContain("Planned");
  });

  it("keeps applied-but-not-clear distinct from planned", () => {
    const first = save({ priority_pattern: "{}", metadata: "{}" }, planned);
    const second = save(
      { priority_pattern: JSON.stringify(first.pattern), metadata: JSON.stringify(first.metadata) },
      { ...planned, applied: true, holding: false, updatedAt: "2026-12-15T00:05:00.000Z" },
    );
    const [record] = collectCorrectionRecords({ priority_pattern: JSON.stringify(second.pattern), metadata: JSON.stringify(second.metadata) });
    expect(record.status).toBe("pending");
    expect(record.applied).toBe(true);
    expect(record.holding).toBe(false);
    expect(correctionSummary(record)).not.toContain("Planned");
  });
});

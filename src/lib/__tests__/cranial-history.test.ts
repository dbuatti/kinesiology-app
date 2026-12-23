import { describe, it, expect } from "vitest";
import {
  cranialLogToPriorityPattern,
  cranialLogsToHistoryAppointments,
} from "@/lib/cranial-corrections";
import { emptyDailyLog } from "@/lib/cranial-challenge";
import { processNeurologicalHistory } from "@/utils/neurological-history";

describe("cranial challenge daily log history", () => {
  it("maps daily log findings to nerve findings for progress history", () => {
    const log = {
      ...emptyDailyLog("2026-12-22"),
      cn1_point: "I" as const,
      cn1_smell_l: "I" as const,
      cn1_smell_r: "I" as const,
      cn2_point_l: "C" as const,
      cn2_point_r: "I" as const,
      cn2_light_r_above: "I" as const,
      cn3_lid_l: "I" as const,
      cn3_lid_r: "I" as const,
      cn3_l_up: "I" as const,
    };
    const pattern = JSON.parse(cranialLogToPriorityPattern(log));
    expect(pattern.cranialNerves["CN I: Olfactory (L)"]).toBe("Inhibited");
    expect(pattern.cranialNerves["CN I: Olfactory (R)"]).toBe("Inhibited");
    expect(pattern.cranialNerves["CN II: Optic (L)"]).toBe("Clear");
    expect(pattern.cranialNerves["CN II: Optic (R)"]).toBe("Inhibited");
    expect(pattern.cranialNerves["CN III: Oculomotor (L)"]).toBe("Inhibited");
  });

  it("resolves a nerve when its inhibited fields are cleared after correction", () => {
    const log = {
      ...emptyDailyLog("2026-12-22"),
      cn1_point: "I" as const,
      cn1_smell_l: "I" as const,
      cn1_smell_r: "I" as const,
    };
    const pattern = JSON.parse(
      cranialLogToPriorityPattern(log, ["cn1_point", "cn1_smell_l", "cn1_smell_r"]),
    );
    expect(pattern.cranialNerves["CN I: Olfactory (L)"]).toBe("Clear");
    expect(pattern.cranialNerves["CN I: Olfactory (R)"]).toBe("Clear");
  });

  it("feeds daily logs into neurological history alongside appointments", () => {
    const log = {
      ...emptyDailyLog("2026-12-22"),
      cn2_point_r: "I" as const,
      cn2_light_r_above: "I" as const,
    };
    const apps = cranialLogsToHistoryAppointments([{ ...log, id: "x", user_id: "u" }]);
    const findings = processNeurologicalHistory(apps);
    expect(findings.map((f) => f.name)).toContain("CN II: Optic (R)");
    expect(findings.find((f) => f.name === "CN II: Optic (R)")?.history[0].status).toBe("Inhibited");
  });
});

describe("cranial challenge priority tiers", () => {
  it("keeps one primary priority and demotes the previous primary to priority", async () => {
    const { setCranialPriorityTier } = await import("@/lib/cranial-corrections");
    const first = setCranialPriorityTier({ cn1: "priority" }, "cn2", "primary");
    expect(first).toEqual({ cn1: "priority", cn2: "primary" });
    const second = setCranialPriorityTier(first, "cn3", "primary");
    expect(second).toEqual({ cn1: "priority", cn2: "priority", cn3: "primary" });
    const cleared = setCranialPriorityTier(second, "cn3", null);
    expect(cleared).toEqual({ cn1: "priority", cn2: "priority" });
  });
});

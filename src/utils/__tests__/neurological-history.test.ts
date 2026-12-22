import { describe, it, expect } from "vitest";
import { processNeurologicalHistory } from "@/utils/neurological-history";

describe("processNeurologicalHistory", () => {
  it("skips correction bookkeeping and stim rows when reading priority patterns", () => {
    const appointments = [
      {
        id: "a1",
        date: "2026-12-22T10:00:00Z",
        priority_pattern: JSON.stringify({
          correction_model_version: 2,
          priorities: { "priority:cranialNerves:CN II: Optic (R)": "priority" },
          itemCorrections: {
            "cranialNerves:CN II: Optic (R)": [
              { id: "c1", pathway: "mechanoreceptor", direction: "afferent", holding: false, createdAt: "2026-12-22T10:00:00Z", updatedAt: "2026-12-22T10:00:00Z" },
            ],
          },
          cranialNerves: {
            "CN II: Optic (R)": "Inhibited",
            "CN II: Optic — From above (R)": "Inhibited",
          },
        }),
      },
    ];

    const findings = processNeurologicalHistory(appointments);
    expect(findings).toHaveLength(1);
    expect(findings[0].name).toBe("CN II: Optic (R)");
    expect(findings[0].history[0].status).toBe("Inhibited");
  });
});

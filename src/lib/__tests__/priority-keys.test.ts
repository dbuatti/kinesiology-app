import { describe, it, expect } from "vitest";
import { getFindingPriority, getInhibitedFindings } from "@/components/crm/v2/v2-utils";

describe("finding priority keys", () => {
  it("reads the current category|finding key", () => {
    expect(getFindingPriority({ "muscles|Psoas (R)": "primary" }, "muscles", "Psoas (R)")).toBe("primary");
  });

  it("reads legacy priority:category:finding and reflex: keys", () => {
    expect(getFindingPriority({ "priority:muscles:Psoas (R)": "priority" }, "muscles", "Psoas (R)")).toBe("priority");
    expect(getFindingPriority({ "reflex:Moro Reflex": "primary" }, "primitiveReflexes", "Moro Reflex")).toBe("primary");
  });

  it("surfaces priorities on inhibited findings regardless of stored key format", () => {
    const pattern = JSON.stringify({
      muscles: { "Psoas (R)": "Inhibited" },
      priorities: { "priority:muscles:Psoas (R)": "primary" },
    });
    const findings = getInhibitedFindings(pattern);
    expect(findings[0].priorityLevel).toBe("primary");
  });
});

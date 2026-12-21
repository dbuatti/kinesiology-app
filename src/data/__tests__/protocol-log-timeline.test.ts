import { describe, it, expect } from "vitest";
import { resolveTimelineDetail, summariseValues } from "@/data/protocol-log";

describe("resolveTimelineDetail", () => {
  it("resolves age and month after the birth month in the same year", () => {
    const r = resolveTimelineDetail("7 yrs, June", "1982-05-25");
    expect(r?.label).toBe("June 1989");
    expect(r?.year).toBe(1989);
  });

  it("rolls a month before the birth month into the next year", () => {
    const r = resolveTimelineDetail("7 yrs, March", "1982-05-25");
    expect(r?.label).toBe("March 1990");
    expect(r?.year).toBe(1990);
  });

  it("works with year only", () => {
    expect(resolveTimelineDetail("7 yrs", "1982-05-25")?.label).toBe("1989");
    expect(resolveTimelineDetail("7", new Date(1982, 4, 25))?.label).toBe("1989");
  });

  it("ignores month-labelled numbers and returns null without a DOB", () => {
    expect(resolveTimelineDetail("7 yrs 4 months", "1982-05-25")?.age).toBe(7);
    expect(resolveTimelineDetail("7 yrs, March", null)).toBeNull();
    expect(resolveTimelineDetail("March", "1982-05-25")).toBeNull();
  });
});

describe("summariseValues timeline resolution", () => {
  it("appends the resolved date to the summary only when a DOB is present", () => {
    const values = { timeline: "Historic", timelineDetail: "7 yrs, March" };
    expect(summariseValues("emotional", values, { clientBorn: "1982-05-25" })).toContain(
      "7 yrs, March (March 1990)"
    );
    expect(summariseValues("emotional", values)).toContain("7 yrs, March");
  });

  it("does not duplicate a year already typed into the detail", () => {
    const values = { timelineDetail: "7 yrs, March 1990" };
    expect(summariseValues("emotional", values, { clientBorn: "1982-05-25" })).toContain(
      "7 yrs, March 1990"
    );
    expect(summariseValues("emotional", values, { clientBorn: "1982-05-25" })).not.toContain(
      "7 yrs, March 1990 (March 1990)"
    );
  });
});

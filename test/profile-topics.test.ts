import { describe, expect, it } from "vitest";
import { isStudyProfileTopic, revisionTopics } from "../src/core/profile-topics";

describe("study profile topic filtering", () => {
  it("keeps revision labels in priority order without coercing malformed profile data", () => {
    expect(revisionTopics(null)).toEqual([]);
    expect(revisionTopics([false, 42, ["Nested"], {}, "Hello!", "a".repeat(101), "line\nbreak", "<b>Polity</b>", "  मौलिक अधिकार ", "Vitamin D & Calcium"]))
      .toEqual(["मौलिक अधिकार", "Vitamin D & Calcium"]);
  });

  it("excludes generic and conversational labels", () => {
    for (const topic of ["", "General SSC doubt", "Greeting", "Greetings", "Hello", "Welcome", "Thanks", "Small talk"]) {
      expect(isStudyProfileTopic(topic)).toBe(false);
    }
  });

  it("keeps actual academic topics", () => {
    expect(isStudyProfileTopic("Sunlight & Vitamin D Synthesis")).toBe(true);
    expect(isStudyProfileTopic("Fundamental Rights and Sources of Constitution")).toBe(true);
    expect(isStudyProfileTopic("Hi-tech Industry")).toBe(true);
    expect(isStudyProfileTopic("General   SSC doubt")).toBe(false);
  });
});

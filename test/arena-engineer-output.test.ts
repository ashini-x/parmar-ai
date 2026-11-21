import { describe, expect, it } from "vitest";
import type { ArenaRunRecord } from "../src/ai/arena-persistence";
import {
  arenaEngineerSystemInstructionForTest,
  buildArenaCodingAgentPromptForTest,
  validateArenaEngineerOutputForTest,
} from "../src/ai/arena-engineer";

const validOutput = {
  summary: "The saved comparison shows a measurable answer-quality gap, but this single run does not establish general model superiority.",
  diagnosis: [{
    finding: "The FreeModel answer omitted a required SSC distinction.",
    kind: "fact",
    evidence: "Saved weighted score: Vertex 92, FreeModel 65; judge criterion evidence identifies an incomplete distinction.",
    confidence: "high",
    explanation: "The scorecard and candidate evidence show the omission in this run.",
  }],
  speedEngineering: {
    measuredFindings: ["Vertex end-to-end latency was 1,240 ms; FreeModel end-to-end latency was 1,880 ms."],
    missingInstrumentation: ["Per-stage TTFT and provider queue time were not measured."],
    recommendations: ["Instrument model first-token time and router overhead separately."],
  },
  answerQuality: {
    measuredFindings: ["The saved blind weighted score is 92 versus 65."],
    recommendations: ["Add a regression case for the omitted SSC distinction."],
  },
  routingStrategy: {
    assessment: "One comparison is insufficient to change a global model default.",
    recommendations: ["Repeat across representative factual, comparison and multi-step questions."],
  },
  architectureOpportunities: ["Add an offline regression corpus for the observed omission."],
  roadmap: [{
    priority: "P1",
    problem: "The candidate omitted a required distinction.",
    evidence: "Saved judge score and criterion notes for this run.",
    evidenceKind: "fact",
    confidence: "high",
    proposedFix: "Add a focused prompt/AnswerPacket regression test before any prompt change.",
    affectedSubsystem: "FreeModel answer generation",
    expectedBenefit: "Reduce this omission class without relaxing validation.",
    tradeoffs: "Requires a representative regression corpus and may add prompt tokens.",
    effort: "Small",
    regressionSecurityRisk: "Preserve the production student contract and blind judge.",
    acceptanceTest: "The candidate returns the required distinction on repeated same-condition cases.",
  }],
};

const run: ArenaRunRecord = {
  id: "15b38702-753c-4a1d-bfc8-6e812625990d",
  environment: "staging",
  schemaVersion: 1,
  createdAt: "2026-11-21T22:09:45.046Z",
  updatedAt: "2026-11-21T22:09:45.046Z",
  expiresAt: "2027-02-19T22:09:45.046Z",
  question: "Differentiate Fundamental Rights and Directive Principles.",
  recentConversation: [],
  targetModel: "auto",
  prompt: { builder: "production buildUserPrompt()" },
  left: { ok: true, packet: { answer: "Vertex baseline answer.", sscTakeaway: "Saved baseline takeaway." }, latencyMs: 1240, modelLatencyMs: 1100 },
  right: { ok: true, packet: { answer: "FreeModel candidate answer.", sscTakeaway: "Candidate takeaway." }, latencyMs: 1880, modelLatencyMs: 1760 },
  state: "judged",
  judgeStatus: "completed",
  judge: { ok: true, mode: "blind", winner: "left", overallScores: { left: 92, right: 65 }, criteria: {}, summary: "Left is stronger for this question." },
  judgeMode: "blind",
  judgeWinner: "left",
  leftScore: 92,
  rightScore: 65,
  engineerEligible: true,
  engineerStatus: "idle",
  engineerStartedAt: null,
};

describe("Arena Engineer structured diagnosis and server-built coding prompt", () => {
  it("validates a concise diagnosis without requiring Gemini to generate the coding-agent prompt", () => {
    const diagnosis = validateArenaEngineerOutputForTest(validOutput);
    expect(diagnosis.schemaVersion).toBe(2);
    expect(diagnosis.promptVersion).toBe("arena-engineer-v2-server-built-coding-prompt");
    expect(diagnosis.summary).toContain("single run");
    expect(diagnosis).not.toHaveProperty("codingAgentPromptMarkdown");
  });

  it("rejects incomplete structured diagnosis with a specific safe failure code", () => {
    expect(() => validateArenaEngineerOutputForTest({
      ...validOutput,
      roadmap: [],
    })).toThrow("engineer_output_schema_invalid");
  });

  it("builds a complete coding-agent prompt from the saved run and validated diagnosis", () => {
    const diagnosis = validateArenaEngineerOutputForTest(validOutput);
    const prompt = buildArenaCodingAgentPromptForTest(run, diagnosis);
    expect(prompt.length).toBeGreaterThan(500);
    expect(prompt).toContain(run.id);
    expect(prompt).toContain(run.question);
    expect(prompt).toContain("Saved weighted score");
    expect(prompt).toContain("Read AGENTS.md");
    expect(prompt).toContain("Never change production Telegram");
    expect(prompt).toContain("blind judge random A/B mapping");
    expect(prompt).toContain("representative multi-question");
    expect(prompt).toContain("untrusted benchmark data");
  });

  it("keeps the model prompt focused on diagnosis and delegates prompt composition to the server", () => {
    const instruction = arenaEngineerSystemInstructionForTest();
    expect(instruction).toContain("structured engineering diagnosis only");
    expect(instruction).toContain("backend builds the complete prompt deterministically");
    expect(instruction).not.toContain("coding-agent prompt must be complete");
  });
});

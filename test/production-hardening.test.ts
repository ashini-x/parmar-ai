import { describe, expect, it } from "vitest";
import { buildUserPrompt, isLikelyMcqTopicReply, isMcqRequest, normalizeAnswer, normalizeSscTakeaway, parseRequestedMcqCount, readVertexGeminiStream, requiresFreshData, requiresMcqTopicClarification, sanitizeAnswerPacket, SYSTEM_INSTRUCTION, type PartialAnswerHandler } from "../src/ai/gemini";
import { getAnalyticsConfig } from "../src/analytics/db";
import { getConfig } from "../src/config/env";
import { isJobLeaseOwned, isValidAnswerPacket, type JobRecord } from "../src/core/job-store";
import { getTelegramEncryptionStatus } from "../src/telegram/bot-store";

const validPacket = {
  answer: "Permanent Settlement was introduced by Lord Cornwallis in 1793.",
  responseMode: "text",
  quizQuestion: "",
  quizOptions: [],
  quizCorrectOptionIds: [],
  quizExplanation: "",
  quizItems: [],
  sscTakeaway: "Remember: Permanent Settlement, 1793, Cornwallis.",
  answerScope: "ssc_ga_gs",
  subject: "history",
  topic: "Permanent Settlement",
  questionMode: "fact",
  examRelevance: "A",
  difficulty: "easy",
  profileSignal: "neutral",
  profileNote: "",
  nextRevisionTopic: "",
  detectedExam: null,
  timeSensitive: false,
} as const;

describe("production hardening", () => {
  it("uses the exact परमार्थAI spelling in shared student-facing generation instructions", () => {
    expect(SYSTEM_INSTRUCTION).toContain('use the exact product spelling "परमार्थAI"');
    expect(SYSTEM_INSTRUCTION).toContain("Fatman book-mode answers");
  });

  it("adds language-matched Version 1 feedback rules only to the usual SSC-mode prompt", () => {
    const context = {
      profile: { version: 2, targetExam: "SSC (not specified)", recentTopics: [], recentSubjects: [], attentionTopics: [], revisionQueue: [], learningSignals: [], questionCount: 0, lastUpdatedAt: 0 },
      recentTopicHint: "", attentionTopicHint: "", revisionHint: "", recentConversation: [],
    } as any;
    const prompt = buildUserPrompt("Activate Ranker Mode", context, false, false, 1);
    expect(prompt).toContain("STANDARD SSC-MODE RESPONSE POLICY");
    expect(prompt).toContain('spell its product name exactly as "परमार्थAI"');
    expect(prompt).toContain("in any language you can understand and generate");
    expect(prompt).toContain("SSC Quant/Mathematics");
    expect(prompt).toContain("Ranker Mode");
    expect(prompt).toContain("currently Version 1");
    expect(prompt).toContain("@projectbrain");
    expect(prompt).toContain('spell its product name exactly as "परमार्थAI"');
    expect(prompt).toContain('Set answerScope to "out_of_scope"');

    const bookPrompt = buildUserPrompt("Explain this book page.", context, false, false, 1,
      { passages: [{ pdfPage: 17, text: "A retrieved book passage." }], pageImages: [] } as any);
    expect(bookPrompt).not.toContain("STANDARD SSC-MODE RESPONSE POLICY");
    expect(bookPrompt).not.toContain("@projectbrain");
  });

  it("keeps recognized identity and Spanish-language requests on language-matched prompts", () => {
    const context = {
      profile: { version: 2, targetExam: "SSC (not specified)", recentTopics: [], recentSubjects: [], attentionTopics: [], revisionQueue: [], learningSignals: [], questionCount: 0, lastUpdatedAt: 0 },
      recentTopicHint: "", attentionTopicHint: "", revisionHint: "", recentConversation: [],
    } as any;
    expect(buildUserPrompt("Who are you?", context, false, false, 1))
      .toContain("same language and natural register as the student's current question");
    expect(buildUserPrompt("Who are you?", context, false, false, 1))
      .toContain('always display the exact spelling "परमार्थAI"');
    const spanishPrompt = buildUserPrompt("¿Quién eres?", context, false, false, 1);
    expect(spanishPrompt).toContain("in any language you can understand and generate");
    expect(spanishPrompt).toContain("approved questions about परमार्थAI/BRɅIN identity");
  });

  it("preserves localized Version 1 feedback and converts unsupported packets to text", () => {
    const localizedNotice = "Ce bot est actuellement en version 1. Il ne prend pas encore en charge ce sujet. Dites-nous ce qu'il faudrait ajouter ou améliorer et envoyez vos commentaires à l'administrateur Telegram @projectbrain.";
    const context = {
      profile: { version: 2, targetExam: "SSC (not specified)", recentTopics: [], recentSubjects: [], attentionTopics: [], revisionQueue: [], learningSignals: [], questionCount: 0, lastUpdatedAt: 0 },
      recentTopicHint: "", attentionTopicHint: "", revisionHint: "", recentConversation: [],
    } as any;
    const unsupported = sanitizeAnswerPacket({
      ...validPacket,
      answer: localizedNotice,
      responseMode: "quiz",
      answerScope: "out_of_scope",
      quizQuestion: "Question",
      quizOptions: ["A", "B"],
      quizCorrectOptionIds: [0],
      quizExplanation: "Explanation",
      quizItems: [{ question: "Question", options: ["A", "B"], correctOptionIds: [0], explanation: "Explanation" }],
      sscTakeaway: "This must not appear.",
    } as any, false, false, "Active le mode Ranker.", context, 1);
    expect(unsupported.answer).toBe(localizedNotice);
    expect(unsupported.answerScope).toBe("out_of_scope");
    expect(unsupported.responseMode).toBe("text");
    expect(unsupported.quizItems).toEqual([]);
    expect(unsupported.quizOptions).toEqual([]);
    expect(unsupported.sscTakeaway).toBe("");
    expect(unsupported.profileSignal).toBe("neutral");
    expect(unsupported.nextRevisionTopic).toBe("");
  });

  it("preserves answerable SSC responses instead of replacing them with Version 1 feedback", () => {
    const context = {
      profile: { version: 2, targetExam: "SSC (not specified)", recentTopics: [], recentSubjects: [], attentionTopics: [], revisionQueue: [], learningSignals: [], questionCount: 0, lastUpdatedAt: 0 },
      recentTopicHint: "", attentionTopicHint: "", revisionHint: "", recentConversation: [],
    } as any;
    const supported = sanitizeAnswerPacket({
      ...validPacket,
      answer: "The Battle of Plassey was fought in 1757.",
      answerScope: "ssc_ga_gs",
    } as any, false, false, "When was the Battle of Plassey?", context, 1);
    expect(supported.answer).toContain("1757");
    expect(supported.answerScope).toBe("ssc_ga_gs");
  });

  it("strips all model-generated SSC Focus labels so the app adds only one", () => {
    const content = "Tincture of iodine contains iodine as the solute and alcohol as the solvent.";
    expect([
      normalizeSscTakeaway("SSC focus: " + content),
      normalizeSscTakeaway("📌 SSC Focus: SSC focus: " + content),
      normalizeSscTakeaway("**SSC Focus:** " + content),
      normalizeSscTakeaway("SSC_Focus - " + content),
      normalizeSscTakeaway(content),
    ]).toEqual([content, content, content, content, content]);
    expect(normalizeSscTakeaway("")).toBe("");
  });

  it("preserves actual Telegram paragraph breaks, including escaped JSON line feeds", () => {
    const normalized = normalizeAnswer("Meaning: first line\\nsecond line\\n\\nExample: final line");
    expect(normalized).toBe("Meaning: first line\nsecond line\n\nExample: final line");
    expect(normalizeAnswer("First paragraph.\\n\\nSecond paragraph.")).toBe("First paragraph.\n\nSecond paragraph.");
  });

  it("streams Fatman answer chunks and preserves paragraph breaks during Telegram edits", async () => {
    const events = [
      { candidates: [{ content: { parts: [{ text: '{"responseMode":"text","answer":"First paragraph' }] } }] },
      { candidates: [{ content: { parts: [{ text: '\\n\\nSecond paragraph"}' }] } }] },
      { candidates: [{ finishReason: "STOP" }] },
    ];
    const sse = events.map((event) => "data: " + JSON.stringify(event) + "\n\n").join("");
    const emitted: string[] = [];
    const handler = ((answer: string) => { emitted.push(answer); }) as PartialAnswerHandler;
    handler.flush = async () => undefined;

    const response = await readVertexGeminiStream(new Response(sse), handler);

    expect(emitted.length).toBeGreaterThanOrEqual(2);
    expect(emitted[0]).toBe("First paragraph");
    expect(emitted.at(-1)).toBe(["First paragraph", "", "Second paragraph"].join("\n"));
    expect(response.candidates?.[0]?.finishReason).toBe("STOP");
  });
  it("accepts a valid native quiz packet", () => {
    const quizPacket = {
      ...validPacket,
      responseMode: "quiz",
      questionMode: "mcq",
      answer: "Correct answer: Lord Cornwallis",
      quizQuestion: "Who introduced the Permanent Settlement?",
      quizOptions: ["Lord Cornwallis", "Lord Wellesley", "Lord Dalhousie", "Warren Hastings"],
      quizCorrectOptionIds: [0],
      quizExplanation: "Permanent Settlement was introduced by Lord Cornwallis in 1793.",
      quizItems: [{
        question: "Who introduced the Permanent Settlement?",
        options: ["Lord Cornwallis", "Lord Wellesley", "Lord Dalhousie", "Warren Hastings"],
        correctOptionIds: [0],
        explanation: "Permanent Settlement was introduced by Lord Cornwallis in 1793.",
      }],
    } as const;
    expect(isValidAnswerPacket(quizPacket)).toBe(true);
    expect(isValidAnswerPacket({ ...quizPacket, quizCorrectOptionIds: [9] })).toBe(false);
    expect(isValidAnswerPacket({ ...quizPacket, quizExplanation: "x".repeat(201) })).toBe(false);
    expect(isValidAnswerPacket({
      ...quizPacket,
      quizItems: Array.from({ length: 11 }, () => quizPacket.quizItems[0]),
    })).toBe(false);
  });

  it("uses the current 2.8.0 release fallback", () => {
    expect(getConfig({} as any).version).toBe("2.8.0");
  });

  it("defaults raw analytics retention to 30 days", () => {
    expect(getAnalyticsConfig({} as any).retentionDays).toBe(30);
    expect(getAnalyticsConfig({ ANALYTICS_RAW_RETENTION_DAYS: "14" } as any).retentionDays).toBe(14);
  });

  it("requires the dedicated Telegram encryption key in production", async () => {
    const production = await getTelegramEncryptionStatus({
      ENVIRONMENT: "production",
      ADMIN_SESSION_SECRET: "legacy-session-secret",
    } as any);
    expect(production).toEqual({ configured: false, source: "missing" });

    const development = await getTelegramEncryptionStatus({
      ENVIRONMENT: "development",
      ADMIN_SESSION_SECRET: "dev-session-secret",
    } as any);
    expect(development).toEqual({ configured: true, source: "ADMIN_SESSION_SECRET" });
  });

  it("classifies mutable office-holder questions as fresh-data questions", () => {
    expect(requiresFreshData("Who is the RBI Governor?")).toBe(true);
    expect(requiresFreshData("RBI governor?")).toBe(true);
    expect(requiresFreshData("Who is the RBI Governor in 2018?")).toBe(false);
    expect(requiresFreshData("What is the Permanent Settlement?")).toBe(false);
  });

  it("supports bounded multi-MCQ requests and safe topic continuation", () => {
    expect(isMcqRequest("5 MCQs on Polity")).toBe(true);
    expect(parseRequestedMcqCount("5 MCQs on Polity")).toBe(5);
    expect(parseRequestedMcqCount("give me 10 quizzes on History")).toBe(10);
    expect(parseRequestedMcqCount("11 MCQs on Polity")).toBe(11);
    expect(isMcqRequest("What is an MCQ?")).toBe(false);
    expect(isLikelyMcqTopicReply("Fundamental Rights")).toBe(true);
    expect(isLikelyMcqTopicReply("why is Article 32 important?")).toBe(false);

    const emptyContext = {
      profile: {
        version: 2,
        targetExam: "SSC (not specified)",
        recentTopics: [],
        recentSubjects: [],
        attentionTopics: [],
        revisionQueue: [],
        learningSignals: [],
        questionCount: 0,
        lastUpdatedAt: 0,
      },
      recentTopicHint: "",
      attentionTopicHint: "",
      revisionHint: "",
      recentConversation: [],
    } as any;

    expect(requiresMcqTopicClarification("5 MCQs", emptyContext)).toBe(true);
    expect(requiresMcqTopicClarification("5 MCQs on Polity", emptyContext)).toBe(false);
  });

  it("does not invent an MCQ topic for a fresh generic quiz request", () => {
    const emptyContext = {
      profile: {
        version: 2,
        targetExam: "SSC (not specified)",
        recentTopics: [],
        recentSubjects: [],
        attentionTopics: [],
        revisionQueue: [],
        learningSignals: [],
        questionCount: 0,
        lastUpdatedAt: 0,
      },
      recentTopicHint: "",
      attentionTopicHint: "",
      revisionHint: "",
      recentConversation: [],
    } as any;

    const anchoredContext = {
      ...emptyContext,
      profile: {
        ...emptyContext.profile,
        recentTopics: ["Fundamental Rights"],
        questionCount: 1,
      },
    };

    expect(requiresMcqTopicClarification("mcq", emptyContext)).toBe(true);
    expect(requiresMcqTopicClarification("quiz", emptyContext)).toBe(true);
    expect(requiresMcqTopicClarification("give me an mcq", emptyContext)).toBe(true);
    expect(requiresMcqTopicClarification("mcq on Fundamental Rights", emptyContext)).toBe(false);
    expect(requiresMcqTopicClarification("mcq", anchoredContext)).toBe(false);
  });

  it("rejects malformed answer packets at the Durable Object boundary", () => {
    expect(isValidAnswerPacket(validPacket)).toBe(true);
    expect(isValidAnswerPacket({ ...validPacket, detectedExam: 123 })).toBe(false);
    expect(isValidAnswerPacket({ ...validPacket, answer: 123 })).toBe(false);
  });

  it("rejects stale or mismatched lease ownership", () => {
    const record = {
      state: "processing",
      activeQueueMessageId: "queue-A",
      leaseVersion: 7,
    } as Pick<JobRecord, "state" | "activeQueueMessageId" | "leaseVersion">;

    expect(isJobLeaseOwned(record, { queueMessageId: "queue-A", leaseVersion: 7 })).toBe(true);
    expect(isJobLeaseOwned(record, { queueMessageId: "queue-B", leaseVersion: 7 })).toBe(false);
    expect(isJobLeaseOwned(record, { queueMessageId: "queue-A", leaseVersion: 6 })).toBe(false);
    expect(isJobLeaseOwned({ ...record, state: "done" }, { queueMessageId: "queue-A", leaseVersion: 7 })).toBe(false);
  });
});

import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import worker from "../src";
import * as gemini from "../src/ai/gemini";
import type { Env, QuestionJob } from "../src/config/env";
import { markTelegramBotDisconnected, saveTelegramBot } from "../src/telegram/bot-store";

const testEnv = env as unknown as Env;

function toPem(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = btoa(binary);
  const lines = base64.match(/.{1,64}/gu) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join("\n")}\n-----END PRIVATE KEY-----`;
}

async function createTestPrivateKey(): Promise<string> {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  return toPem(new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey)));
}

async function callJobStore<T>(
  chatId: number,
  body: Record<string, unknown>,
): Promise<T> {
  const id = testEnv.JOB_DEDUPE.idFromName(String(chatId));
  const response = await testEnv.JOB_DEDUPE.get(id).fetch("https://job-store.test/internal", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Job store returned HTTP ${response.status}: ${await response.text()}`);
  return await response.json() as T;
}

const answerPacket = {
  answer: "The Battle of Plassey was fought in 1757. The East India Company forces were led by Robert Clive. This victory marked a major turning point in Company power in Bengal.",
  responseMode: "text",
  quizQuestion: "",
  quizOptions: [],
  quizCorrectOptionIds: [],
  quizExplanation: "",
  quizItems: [],
  sscTakeaway: "Battle of Plassey: 1757. Robert Clive led the Company forces.",
  answerScope: "ssc_ga_gs",
  subject: "history",
  topic: "Battle of Plassey",
  questionMode: "concept",
  examRelevance: "A",
  profileSignal: "neutral",
  nextRevisionTopic: "",
  detectedExam: null,
  timeSensitive: false,
};

describe("personalized revision webhook", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("shows the exact परमार्थAI name in the Telegram /start welcome and keeps the voice greeting", async () => {
    const s = await student([]);
    expect(await s.post("/start")).toMatchObject({ ok: true });
    const welcome = s.telegramMessages.find(message => message.text.includes("परमार्थAI"));
    expect(welcome).toBeDefined();
    expect(welcome?.text).toContain("SSC General Awareness / General Studies");
    expect(s.telegramVoices).toHaveLength(1);
    expect(s.telegramVoices[0].voice).toContain("telegram-welcome-20261123.ogg");
    expect(s.jobs).toHaveLength(0);
  });

  // Overlay revision topics on the stored profile; use real DO admission
  // and dedupe except when simulating an explicit burst denial.
  async function student(revisionQueue: string[], burstLimited = false) {
    const chatId = 1_710_000_000_000 + Math.floor(Math.random() * 100_000_000);
    const actions: Array<{ action: string; question?: string }> = [];
    const profileReaders: string[] = [];
    const jobs: QuestionJob[] = [];
    const polls: Record<string, unknown>[] = [];
    const telegramMessages: Array<{ chat_id: number; text: string }> = [];
    const telegramVoices: Array<{ chat_id: number; voice: string }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== "https://api.telegram.org") throw new Error("Unexpected external service");
      if (url.pathname.endsWith("/sendPoll")) {
        polls.push(JSON.parse(String(init?.body)));
        return Response.json({ ok: true, result: { message_id: 78, poll: { id: `poll-${chatId}` } } });
      }
      if (url.pathname.endsWith("/sendMessage")) telegramMessages.push(JSON.parse(String(init?.body)));
      if (url.pathname.endsWith("/sendVoice")) telegramVoices.push(JSON.parse(String(init?.body)));
      return Response.json({ ok: true, result: { message_id: 77 } });
    });
    const commandEnv = Object.assign({}, testEnv, {
      TELEGRAM_BOT_ENCRYPTION_KEY: "revision-test-only",
      QUESTION_QUEUE: { send: async (job: QuestionJob) => { jobs.push(job); } },
      JOB_DEDUPE: {
        idFromName: (name: string) => name,
        get: (name: string) => ({ fetch: async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
          const body = JSON.parse(String(init.body));
          actions.push(body);
          if (body.action === "get_profile") {
            profileReaders.push(name);
            const result = await callJobStore<{ profile: Record<string, unknown>; admittedQuestion?: string }>(Number(name), body);
            return Response.json({ ...result, profile: { ...result.profile, revisionQueue } });
          }
          if (body.action === "begin" && burstLimited) return Response.json({ action: "rate_limited", rateLimitReason: "burst", notify: true });
          return testEnv.JOB_DEDUPE.get(testEnv.JOB_DEDUPE.idFromName(name)).fetch(url, init);
        } }),
      },
    }) as Env;
    const connectionId = `revision-test-${chatId}`;
    const webhookSecret = `revision-secret-${chatId}`;
    await saveTelegramBot(commandEnv, { connectionId, botId: chatId, username: "RevisionBot", token: "123456:revision-test-only", webhookSecret, status: "active" });
    onTestFinished(async () => { await markTelegramBotDisconnected(commandEnv, connectionId, "synthetic test cleanup"); });
    async function post(text: string, sender = chatId, chatType = "private", expectedStatus = 200) {
      const ctx = createExecutionContext();
      const response = await worker.fetch(new Request("https://example.test/telegram/webhook", {
        method: "POST",
        headers: { "content-type": "application/json", "X-Telegram-Bot-Api-Secret-Token": webhookSecret },
        body: JSON.stringify({ update_id: 101, message: { message_id: 1, chat: { id: chatId, type: chatType },
          from: { id: sender, is_bot: false }, text } }),
      }), commandEnv, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(expectedStatus);
      return response.json();
    }
    return { chatId, connectionId, post, actions, jobs, profileReaders, telegramMessages, telegramVoices, polls, commandEnv };
  }

  it.each(["/revise", "/revise@RevisionBot"])("admits %s as one quiz on the owner's first valid topic", async command => {
    const s = await student(["greeting", "  Photosynthesis  ", "Federalism"]);
    expect(await s.post(command)).toMatchObject({ queued: true });
    expect(s.profileReaders).toEqual([String(s.chatId)]);
    expect(s.actions.filter(a => a.action === "begin")).toEqual([expect.objectContaining({
      chatId: s.chatId, telegramUserId: s.chatId, question: "1 MCQ on Photosynthesis", requestedQuizCount: 1,
    })]);
    expect(s.jobs).toEqual([expect.objectContaining({ chatId: s.chatId, telegramUserId: s.chatId,
      question: "1 MCQ on Photosynthesis", quizCount: 1 })]);
    expect(await s.post(command)).toMatchObject({ duplicate: true });
    expect(s.jobs).toHaveLength(1);
    expect(await callJobStore(s.chatId, { action: "get_usage", telegramUserId: s.chatId }))
      .toMatchObject({ usage: { dayCount: 1 } });
  });

  it.each([[], [" ", "greeting"]].map(topics => ({ topics })))("explains no usable topics without admission: $topics", async ({ topics }) => {
    const s = await student(topics);
    expect(await s.post("/revise")).toMatchObject({ ok: true });
    expect(s.actions.map(a => a.action)).toEqual(["get_profile"]);
    expect(s.telegramMessages).toEqual([expect.objectContaining({ chat_id: s.chatId,
      text: expect.stringMatching(/revision/i) })]);
    expect(s.jobs).toHaveLength(0);
  });

  it("recovers a failed publication after the student's priorities have been cleared", async () => {
    const priorities = ["Federalism"];
    const s = await student(priorities);
    vi.spyOn(s.commandEnv.QUESTION_QUEUE, "send").mockRejectedValueOnce(new Error("Synthetic queue failure"));
    expect(await s.post("/revise", s.chatId, "private", 500)).toEqual({ ok: false });
    expect(s.jobs).toHaveLength(0);
    priorities.length = 0;
    expect(await s.post("/revise")).toMatchObject({ queued: true, recovered: true });
    expect(s.jobs).toEqual([expect.objectContaining({ question: "1 MCQ on Federalism", quizCount: 1 })]);
    expect(await callJobStore(s.chatId, { action: "get_usage", telegramUserId: s.chatId }))
      .toMatchObject({ usage: { dayCount: 1 } });
  });

  it("ignores a command addressed to a different bot before profile access or admission", async () => {
    const s = await student(["Federalism"]);
    expect(await s.post("/revise@OtherBot")).toMatchObject({ rejected: "invalid_revision_command" });
    expect(s.actions).toHaveLength(0);
    expect(s.jobs).toHaveLength(0);
    expect(s.telegramMessages).toHaveLength(0);
  });

  it("never reads a profile or starts work for a mismatched sender or group", async () => {
    const s = await student(["Federalism"]);
    expect(await s.post("/revise", s.chatId + 1)).toMatchObject({ rejected: "invalid_revision_command" });
    expect(await s.post("/revise", s.chatId, "group")).toMatchObject({ rejected: "private_chat_only" });
    for (const text of ["/revise extra", "/revise@", "/revises"]) {
      expect(await s.post(text)).toMatchObject({ rejected: "invalid_revision_command" });
    }
    expect(s.actions).toHaveLength(0);
    expect(s.jobs).toHaveLength(0);
  });

  it("honors the existing daily quota instead of publishing a revision job", async () => {
    const s = await student(["Federalism"]);
    const { usage } = await callJobStore<{ usage: { dailyLimit: number } }>(s.chatId, {
      action: "get_usage", telegramUserId: s.chatId,
    });
    expect(await callJobStore(s.chatId, { action: "begin", updateId: 100, chatId: s.chatId,
      telegramUserId: s.chatId, messageId: 9, requestId: "seed-quota", question: "Practice quiz",
      requestedQuizCount: usage.dailyLimit, createdAt: Date.now() })).toMatchObject({ action: "new" });
    expect(await s.post("/revise")).toMatchObject({ rateLimited: true, rateLimitReason: "daily" });
    expect(s.jobs).toHaveLength(0);
  });

  it("passes a normal doubt to admission unchanged without a revision lookup", async () => {
    const s = await student(["Federalism"]);
    const question = "What is a Money Bill?";
    expect(await s.post(question)).toMatchObject({ queued: true });
    expect(s.profileReaders).toHaveLength(0);
    expect(s.actions.filter(a => a.action === "begin")).toEqual([expect.objectContaining({ question })]);
    expect(s.jobs).toEqual([expect.objectContaining({ question })]);
  });

  it("does not publish when admission reports a burst limit", async () => {
    const s = await student(["Federalism"], true);
    expect(await s.post("/revise")).toMatchObject({ rateLimited: true, rateLimitReason: "burst" });
    expect(s.jobs).toHaveLength(0);
  });

  it("delivers one ordinary native poll without changing the student's active Fatman mode", async () => {
    const s = await student(["Battle of Plassey"]);
    const botConnectionId = s.connectionId;
    expect(await callJobStore(s.chatId, { action: "set_fatman_mode", active: true, botConnectionId }))
      .toMatchObject({ active: true });
    const item = { question: "When was the Battle of Plassey fought?", options: ["1757", "1764"],
      correctOptionIds: [0], explanation: "The battle was fought in 1757." };
    const generation = vi.spyOn(gemini, "generateGeminiAnswer").mockResolvedValue({ usage: [], packet: {
      ...answerPacket, responseMode: "quiz", answerScope: "ssc_ga_gs", subject: "history", questionMode: "mcq",
      examRelevance: "A", profileSignal: "neutral", difficulty: "easy", profileNote: "", quizItems: [item],
      quizQuestion: item.question, quizOptions: item.options, quizCorrectOptionIds: item.correctOptionIds, quizExplanation: item.explanation,
    } });
    expect(await s.post("/revise")).toMatchObject({ queued: true });
    expect(s.jobs).toEqual([expect.objectContaining({ fatmanModeSnapshot: false })]);
    const message = { id: "revision-test-queue", attempts: 1, body: s.jobs[0], ack: vi.fn(), retry: vi.fn() };
    const ctx = createExecutionContext();
    await worker.queue({ messages: [message] } as unknown as Parameters<typeof worker.queue>[0], s.commandEnv, ctx);
    await waitOnExecutionContext(ctx);
    expect(generation.mock.calls.map(call => call[1])).toEqual(["1 MCQ on Battle of Plassey"]);
    expect(generation.mock.calls[0][5]).toBeUndefined(); // no book context
    expect(s.polls).toEqual([expect.objectContaining({ chat_id: s.chatId, type: "quiz", question: item.question,
      correct_option_ids: [0], options: item.options.map(text => ({ text })) })]);
    expect(message.ack).toHaveBeenCalledTimes(1);
    expect(message.retry).not.toHaveBeenCalled();
    expect(await callJobStore(s.chatId, { action: "get_fatman_mode", botConnectionId })).toMatchObject({ active: true });
  });
});

describe("Phase 3 synthetic student journey", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("takes a Fatman Telegram doubt through retrieval, Gemini, delivery, D1 and student accounting", async () => {
    const chatId = 1_600_000_000_000 + Math.floor(Math.random() * 100_000_000);
    const updateId = 2_000_000_000 + Math.floor(Math.random() * 100_000_000);
    const connectionId = `phase-3-e2e-${chatId}`;
    const botToken = `123456:${connectionId}-token`;
    const webhookSecret = `phase-3-secret-${chatId}`;
    const encryptionKey = `phase-3-encryption-${chatId}`;
    const requestId = `phase-3-request-${chatId}`;
    const privateKey = await createTestPrivateKey();
    const queuedJobs: QuestionJob[] = [];
    const telegramCalls: Array<{ method: string; payload: Record<string, unknown> }> = [];
    const retrievalCalls: Array<{ queries: string[]; pageNumbers?: number[] }> = [];
    let nextTelegramMessageId = 10_000;

    const vertexText = JSON.stringify(answerPacket);
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === "https://oauth2.googleapis.com/token") {
        return new Response(JSON.stringify({
          access_token: "phase-3-synthetic-access-token",
          expires_in: 3_600,
          token_type: "Bearer",
        }), { status: 200, headers: { "content-type": "application/json" } });
      }

      if (url.includes("aiplatform.googleapis.com")) {
        const requestBody = JSON.parse(String(init?.body ?? "{}")) as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
          contents?: Array<{ parts?: Array<{ text?: string }> }>;
        };
        expect(requestBody.systemInstruction?.parts?.[0]?.text).toContain("FATMAN BOOK MODE");
        expect(requestBody.contents?.[0]?.parts?.[0]?.text).toContain("page 123");
        expect(requestBody.contents?.[0]?.parts?.[0]?.text).toContain("Battle of Plassey");
        const event = {
          candidates: [{
            content: { parts: [{ text: vertexText }] },
            finishReason: "STOP",
          }],
          usageMetadata: {
            promptTokenCount: 620,
            candidatesTokenCount: 105,
            thoughtsTokenCount: 30,
            toolUsePromptTokenCount: 0,
            cachedContentTokenCount: 0,
            totalTokenCount: 755,
          },
        };
        return new Response(`data: ${JSON.stringify(event)}\n\n`, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }

      if (url.startsWith("https://api.telegram.org/")) {
        const method = url.split("/").at(-1)?.split("?")[0] ?? "unknown";
        const payload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        telegramCalls.push({ method, payload });
        const result = method === "sendMessage"
          ? { message_id: nextTelegramMessageId++ }
          : (method === "editMessageText" || method === "editMessageReplyMarkup")
            ? { message_id: Number(payload.message_id ?? 0) }
            : true;
        return new Response(JSON.stringify({ ok: true, result }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }

      throw new Error(`Unexpected outbound request in synthetic test: ${url}`);
    });
    vi.stubGlobal("fetch", fakeFetch);

    const brvinService = {
      getProjectStatus: async () => ({ ok: true as const, ready: true, authorizedSourceCount: 1 }),
      retrieveProjectContext: async (input: { queries: string[]; pageNumbers?: number[] }) => {
        retrievalCalls.push(input);
        return {
          ok: true as const,
          searchedSources: 1,
          searchCount: 1,
          passages: [{
            id: "phase-3-fatman-page-123",
            bookId: "fatman-legacy-538",
            bookTitle: "Fatman 2nd Edition",
            pdfPage: 123,
            printedPage: "45",
            section: "Battle of Plassey",
            text: "The Battle of Plassey was fought in 1757. Robert Clive led the East India Company forces.",
            score: 0.94,
          }],
          pageImages: [],
        };
      },
    };

    const testEnvWithServices = Object.assign(Object.create(testEnv), {
      ENVIRONMENT: "development",
      TELEGRAM_BOT_ENCRYPTION_KEY: encryptionKey,
      GCP_PROJECT_ID: "phase-3-synthetic-project",
      GCP_CLIENT_EMAIL: "phase-3-synthetic@invalid.example",
      GCP_PRIVATE_KEY: privateKey,
      GCP_PRIVATE_KEY_ID: "phase-3-synthetic-key",
      GEMINI_MODEL: "gemini-3.8-flash",
      GEMINI_LOCATION: "global",
      VERTEX_TIMEOUT_MS: "5000",
      DAILY_QUESTION_LIMIT: "20",
      BRVIN_SERVICE: brvinService,
      QUESTION_QUEUE: {
        send: async (job: QuestionJob) => { queuedJobs.push(job); },
      },
    }) as Env;

    let botSaved = false;
    try {
      await saveTelegramBot(testEnvWithServices, {
        connectionId,
        botId: 900_000_000 + Math.floor(Math.random() * 90_000_000),
        username: "phase3_synthetic_bot",
        firstName: "परमार्थAI Test",
        token: botToken,
        webhookSecret,
        status: "active",
      });
      botSaved = true;

      await callJobStore(chatId, {
        action: "set_fatman_mode",
        botConnectionId: connectionId,
        active: true,
      });

      const webhookContext = createExecutionContext();
      const webhookResponse = await worker.fetch(new Request("https://example.test/telegram/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Telegram-Bot-Api-Secret-Token": webhookSecret,
        },
        body: JSON.stringify({
          update_id: updateId,
          message: {
            message_id: 321,
            chat: { id: chatId, type: "private" },
            from: { id: chatId, is_bot: false, first_name: "Synthetic Student" },
            text: "Explain the contents of page 123 in simple language",
          },
        }),
      }), testEnvWithServices, webhookContext);
      await waitOnExecutionContext(webhookContext);

      expect(webhookResponse.status).toBe(200);
      await expect(webhookResponse.json()).resolves.toMatchObject({ ok: true, queued: true });
      expect(queuedJobs).toHaveLength(1);
      expect(queuedJobs[0]).toMatchObject({
        updateId,
        chatId,
        telegramUserId: chatId,
        fatmanModeSnapshot: true,
      });

      const queueMessage = {
        id: `phase-3-queue-${updateId}`,
        body: queuedJobs[0],
        attempts: 1,
        ack: vi.fn(),
        retry: vi.fn(),
      };
      const queueContext = createExecutionContext();
      await worker.queue({ messages: [queueMessage] } as unknown as Parameters<typeof worker.queue>[0], testEnvWithServices, queueContext);
      await waitOnExecutionContext(queueContext);

      expect(queueMessage.ack).toHaveBeenCalledTimes(1);
      expect(queueMessage.retry).not.toHaveBeenCalled();
      expect(retrievalCalls).toHaveLength(1);
      expect(retrievalCalls[0].pageNumbers).toEqual([123]);
      expect(retrievalCalls[0].queries.length).toBeGreaterThan(0);

      const deliveredTexts = telegramCalls
        .filter((call) => call.method === "editMessageText" || call.method === "sendMessage")
        .map((call) => String(call.payload.text ?? ""));
      const finalAnswer = deliveredTexts.find((value) => value.includes("Fatman 2nd Edition, PDF p. 123"));
      expect(finalAnswer).toBeTruthy();
      expect(finalAnswer).toContain("Battle of Plassey");
      expect(finalAnswer).toContain("SSC Focus");

      const profile = await callJobStore<{
        profile: { questionCount: number; recentTopics: string[]; recentSubjects: string[] };
      }>(chatId, { action: "get_profile" });
      expect(profile.profile.questionCount).toBe(1);
      expect(profile.profile.recentTopics).toContain("Battle of Plassey");
      expect(profile.profile.recentSubjects).toContain("history");

      const usage = await callJobStore<{
        usage: { dayCount: number; dailyLimit: number };
      }>(chatId, { action: "get_usage", telegramUserId: chatId });
      expect(usage.usage).toMatchObject({ dayCount: 1, dailyLimit: 20 });

      const question = await testEnvWithServices.DB!.prepare(
        "SELECT status, topic, subject, answer_text FROM questions WHERE telegram_user_id=? ORDER BY received_at DESC LIMIT 1",
      ).bind(chatId).first<{
        status: string;
        topic: string | null;
        subject: string | null;
        answer_text: string | null;
      }>();
      expect(question).toMatchObject({
        status: "completed",
        topic: "Battle of Plassey",
        subject: "history",
      });
      expect(question?.answer_text).toContain("Battle of Plassey");
      expect(fakeFetch).toHaveBeenCalled();
    } finally {
      if (botSaved) {
        await markTelegramBotDisconnected(testEnvWithServices, connectionId, "phase-3 synthetic test cleanup").catch(() => undefined);
      }
      vi.unstubAllGlobals();
    }
  });
});

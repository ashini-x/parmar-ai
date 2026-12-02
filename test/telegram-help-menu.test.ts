import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import worker from "../src";
import type { Env } from "../src/config/env";
import { parseExamSelectionAction, parseHelpMenuAction, SSC_EXAM_OPTIONS } from "../src/telegram/help-menu";

vi.mock("../src/telegram/bot-store", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/telegram/bot-store")>(),
  getTelegramBotApiToken: async () => "test-bot",
}));

describe("Telegram Help menu actions", () => {
  it("parses the Help button and confirmation actions", () => {
    expect(parseHelpMenuAction("help:exam")).toBe("exam");
    expect(parseHelpMenuAction("help:profile")).toBe("profile");
    expect(parseHelpMenuAction("help:revision")).toBe("revision");
    expect(parseHelpMenuAction("help:reset")).toBe("reset");
    expect(parseHelpMenuAction("help:delete")).toBe("delete");
    expect(parseHelpMenuAction("help:reset:confirm")).toBe("reset_confirm");
    expect(parseHelpMenuAction("help:reset:cancel")).toBe("reset_cancel");
    expect(parseHelpMenuAction("help:delete:confirm")).toBe("delete_confirm");
    expect(parseHelpMenuAction("help:delete:cancel")).toBe("delete_cancel");
  });

  it("rejects unrelated and malformed callback data", () => {
    expect(parseHelpMenuAction("fatman:enter")).toBeNull();
    expect(parseHelpMenuAction("help:unknown")).toBeNull();
    expect(parseHelpMenuAction("help:delete:force")).toBeNull();
    expect(parseHelpMenuAction("help:revision:confirm")).toBeNull();
    expect(parseHelpMenuAction("constructor")).toBeNull();
    expect(parseHelpMenuAction(undefined)).toBeNull();
  });

  it.each([
    ["private", 42, true],
    ["private", 43, false],
    ["group", 42, false],
  ] as const)("handles Revision in a %s chat from sender %i", async (type, senderId, allowed) => {
    const calls: Array<{ method: string; body: Record<string, unknown> }> = [];
    const outbound = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      calls.push({ method: String(url).split("/").pop()!, body: JSON.parse(String(init?.body)) });
      return Response.json({ ok: true, result: { message_id: 100 } });
    });
    try {
      const ctx = createExecutionContext();
      const env = { TELEGRAM_WEBHOOK_SECRET: "test-help", TELEGRAM_BOT_TOKEN: "test-bot" } as Env;
      const response = await worker.fetch(new Request("https://example.test/telegram/webhook", {
        method: "POST",
        headers: { "X-Telegram-Bot-Api-Secret-Token": "test-help" },
        body: JSON.stringify({ callback_query: {
          id: "callback", data: "help:revision", from: { id: senderId },
          message: { chat: { id: 42, type }, message_id: 10 },
        } }),
      }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(200);
      expect(calls.map(({ method }) => method)).toEqual(allowed ? ["answerCallbackQuery", "sendMessage"] : ["answerCallbackQuery"]);
      expect(calls[0].body).toMatchObject({ callback_query_id: "callback", show_alert: !allowed });
      if (allowed) expect(calls[1].body).toMatchObject({ chat_id: 42, text: expect.stringContaining("/revise") });
    } finally {
      outbound.mockRestore();
    }
  });
});

describe("Telegram SSC exam selection callbacks", () => {
  it("recognizes the six SSC exam options and the change-exam action", () => {
    expect(SSC_EXAM_OPTIONS.map((exam) => exam.label)).toEqual([
      "CGL", "CHSL", "CPO", "MTS", "GD", "STENO",
    ]);
    expect(SSC_EXAM_OPTIONS.map((exam) => exam.profileValue)).toEqual([
      "SSC CGL", "SSC CHSL", "SSC CPO", "SSC MTS", "SSC GD", "SSC Stenographer",
    ]);
    for (const exam of SSC_EXAM_OPTIONS) {
      expect(parseExamSelectionAction(`exam:${exam.code}`)).toBe(exam.code);
    }
    expect(parseExamSelectionAction("exam:menu")).toBe("menu");
  });

  it("rejects unknown, non-SSC and malformed callbacks", () => {
    expect(parseExamSelectionAction("exam:upsc")).toBeNull();
    expect(parseExamSelectionAction("exam:stenographer")).toBeNull();
    expect(parseExamSelectionAction("help:exam")).toBeNull();
    expect(parseExamSelectionAction(undefined)).toBeNull();
  });
});

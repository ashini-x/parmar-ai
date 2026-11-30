import { env } from "cloudflare:workers";
import {
  createExecutionContext,
  waitOnExecutionContext,
} from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src";
import type { Env } from "../src/config/env";

const testEnv = env as unknown as Env;

describe("temporary Telegram deployment flow command", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("replies exactly once to the invoking private chat without database, queue or AI access", async () => {
    const chatId = 1_700_000_000_001;
    const webhookSecret = "flowtest-webhook-secret";
    const botToken = "123456:flowtest-bot-token";
    const telegramCalls: Array<{
      url: string;
      payload: Record<string, unknown>;
    }> = [];
    const fakeFetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        if (!url.startsWith("https://api.telegram.org/")) {
          throw new Error(`Unexpected external request: ${url}`);
        }
        telegramCalls.push({
          url,
          payload: JSON.parse(String(init?.body ?? "{}")) as Record<
            string,
            unknown
          >,
        });
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 77 } }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      },
    );
    vi.stubGlobal("fetch", fakeFetch);

    const flowtestEnv = Object.assign(Object.create(testEnv), {
      DB: undefined,
      TELEGRAM_BOT_TOKEN: botToken,
      TELEGRAM_WEBHOOK_SECRET: webhookSecret,
      QUESTION_QUEUE: {
        send: async () => {
          throw new Error("/flowtest must not enqueue a question");
        },
      },
      JOB_DEDUPE: {
        idFromName: () => {
          throw new Error("/flowtest must not access the Durable Object");
        },
      },
    }) as Env;

    const context = createExecutionContext();
    const response = await worker.fetch(
      new Request("https://example.test/telegram/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Telegram-Bot-Api-Secret-Token": webhookSecret,
        },
        body: JSON.stringify({
          update_id: 9_001,
          message: {
            message_id: 12,
            chat: { id: chatId, type: "private" },
            from: { id: chatId, is_bot: false, first_name: "Flow Test" },
            text: "/flowtest",
          },
        }),
      }),
      flowtestEnv,
      context,
    );
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      flowtest: true,
    });
    expect(telegramCalls).toHaveLength(1);
    expect(telegramCalls[0].url).toBe(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
    );
    expect(telegramCalls[0].payload).toEqual({
      chat_id: chatId,
      text: "Hello! 👋 Parmar AI deployment flow is working successfully.",
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
    expect(
      telegramCalls.some(({ payload }) => payload.chat_id !== chatId),
    ).toBe(false);
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });
});

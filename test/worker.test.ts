import { env } from "cloudflare:workers";
import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src";
import type { Env } from "../src/config/env";

const IncomingRequest = Request;
const testEnv = env as unknown as Env;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Parmar AI production worker", () => {
  it("returns a healthy response", async () => {
    const request = new IncomingRequest("http://example.com/health");
    const ctx = createExecutionContext();

    const healthEnv = Object.assign(Object.create(testEnv), {
      // The health route verifies D1 through the BRVIN status RPCs. It must
      // not run the application's schema migrations as part of a health probe.
      DB: {
        prepare: () => {
          throw new Error("Health checks must not execute schema migrations.");
        },
      },
      BRVIN_SERVICE: {
        getProjectStatus: async () => ({ ok: true, ready: true, authorizedSourceCount: 1 }),
        getProjectStatusV2: async () => ({ ok: true, data: { projectId: "fatman", ready: true, authorizedSourceCount: 1 } }),
      },
    }) as Env;
    const response = await worker.fetch(request, healthEnv, ctx);
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("x-request-id")).toBeTruthy();

    const body = (await response.json()) as {
      ok: boolean;
      status: string;
      brvinRetrievalConnected: boolean;
      brvinReady: boolean;
      authorizedSources: number;
      brvinV2Connected: boolean;
      brvinV2Ready: boolean;
      brvinV2AuthorizedSources: number;
      service?: string;
      checks?: unknown;
    };

    expect(body).toEqual({
      ok: true,
      status: "healthy",
      brvinRetrievalConnected: true,
      brvinReady: true,
      authorizedSources: 1,
      brvinV2Connected: true,
      brvinV2Ready: true,
      brvinV2AuthorizedSources: 1,
    });
    expect(body.service).toBeUndefined();
    expect(body.checks).toBeUndefined();
  });
  it("fails health when BRVIN is reachable but Fatman has no authorized sources", async () => {
    const request = new IncomingRequest("http://example.com/health");
    const ctx = createExecutionContext();
    const healthEnv = Object.assign(Object.create(testEnv), {
      DB: undefined,
      BRVIN_SERVICE: {
        getProjectStatus: async () => ({ ok: true, ready: false, authorizedSourceCount: 0 }),
        getProjectStatusV2: async () => ({ ok: true, data: { projectId: "fatman", ready: false, authorizedSourceCount: 0 } }),
      },
    }) as Env;
    const response = await worker.fetch(request, healthEnv, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      status: "degraded",
      brvinRetrievalConnected: true,
      brvinReady: false,
      authorizedSources: 0,
      brvinV2Connected: true,
      brvinV2Ready: false,
      brvinV2AuthorizedSources: 0,
    });
  });

  it("fails health when BRVIN client registration is unavailable", async () => {
    const request = new IncomingRequest("http://example.com/health");
    const ctx = createExecutionContext();
    const healthEnv = Object.assign(Object.create(testEnv), {
      DB: undefined,
      BRVIN_SERVICE: {
        getProjectStatus: async () => ({ ok: false, code: "CLIENT_NOT_REGISTERED", message: "Not registered.", retryable: false }),
        getProjectStatusV2: async () => ({ ok: false, code: "ENVIRONMENT_NOT_REGISTERED", message: "Not registered.", retryable: false }),
      },
    }) as Env;
    const response = await worker.fetch(request, healthEnv, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      status: "degraded",
      brvinRetrievalConnected: false,
      brvinReady: false,
      authorizedSources: 0,
      brvinV2Connected: false,
      brvinV2Ready: false,
      brvinV2AuthorizedSources: 0,
    });
  });


  it("handles concurrent Owner login requests without sharing an in-flight D1 schema promise", async () => {
    const loginEnv = Object.assign(Object.create(testEnv), {
      ADMIN_DASHBOARD_USER: "admin",
      ADMIN_DASHBOARD_PASSWORD: "test-admin-password",
      OWNER_DASHBOARD_USER: "admin",
      ADMIN_SESSION_SECRET: "test-session-secret",
    }) as Env;

    const makeLoginRequest = () => {
      const form = new FormData();
      form.set("username", "admin");
      form.set("password", "test-admin-password");
      return new IncomingRequest("http://example.com/admin/login", {
        method: "POST",
        body: form,
      });
    };

    const firstContext = createExecutionContext();
    const secondContext = createExecutionContext();
    const [first, second] = await Promise.all([
      worker.fetch(makeLoginRequest(), loginEnv, firstContext),
      worker.fetch(makeLoginRequest(), loginEnv, secondContext),
    ]);
    await Promise.all([
      waitOnExecutionContext(firstContext),
      waitOnExecutionContext(secondContext),
    ]);

    expect(first.status).toBe(302);
    expect(first.headers.get("location")).toBe("/admin/intelligence");
    expect(second.status).toBe(302);
    expect(second.headers.get("location")).toBe("/admin/intelligence");
    expect(first.headers.get("set-cookie")).toContain("HttpOnly");
    expect(second.headers.get("set-cookie")).toContain("HttpOnly");
  });

  it("returns 404 for unknown routes", async () => {
    const request = new IncomingRequest("http://example.com/not-a-route");
    const ctx = createExecutionContext();

    const response = await worker.fetch(request, testEnv, ctx);
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(404);
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });

  it("returns 405 for an unsupported method", async () => {
    const request = new IncomingRequest("http://example.com/health", { method: "POST" });
    const ctx = createExecutionContext();

    const response = await worker.fetch(request, testEnv, ctx);
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
  });

  it("replies exactly once to the invoking private chat without database, queue or AI access", async () => {
    const chatId = 1_700_000_000_001;
    const webhookSecret = "flowtest-webhook-secret";
    const botToken = "123456:flowtest-bot-token";
    const telegramCalls: Array<{
      url: string;
      payload: Record<string, unknown>;
    }> = [];
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith("https://api.telegram.org/")) {
        throw new Error(`Unexpected external request: ${url}`);
      }
      telegramCalls.push({
        url,
        payload: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 77 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fakeFetch);

    const flowtestEnv = Object.assign(Object.create(testEnv), {
      DB: undefined,
      TELEGRAM_BOT_TOKEN: botToken,
      TELEGRAM_WEBHOOK_SECRET: webhookSecret,
      QUESTION_QUEUE: {
        send: async () => { throw new Error("/flowtest must not enqueue a question"); },
      },
      JOB_DEDUPE: {
        idFromName: () => { throw new Error("/flowtest must not access the Durable Object"); },
      },
    }) as Env;

    const context = createExecutionContext();
    const response = await worker.fetch(new Request("https://example.test/telegram/webhook", {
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
    }), flowtestEnv, context);
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, flowtest: true });
    expect(telegramCalls).toHaveLength(1);
    expect(telegramCalls[0].url).toBe(`https://api.telegram.org/bot${botToken}/sendMessage`);
    expect(telegramCalls[0].payload).toEqual({
      chat_id: chatId,
      text: "Hello! 👋 Parmar AI deployment flow is working successfully.",
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
    expect(telegramCalls.some(({ payload }) => payload.chat_id !== chatId)).toBe(false);
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });
});

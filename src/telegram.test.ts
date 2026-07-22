import { describe, expect, it } from "vitest";
import { sendTelegram } from "./telegram";
import type { Channel } from "./model";
import type { SendRequest, TrawlHost } from "./trawl";

const channel: Channel = { name: "ops", type: "telegram", tokenSecretName: "TG", chatId: "42" };

function fakeHost(opts: {
  token?: string | null;
  status?: number;
  body?: string;
  error?: string | null;
}) {
  const sent: SendRequest[] = [];
  const viaProxyArgs: (boolean | undefined)[] = [];
  const host = {
    secrets: { get: async () => opts.token ?? null },
    http: {
      send: async (req: SendRequest, viaProxy?: boolean) => {
        sent.push(req);
        viaProxyArgs.push(viaProxy);
        return {
          status: opts.status ?? 200,
          headers: [],
          body: opts.body ?? '{"ok":true}',
          bodyIsText: true,
          durationMs: 1,
          error: opts.error ?? null,
        };
      },
    },
  } as unknown as TrawlHost;
  return { host, sent, viaProxyArgs };
}

describe("sendTelegram", () => {
  it("posts sendMessage with token, chat_id and text, bypassing the proxy", async () => {
    const { host, sent, viaProxyArgs } = fakeHost({ token: "12345:abc" });
    const res = await sendTelegram(host, channel, "hello");
    expect(res.ok).toBe(true);
    expect(sent[0].method).toBe("POST");
    expect(sent[0].url).toBe("https://api.telegram.org/bot12345:abc/sendMessage");
    expect(JSON.parse(sent[0].body)).toEqual({ chat_id: "42", text: "hello" });
    expect(viaProxyArgs).toEqual([false]);
  });

  it("fails when the secret is missing", async () => {
    const { host, sent } = fakeHost({ token: null });
    const res = await sendTelegram(host, channel, "hello");
    expect(res.ok).toBe(false);
    expect(res.error).toContain('secret "TG"');
    expect(sent).toHaveLength(0);
  });

  it("fails on a non-200 Telegram response", async () => {
    const { host } = fakeHost({ token: "t", status: 403, body: "forbidden" });
    const res = await sendTelegram(host, channel, "hello");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("403");
  });

  it("surfaces the transport error when the send fails without an HTTP status", async () => {
    const { host } = fakeHost({ token: "t", status: 0, body: "", error: "connection refused" });
    const res = await sendTelegram(host, channel, "hello");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("connection refused");
  });
});

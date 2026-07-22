import { describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";
import type { Config } from "./model";
import type { Sender } from "./engine";
import type { TrawlHost } from "./trawl";

function fakeHost() {
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const store = new Map<string, string>();
  const host = {
    events: {
      on(type: string, cb: (p: unknown) => void) {
        if (!handlers.has(type)) handlers.set(type, new Set());
        handlers.get(type)!.add(cb);
        return () => handlers.get(type)!.delete(cb);
      },
      emit(type: string, p?: unknown) {
        handlers.get(type)?.forEach((h) => h(p));
      },
      off() {},
      describe() {},
      known: () => [],
    },
    storage: {
      get: async (k: string) => store.get(k) ?? null,
      set: async (k: string, v: string) => void store.set(k, v),
    },
    log: () => {},
  } as unknown as TrawlHost;
  return { host, emit: (t: string, p?: unknown) => host.events.emit(t, p), store };
}

const config: Config = {
  channels: [
    { name: "ops", type: "telegram", tokenSecretName: "TG", chatId: "1" },
    { name: "alerts", type: "telegram", tokenSecretName: "TG", chatId: "2" },
  ],
  subscriptions: [
    {
      id: "s1",
      event: "flow:added",
      channel: "ops",
      template: "{{payload.method}} {{payload.status}}",
      condition: "payload.status >= 500",
      throttleSec: 60,
      enabled: true,
    },
  ],
};

async function flush() {
  await new Promise((r) => setTimeout(r, 0));
}

describe("Engine", () => {
  it("delivers a matching event through the subscription channel", async () => {
    const { host, emit } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    const e = new Engine(host, send, () => 1000);
    await e.saveConfig(config);
    emit("flow:added", { method: "GET", status: 502 });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].name).toBe("ops");
    expect(send.mock.calls[0][2]).toBe("GET 502");
    expect(e.log[0]).toMatchObject({ event: "flow:added", channel: "ops", ok: true });
  });

  it("skips when the condition is false and throttles repeats", async () => {
    const { host, emit } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    let now = 1000;
    const e = new Engine(host, send, () => now);
    await e.saveConfig(config);
    emit("flow:added", { method: "GET", status: 200 }); // condition false
    emit("flow:added", { method: "GET", status: 500 }); // sends
    emit("flow:added", { method: "GET", status: 500 }); // throttled
    now += 61_000;
    emit("flow:added", { method: "GET", status: 500 }); // window passed
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("notify:send routes to the named channel, falls back to the first", async () => {
    const { host, emit } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    const e = new Engine(host, send, () => 1000);
    await e.saveConfig({ ...config, subscriptions: [] });
    emit("notify:send", { text: "to alerts", channel: "alerts" });
    emit("notify:send", { text: "to default", title: "T" });
    await flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][1].name).toBe("alerts");
    expect(send.mock.calls[1][1].name).toBe("ops");
    expect(send.mock.calls[1][2]).toBe("T\nto default");
  });

  it("logs a failure when no channel is configured", async () => {
    const { host, emit } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    const e = new Engine(host, send, () => 1000);
    await e.saveConfig({ channels: [], subscriptions: [] });
    emit("notify:send", { text: "nowhere" });
    await flush();
    expect(send).not.toHaveBeenCalled();
    expect(e.log[0]).toMatchObject({ ok: false });
  });

  it("persists config and log, reloads them", async () => {
    const { host, emit, store } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    const e = new Engine(host, send, () => 1000);
    await e.saveConfig(config);
    emit("flow:added", { method: "GET", status: 500 });
    await flush();
    const e2 = new Engine(host, send, () => 1000);
    await e2.load();
    expect(e2.config.channels).toHaveLength(2);
    expect(e2.log).toHaveLength(1);
    expect(store.has("notifications:config")).toBe(true);
  });

  it("fires onConfig after load() resolves", async () => {
    const { host } = fakeHost();
    const send = vi.fn<Sender>(async () => ({ ok: true }));
    const e = new Engine(host, send, () => 1000);
    await e.saveConfig(config);
    const e2 = new Engine(host, send, () => 1000);
    const seen: number[] = [];
    e2.onConfig = () => seen.push(e2.config.channels.length);
    await e2.load();
    expect(seen).toEqual([2]);
  });
});

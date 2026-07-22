import type { Channel, Config, LogEntry, Subscription } from "./model";
import { evalCondition, renderTemplate, throttled } from "./render";
import { sendTelegram } from "./telegram";
import type { TrawlHost } from "./trawl";

const CONFIG_KEY = "notifications:config";
const LOG_KEY = "notifications:log";
const LOG_CAP = 200;

export type Sender = (
  host: TrawlHost,
  channel: Channel,
  text: string,
) => Promise<{ ok: boolean; error?: string }>;

/** Subscribes to bus events per config and delivers rendered messages. */
export class Engine {
  config: Config = { channels: [], subscriptions: [] };
  log: LogEntry[] = [];
  /** UI refresh hook, called after every log append. */
  onLog: (() => void) | null = null;
  /** UI refresh hook, called when config is replaced (after load()). */
  onConfig: (() => void) | null = null;

  private offs: Array<() => void> = [];
  private lastSent = new Map<string, number>();

  constructor(
    private host: TrawlHost,
    private send: Sender = sendTelegram,
    private now: () => number = () => Date.now(),
  ) {}

  async load(): Promise<void> {
    const raw = await this.host.storage.get(CONFIG_KEY);
    if (raw) this.config = JSON.parse(raw) as Config;
    const log = await this.host.storage.get(LOG_KEY);
    if (log) this.log = JSON.parse(log) as LogEntry[];
    this.start();
    this.onConfig?.();
  }

  async saveConfig(c: Config): Promise<void> {
    this.config = c;
    await this.host.storage.set(CONFIG_KEY, JSON.stringify(c));
    this.start();
  }

  start(): void {
    this.stop();
    for (const sub of this.config.subscriptions.filter((s) => s.enabled)) {
      this.offs.push(
        this.host.events.on(sub.event, (payload) => void this.handleSub(sub, payload)),
      );
    }
    this.offs.push(this.host.events.on("notify:send", (payload) => void this.handleNotify(payload)));
  }

  stop(): void {
    for (const off of this.offs) off();
    this.offs = [];
  }

  /** Channel by name; empty/undefined → first configured. */
  channel(name?: string): Channel | undefined {
    if (name) return this.config.channels.find((c) => c.name === name);
    return this.config.channels[0];
  }

  async testChannel(ch: Channel): Promise<{ ok: boolean; error?: string }> {
    const res = await this.send(this.host, ch, "Trawl: test notification");
    await this.push({
      ts: this.now(),
      event: "(test)",
      channel: ch.name,
      text: "Trawl: test notification",
      ok: res.ok,
      error: res.error,
    });
    return res;
  }

  private async handleSub(sub: Subscription, payload: unknown): Promise<void> {
    if (!evalCondition(sub.condition, payload)) return;
    if (throttled(this.lastSent.get(sub.id), sub.throttleSec, this.now())) return;
    const text = renderTemplate(sub.template, payload);
    this.lastSent.set(sub.id, this.now());
    await this.deliver(sub.event, sub.channel || undefined, text);
  }

  private async handleNotify(payload: unknown): Promise<void> {
    const p = (payload ?? {}) as { text?: string; channel?: string; title?: string };
    const text = p.title ? `${p.title}\n${p.text ?? ""}` : (p.text ?? "");
    await this.deliver("notify:send", p.channel, text);
  }

  private async deliver(event: string, channelName: string | undefined, text: string) {
    const ch = this.channel(channelName);
    if (!ch) {
      await this.push({
        ts: this.now(),
        event,
        channel: channelName ?? "(default)",
        text,
        ok: false,
        error: "no matching channel configured",
      });
      return;
    }
    const res = await this.send(this.host, ch, text);
    await this.push({ ts: this.now(), event, channel: ch.name, text, ok: res.ok, error: res.error });
  }

  private async push(e: LogEntry): Promise<void> {
    this.log = [e, ...this.log].slice(0, LOG_CAP);
    await this.host.storage.set(LOG_KEY, JSON.stringify(this.log));
    this.onLog?.();
  }
}

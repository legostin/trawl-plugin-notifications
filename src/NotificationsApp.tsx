import type { Engine } from "./engine";
import type { Channel, Config, LogEntry, Subscription } from "./model";
import type { EventInfo, TrawlHost } from "./trawl";

const host = window.__TRAWL__ as TrawlHost;
const { useEffect, useMemo, useState } = host.react;

export function NotificationsApp({ engine }: { engine: Engine }) {
  const [tab, setTab] = useState<"subs" | "channels" | "log">("subs");
  const [config, setConfig] = useState<Config>(engine.config);
  const [, bump] = useState(0);

  useEffect(() => {
    setConfig(engine.config);
    engine.onConfig = () => setConfig(engine.config);
    engine.onLog = () => bump((n) => n + 1);
    return () => {
      engine.onConfig = null;
      engine.onLog = null;
    };
  }, []);

  const save = (c: Config) => {
    setConfig(c);
    void engine.saveConfig(c);
  };

  const tabs = [
    ["subs", "Subscriptions"],
    ["channels", "Channels"],
    ["log", "Log"],
  ] as const;

  return (
    <div className="flex h-full flex-col overflow-auto p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-lg font-semibold">Notifications</h2>
        <div className="ml-auto flex gap-1 text-sm">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded px-2 py-1 ${tab === id ? "bg-accent" : "text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === "channels" && <Channels config={config} save={save} engine={engine} />}
      {tab === "subs" && <Subscriptions config={config} save={save} />}
      {tab === "log" && <Log entries={engine.log} />}
    </div>
  );
}

function Channels({
  config,
  save,
  engine,
}: {
  config: Config;
  save: (c: Config) => void;
  engine: Engine;
}) {
  const [secretNames, setSecretNames] = useState<string[]>([]);
  const [draft, setDraft] = useState<Channel>({
    name: "",
    type: "telegram",
    tokenSecretName: "",
    chatId: "",
  });
  const [testResult, setTestResult] = useState<string | null>(null);
  useEffect(() => {
    void host.secrets.list().then(setSecretNames);
  }, []);

  const add = () => {
    if (!draft.name.trim() || !draft.tokenSecretName || !draft.chatId.trim()) return;
    save({ ...config, channels: [...config.channels, { ...draft, name: draft.name.trim() }] });
    setDraft({ name: "", type: "telegram", tokenSecretName: "", chatId: "" });
  };
  const remove = (name: string) =>
    save({ ...config, channels: config.channels.filter((c) => c.name !== name) });
  const test = async (ch: Channel) => {
    setTestResult("sending…");
    const r = await engine.testChannel(ch);
    setTestResult(r.ok ? `✓ sent via ${ch.name}` : `✗ ${r.error}`);
  };

  const input = "rounded border border-border bg-transparent px-2 py-1 text-sm";
  return (
    <div className="max-w-2xl space-y-3">
      <p className="text-sm text-muted-foreground">
        Telegram channels. The bot token lives in the app secrets (Setup → Secrets); a channel
        references it by name.
      </p>
      {config.channels.map((ch) => (
        <div
          key={ch.name}
          className="flex items-center gap-3 rounded border border-border px-3 py-2 text-sm"
        >
          <span className="font-medium">{ch.name}</span>
          <span className="text-muted-foreground">
            telegram · token: {ch.tokenSecretName} · chat: {ch.chatId}
          </span>
          <span className="ml-auto flex gap-2">
            <button className="text-primary" onClick={() => void test(ch)}>
              Send test
            </button>
            <button className="text-destructive" onClick={() => remove(ch.name)}>
              Delete
            </button>
          </span>
        </div>
      ))}
      {config.channels.length === 0 && (
        <p className="text-sm text-muted-foreground">No channels yet.</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={input}
          placeholder="name (e.g. ops)"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <select
          className={input}
          value={draft.tokenSecretName}
          onChange={(e) => setDraft({ ...draft, tokenSecretName: e.target.value })}
        >
          <option value="">bot token secret…</option>
          {secretNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <input
          className={input}
          placeholder="chat_id"
          value={draft.chatId}
          onChange={(e) => setDraft({ ...draft, chatId: e.target.value })}
        />
        <button className="rounded bg-primary px-3 py-1 text-sm text-primary-foreground" onClick={add}>
          Add channel
        </button>
      </div>
      {testResult && <p className="text-sm text-muted-foreground">{testResult}</p>}
    </div>
  );
}

function payloadTypeFor(info: EventInfo | undefined): string {
  if (!info) return "any";
  if (info.payloadType) return info.payloadType;
  if (info.lastPayload !== undefined) return host.util.inferTypeBody([info.lastPayload]);
  return "any";
}

function Subscriptions({ config, save }: { config: Config; save: (c: Config) => void }) {
  const [editing, setEditing] = useState<Subscription | null>(null);
  const known = useMemo(() => host.events.known(), [editing]);

  const upsert = (s: Subscription) => {
    const rest = config.subscriptions.filter((x) => x.id !== s.id);
    save({ ...config, subscriptions: [...rest, s] });
    setEditing(null);
  };
  const remove = (id: string) =>
    save({ ...config, subscriptions: config.subscriptions.filter((s) => s.id !== id) });
  const toggle = (s: Subscription) => upsert({ ...s, enabled: !s.enabled });

  if (editing) {
    return (
      <SubscriptionEditor
        sub={editing}
        known={known}
        channels={config.channels}
        onSave={upsert}
        onCancel={() => setEditing(null)}
      />
    );
  }
  return (
    <div className="max-w-3xl space-y-2">
      {config.subscriptions.map((s) => (
        <div key={s.id} className="flex items-center gap-3 rounded border border-border px-3 py-2 text-sm">
          <input type="checkbox" checked={s.enabled} onChange={() => toggle(s)} />
          <span className="font-mono">{s.event}</span>
          <span className="text-muted-foreground">→ {s.channel || "(first channel)"}</span>
          <span className="ml-auto flex gap-2">
            <button className="text-primary" onClick={() => setEditing(s)}>
              Edit
            </button>
            <button className="text-destructive" onClick={() => remove(s.id)}>
              Delete
            </button>
          </span>
        </div>
      ))}
      {config.subscriptions.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No subscriptions. Subscribe to any core or plugin event and get a Telegram message.
        </p>
      )}
      <button
        className="rounded bg-primary px-3 py-1 text-sm text-primary-foreground"
        onClick={() =>
          setEditing({
            id: crypto.randomUUID(),
            event: "flow:added",
            channel: "",
            template: "",
            condition: "",
            throttleSec: 0,
            enabled: true,
          })
        }
      >
        Add subscription
      </button>
    </div>
  );
}

function SubscriptionEditor({
  sub,
  known,
  channels,
  onSave,
  onCancel,
}: {
  sub: Subscription;
  known: EventInfo[];
  channels: Channel[];
  onSave: (s: Subscription) => void;
  onCancel: () => void;
}) {
  const [s, setS] = useState<Subscription>(sub);
  const info = known.find((e) => e.type === s.event);

  // Feed Monaco the payload type for the selected event (declared or inferred).
  useEffect(() => {
    host.util.setPayloadType(payloadTypeFor(info));
  }, [s.event]);

  const fields =
    info?.lastPayload !== undefined ? host.util.inferFields([info.lastPayload]) : [];
  const input = "rounded border border-border bg-transparent px-2 py-1 text-sm";
  const { ScriptEditor } = host.ui;

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={input}
          value={known.some((e) => e.type === s.event) ? s.event : ""}
          onChange={(e) => e.target.value && setS({ ...s, event: e.target.value })}
        >
          <option value="">custom event…</option>
          {known.map((e) => (
            <option key={e.type} value={e.type} title={e.description}>
              {e.type}
            </option>
          ))}
        </select>
        <input
          className={`${input} font-mono`}
          placeholder="event name"
          value={s.event}
          onChange={(e) => setS({ ...s, event: e.target.value })}
        />
        <select
          className={input}
          value={s.channel}
          onChange={(e) => setS({ ...s, channel: e.target.value })}
        >
          <option value="">(first channel)</option>
          {channels.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-sm text-muted-foreground">
          throttle, s
          <input
            className={`${input} w-16`}
            type="number"
            min={0}
            value={s.throttleSec ?? 0}
            onChange={(e) => setS({ ...s, throttleSec: Number(e.target.value) || 0 })}
          />
        </label>
      </div>
      {info?.description && <p className="text-sm text-muted-foreground">{info.description}</p>}

      <div>
        <div className="mb-1 text-sm font-medium">Message template</div>
        <textarea
          className="h-24 w-full rounded border border-border bg-transparent p-2 font-mono text-sm"
          placeholder={"{{payload.method}} {{payload.url.path}} → {{payload.response.status}}"}
          value={s.template}
          onChange={(e) => setS({ ...s, template: e.target.value })}
        />
        {fields.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {fields.slice(0, 20).map((f) => (
              <button
                key={f.path}
                title={`${f.type}${f.example ? ` · e.g. ${f.example}` : ""}`}
                className="rounded border border-border px-1.5 py-0.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                onClick={() =>
                  setS({
                    ...s,
                    template: `${s.template}{{payload.${f.path.replaceAll("[]", "[0]")}}}`,
                  })
                }
              >
                {f.path}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="mb-1 text-sm font-medium">
          Condition <span className="text-muted-foreground">(JS, optional — e.g. payload.response.status &gt;= 500)</span>
        </div>
        <div className="h-24 overflow-hidden rounded border border-border">
          <ScriptEditor
            value={s.condition ?? ""}
            onChange={(v) => setS({ ...s, condition: v })}
            language="javascript"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          className="rounded bg-primary px-3 py-1 text-sm text-primary-foreground"
          onClick={() => s.event.trim() && s.template.trim() && onSave(s)}
        >
          Save
        </button>
        <button className="rounded border border-border px-3 py-1 text-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Log({ entries }: { entries: LogEntry[] }) {
  if (entries.length === 0)
    return <p className="text-sm text-muted-foreground">Nothing sent yet.</p>;
  return (
    <div className="max-w-3xl space-y-1">
      {entries.map((e, i) => (
        <div key={i} className="flex items-baseline gap-2 rounded border border-border px-3 py-1.5 text-sm">
          <span className={e.ok ? "text-green-500" : "text-destructive"}>{e.ok ? "✓" : "✗"}</span>
          <span className="text-muted-foreground">{new Date(e.ts).toLocaleTimeString()}</span>
          <span className="font-mono">{e.event}</span>
          <span className="text-muted-foreground">→ {e.channel}</span>
          <span className="truncate">{e.error ?? e.text}</span>
        </div>
      ))}
    </div>
  );
}

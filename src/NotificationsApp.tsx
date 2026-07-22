import type { Engine } from "./engine";
import { EXAMPLES, insertPath, type Example } from "./examples";
import { EventDocs } from "./EventDocs";
import type { Channel, Config, LogEntry, Subscription } from "./model";
import type { EventInfo, TrawlHost } from "./trawl";

const host = window.__TRAWL__ as TrawlHost;
const { useEffect, useMemo, useState } = host.react;

/** Truncate to `max` chars, appending an ellipsis when cut. */
function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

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

  const { Button } = host.ui;
  return (
    <div className="flex h-full flex-col overflow-auto p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-lg font-semibold">Notifications</h2>
        <div className="ml-auto flex gap-1 text-sm">
          {tabs.map(([id, label]) => (
            <Button
              key={id}
              variant={tab === id ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setTab(id)}
            >
              {label}
            </Button>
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

  const { Button, Input, Select } = host.ui;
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
            <Button variant="outline" size="sm" onClick={() => void test(ch)}>
              Send test
            </Button>
            <Button variant="destructive" size="sm" onClick={() => remove(ch.name)}>
              Delete
            </Button>
          </span>
        </div>
      ))}
      {config.channels.length === 0 && (
        <p className="text-sm text-muted-foreground">No channels yet — add one below to start sending.</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="h-8 w-40"
          placeholder="name (e.g. ops)"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Select
          className="h-8"
          value={draft.tokenSecretName}
          onChange={(e) => setDraft({ ...draft, tokenSecretName: e.target.value })}
        >
          <option value="">bot token secret…</option>
          {secretNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Input
          className="h-8 w-32"
          placeholder="chat_id"
          value={draft.chatId}
          onChange={(e) => setDraft({ ...draft, chatId: e.target.value })}
        />
        <Button onClick={add}>Add channel</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Token from @BotFather, stored in Setup → Secrets. chat_id: message @userinfobot or use a
        group id.
      </p>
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
  const { Button, Input } = host.ui;
  return (
    <div className="max-w-3xl space-y-2">
      {config.subscriptions.map((s) => (
        <div key={s.id} className="flex items-center gap-3 rounded border border-border px-3 py-2 text-sm">
          <Input
            className="h-4 w-4 p-0"
            type="checkbox"
            checked={s.enabled}
            onChange={() => toggle(s)}
          />
          <span className="font-mono">{s.event}</span>
          <span className="text-muted-foreground">→ {s.channel || "(first channel)"}</span>
          <span className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
              Edit
            </Button>
            <Button variant="destructive" size="sm" onClick={() => remove(s.id)}>
              Delete
            </Button>
          </span>
        </div>
      ))}
      {config.subscriptions.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No subscriptions yet — add one below to get a Telegram message on any core or plugin
          event.
        </p>
      )}
      <Button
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
      </Button>
    </div>
  );
}

/** Merge event-specific examples with the "*" fallback list for the Examples dropdown. */
function examplesFor(event: string): Example[] {
  return [...(EXAMPLES[event] ?? []), ...EXAMPLES["*"]];
}

function ExamplesPicker({
  event,
  onPick,
}: {
  event: string;
  onPick: (ex: Example) => void;
}) {
  const list = useMemo(() => examplesFor(event), [event]);
  const { Select } = host.ui;
  return (
    <Select
      className="h-8 text-xs"
      value=""
      onChange={(e) => {
        if (e.target.value === "") return;
        const idx = Number(e.target.value);
        if (!Number.isNaN(idx) && list[idx]) onPick(list[idx]);
      }}
    >
      <option value="">Examples…</option>
      {list.map((ex, i) => (
        <option key={`${ex.label}-${i}`} value={i}>
          {ex.label}
        </option>
      ))}
    </Select>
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

  const { Button, Input, Select, ScriptEditor } = host.ui;

  const applyExample = (ex: Example) => {
    setS((prev) => ({
      ...prev,
      ...(ex.template !== undefined ? { template: ex.template } : {}),
      ...(ex.condition !== undefined ? { condition: ex.condition } : {}),
    }));
  };

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          className="h-8"
          value={known.some((e) => e.type === s.event) ? s.event : ""}
          onChange={(e) => e.target.value && setS({ ...s, event: e.target.value })}
        >
          <option value="">custom event…</option>
          {known.map((e) => (
            <option key={e.type} value={e.type} title={e.description}>
              {e.type}
              {e.description ? ` — ${truncate(e.description, 60)}` : ""}
            </option>
          ))}
        </Select>
        <Input
          className="h-8 w-40 font-mono"
          placeholder="event name"
          value={s.event}
          onChange={(e) => setS({ ...s, event: e.target.value })}
        />
        <Select
          className="h-8"
          value={s.channel}
          onChange={(e) => setS({ ...s, channel: e.target.value })}
        >
          <option value="">(first channel)</option>
          {channels.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-1 text-sm text-muted-foreground">
          throttle, s
          <Input
            className="h-8 w-16"
            type="number"
            min={0}
            value={s.throttleSec ?? 0}
            onChange={(e) => setS({ ...s, throttleSec: Number(e.target.value) || 0 })}
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">min seconds between sends.</p>

      <EventDocs info={info} onInsert={(p) => setS({ ...s, template: s.template + insertPath(p) })} />

      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="text-sm font-medium">Message template</div>
          <ExamplesPicker event={s.event} onPick={applyExample} />
        </div>
        <div className="h-24 overflow-hidden rounded border border-border">
          <ScriptEditor
            value={s.template}
            onChange={(v) => setS({ ...s, template: v })}
            language="handlebars"
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {"{{…}} runs JS with `payload` in scope."}
        </p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="text-sm font-medium">Condition</div>
          <ExamplesPicker event={s.event} onPick={applyExample} />
        </div>
        <div className="h-24 overflow-hidden rounded border border-border">
          <ScriptEditor
            value={s.condition ?? ""}
            onChange={(v) => setS({ ...s, condition: v })}
            language="javascript"
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">falsy → skip; errors skip too.</p>
      </div>

      <div className="flex gap-2">
        <Button onClick={() => s.event.trim() && s.template.trim() && onSave(s)}>Save</Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Log({ entries }: { entries: LogEntry[] }) {
  if (entries.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Nothing sent yet — deliveries will appear here once a subscription fires.
      </p>
    );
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

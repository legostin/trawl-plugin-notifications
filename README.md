# trawl-plugin-notifications

Telegram notifications for [Trawl](https://github.com/legostin/http-catch).

- Subscribe to any core or plugin event on the bus; template + optional JS
  condition + throttle per subscription, with payload autocomplete.
- Rule scripts can call `notify("text", { channel })` — delivered here via the
  `notify:send` event.
- Bot tokens live in Trawl's Keychain secrets (Setup → Secrets); channels
  reference a secret by name.
- **Event documentation panel** shows parameter docs and live payload examples
  for each event — hover or inspect to understand event structure.
- **Examples menus** for templates and conditions (right-click or menu button)
  speed up rule writing with real-world payloads.
- Subscribe to new events from breakpoints, rules, flows, updates, and plugin
  lifecycle: `breakpoint:hit`, `breakpoint:resolved`, `breakpoint:timeout`,
  `rule:applied`, `rule:error`, `flow:error`, `update:available`,
  `plugin:installed`, `plugin:removed`.

## Setup

1. In Trawl: **Setup → Secrets** — add e.g. `TG_BOT_TOKEN` with your bot token
   (create a bot via @BotFather).
2. **Notifications → Channels** — add a channel: name, token secret, `chat_id`
   (message @userinfobot or use a group chat id). Press **Send test**.
3. **Notifications → Subscriptions** — pick an event, write a template like
   `{{payload.method}} {{payload.url.path}} → {{payload.response.status}}`,
   optionally a condition (`payload.response.status >= 500`) and a throttle.

## Build

```sh
pnpm install
pnpm build   # emits dist/plugin.js (commit it)
```

Requires Trawl host API ≥ 1.7.0.

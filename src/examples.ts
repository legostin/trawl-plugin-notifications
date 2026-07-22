/** A single canned example for the subscription editor's Examples dropdown. */
export interface Example {
  label: string;
  template?: string;
  condition?: string;
}

/** Per-event example templates/conditions, keyed by event type; `"*"` applies to any event. */
export const EXAMPLES: Record<string, Example[]> = {
  "flow:added": [
    {
      label: "5xx alert",
      template:
        "🔥 {{payload.method}} {{payload.url.host}}{{payload.url.path}} → {{payload.response.status}}",
      condition: "payload.response && payload.response.status >= 500",
    },
    {
      label: "slow request",
      condition: "payload.timings && payload.timings.sent != null && payload.timings.done != null && payload.timings.done - payload.timings.sent > 1000",
    },
    {
      label: "any capture",
      template: "{{payload.method}} {{payload.url.host}}{{payload.url.path}}",
    },
  ],
  "flow:updated": [
    {
      label: "5xx alert",
      template:
        "🔥 {{payload.method}} {{payload.url.host}}{{payload.url.path}} → {{payload.response.status}}",
      condition: "payload.response && payload.response.status >= 500",
    },
    {
      label: "slow request",
      condition: "payload.timings && payload.timings.sent != null && payload.timings.done != null && payload.timings.done - payload.timings.sent > 1000",
    },
    {
      label: "any capture",
      template: "{{payload.method}} {{payload.url.host}}{{payload.url.path}}",
    },
  ],
  "flow:error": [
    {
      label: "failed request",
      template:
        "⚠️ {{payload.method}} {{payload.url.host}}{{payload.url.path}} failed: {{payload.error}}",
    },
  ],
  "breakpoint:hit": [
    {
      label: "paused flow",
      template:
        "⏸ {{payload.method}} {{payload.url.host}}{{payload.url.path}} paused at {{payload.pausedPhase}}",
    },
  ],
  "breakpoint:timeout": [
    {
      label: "auto-continued",
      template:
        "⏱ {{payload.method}} {{payload.url.host}}{{payload.url.path}} auto-continued after breakpoint timeout",
    },
  ],
  "breakpoint:resolved": [
    {
      label: "resumed flow",
      template:
        "▶️ resumed {{payload.method}} {{payload.url.host}}{{payload.url.path}} → {{payload.response && payload.response.status}}",
    },
  ],
  "rule:applied": [
    {
      label: "rule fired",
      template: "✅ rule {{payload.ruleName}} fired on {{payload.method}} {{payload.path}}",
    },
  ],
  "rule:error": [
    {
      label: "rule failed",
      template: "❌ rule {{payload.ruleName}} failed: {{payload.error}}",
    },
  ],
  "update:available": [
    {
      label: "new version",
      template: "⬆️ Trawl {{payload.version}} is available",
    },
  ],
  "plugin:installed": [
    {
      label: "plugin installed",
      template: "🔌 plugin {{payload.name}} installed",
    },
  ],
  "*": [
    {
      label: "raw payload",
      template: "{{payload}}",
    },
    {
      label: "status ≥ 400",
      condition: "payload.response && payload.response.status >= 400",
    },
  ],
};

/** Turn a field path (as produced by inferFields/params, `[]` marking array elements)
 *  into a `{{payload.<path>}}` template snippet, with `[]` rewritten to a concrete `[0]`
 *  index so the resulting expression is valid JS. */
export function insertPath(path: string): string {
  return `{{payload.${path.replaceAll("[]", "[0]")}}}`;
}

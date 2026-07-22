export interface Channel {
  name: string;
  type: "telegram";
  /** Name of the core secret holding the bot token. */
  tokenSecretName: string;
  chatId: string;
}

export interface Subscription {
  id: string;
  event: string;
  /** Channel name; empty string = first configured channel. */
  channel: string;
  /** Message text with {{payload.expr}} placeholders (JS expressions). */
  template: string;
  /** Optional JS expression; falsy result → skip. */
  condition?: string;
  /** Min seconds between sends for this subscription. */
  throttleSec?: number;
  enabled: boolean;
}

export interface LogEntry {
  ts: number;
  event: string;
  channel: string;
  text: string;
  ok: boolean;
  error?: string;
}

export interface Config {
  channels: Channel[];
  subscriptions: Subscription[];
}

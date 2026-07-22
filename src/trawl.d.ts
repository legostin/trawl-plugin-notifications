// Ambient declaration of the Trawl host API (subset used by this plugin).
// Mirror of the host's src/plugins/api.ts (apiVersion 1.6.0).
import type { ComponentType } from "react";

export interface EventMeta {
  description?: string;
  /** TS type expression for the payload, e.g. "{ a: number }". */
  payloadType?: string;
  source?: string;
}
export interface EventInfo extends EventMeta {
  type: string;
  lastPayload?: unknown;
}

export interface SendRequest {
  method: string;
  url: string;
  headers: [string, string][];
  body: string;
}
export interface SendResponse {
  status: number;
  headers: [string, string][];
  body: string;
  bodyIsText: boolean;
  durationMs: number;
  error: string | null;
}

export interface FieldInfo {
  path: string;
  type: string;
  example?: string;
}

export interface TrawlHost {
  version: string;
  react: typeof import("react");
  events: {
    on(type: string, cb: (payload: unknown) => void): () => void;
    off(type: string, cb: (payload: unknown) => void): void;
    emit(type: string, payload?: unknown): void;
    describe(type: string, meta: EventMeta): void;
    known(): EventInfo[];
  };
  http: { send(req: SendRequest, viaProxy?: boolean): Promise<SendResponse> };
  secrets: {
    list(): Promise<string[]>;
    get(name: string): Promise<string | null>;
    set(name: string, value: string): Promise<void>;
    remove(name: string): Promise<void>;
  };
  storage: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
  };
  ui: {
    ScriptEditor: ComponentType<{
      value: string;
      onChange: (v: string) => void;
      language?: string;
    }>;
  };
  util: {
    inferTypeBody(samples: unknown[]): string;
    inferFields(samples: unknown[]): FieldInfo[];
    setPayloadType(typeBody: string): void;
  };
  registerMode(mode: {
    id: string;
    label: string;
    icon?: ComponentType<{ className?: string }>;
    component: ComponentType;
  }): void;
  setMode(id: string): void;
  log(...args: unknown[]): void;
}

declare global {
  interface Window {
    __TRAWL__?: TrawlHost;
  }
}

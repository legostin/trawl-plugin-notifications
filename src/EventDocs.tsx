import type { EventInfo, EventParam, TrawlHost } from "./trawl";

const host = window.__TRAWL__ as TrawlHost;

/** Resolve a dotted/`[]`-array path (as produced by params/inferFields) against a
 *  payload value, returning undefined if any segment is missing. `[]` picks the
 *  first array element. */
function resolvePath(payload: unknown, path: string): unknown {
  let cur: unknown = payload;
  for (const raw of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    const isArrayElem = raw.endsWith("[]");
    const key = isArrayElem ? raw.slice(0, -2) : raw;
    cur = (cur as Record<string, unknown>)[key];
    if (isArrayElem) {
      if (!Array.isArray(cur)) return undefined;
      cur = cur[0];
    }
  }
  return cur;
}

function formatExample(value: unknown, max = 40): string {
  if (value === undefined) return "";
  const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function Row({
  path,
  type,
  doc,
  example,
  onInsert,
}: {
  path: string;
  type: string;
  doc?: string;
  example?: string;
  onInsert: (path: string) => void;
}) {
  return (
    <tr className="border-b border-border last:border-0">
      <td className="py-1 pr-3 align-top">
        <button
          type="button"
          className="rounded border border-border px-1.5 py-0.5 font-mono text-xs text-muted-foreground hover:text-foreground"
          title="Insert into template"
          onClick={() => onInsert(path)}
        >
          {path}
        </button>
      </td>
      <td className="py-1 pr-3 align-top font-mono text-xs text-muted-foreground">{type}</td>
      <td className="py-1 pr-3 align-top text-xs text-muted-foreground">{doc ?? ""}</td>
      <td className="py-1 align-top font-mono text-xs text-muted-foreground">{example ?? ""}</td>
    </tr>
  );
}

/** Documentation panel for the selected event: description, a params table
 *  (click a field name to insert it into the template), falling back to
 *  inferred fields from the last observed payload when no `params` are declared. */
export function EventDocs({
  info,
  onInsert,
}: {
  info: EventInfo | undefined;
  onInsert: (path: string) => void;
}) {
  if (!info) return null;

  const params: EventParam[] | undefined = info.params;
  const rows = params
    ? params.map((p) => ({
        path: p.name,
        type: p.type,
        doc: p.doc,
        example: info.lastPayload !== undefined ? resolvePath(info.lastPayload, p.name) : undefined,
      }))
    : info.lastPayload !== undefined
      ? host.util.inferFields([info.lastPayload]).map((f) => ({
          path: f.path,
          type: f.type,
          doc: undefined as string | undefined,
          example: f.example,
        }))
      : [];

  return (
    <div className="rounded border border-border p-2">
      {info.description && <p className="mb-2 text-sm text-muted-foreground">{info.description}</p>}
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No payload observed yet — trigger this event once to see field hints here.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1 pr-3 font-medium">field</th>
                <th className="py-1 pr-3 font-medium">type</th>
                <th className="py-1 pr-3 font-medium">doc</th>
                <th className="py-1 font-medium">example</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Row
                  key={r.path}
                  path={r.path}
                  type={r.type}
                  doc={r.doc}
                  example={formatExample(r.example)}
                  onInsert={onInsert}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

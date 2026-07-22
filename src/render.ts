/** Render {{expr}} placeholders; each expr is JS evaluated with `payload` in scope. */
export function renderTemplate(tpl: string, payload: unknown): string {
  return tpl.replace(/\{\{([\s\S]+?)\}\}/g, (_, expr: string) => {
    try {
      const v = new Function("payload", `return (${expr});`)(payload);
      if (v === undefined || v === null) return "";
      return typeof v === "object" ? JSON.stringify(v) : String(v);
    } catch {
      return "{{error}}";
    }
  });
}

/** Empty/blank condition passes; errors fail closed (no notification). */
export function evalCondition(cond: string | undefined, payload: unknown): boolean {
  if (!cond || !cond.trim()) return true;
  try {
    return Boolean(new Function("payload", `return (${cond});`)(payload));
  } catch {
    return false;
  }
}

/** True when a send happened less than throttleSec ago. */
export function throttled(
  lastTs: number | undefined,
  throttleSec: number | undefined,
  now: number,
): boolean {
  if (!throttleSec || lastTs === undefined) return false;
  return now - lastTs < throttleSec * 1000;
}

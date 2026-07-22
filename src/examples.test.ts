import { describe, expect, it } from "vitest";
import { EXAMPLES, insertPath } from "./examples";

/** Extract every {{...}} expression from a template string. */
function extractExprs(tpl: string): string[] {
  const out: string[] = [];
  const re = /\{\{([\s\S]+?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tpl))) out.push(m[1]);
  return out;
}

describe("EXAMPLES", () => {
  it('has a "*" fallback list', () => {
    expect(EXAMPLES["*"]).toBeDefined();
    expect(EXAMPLES["*"].length).toBeGreaterThan(0);
  });

  it("every example has a label and a template and/or condition", () => {
    for (const [event, list] of Object.entries(EXAMPLES)) {
      for (const ex of list) {
        expect(ex.label, `${event}: missing label`).toBeTruthy();
        expect(
          ex.template !== undefined || ex.condition !== undefined,
          `${event}/${ex.label}: needs template and/or condition`,
        ).toBe(true);
      }
    }
  });

  it("every {{...}} expression in every template compiles", () => {
    for (const [event, list] of Object.entries(EXAMPLES)) {
      for (const ex of list) {
        if (ex.template === undefined) continue;
        for (const expr of extractExprs(ex.template)) {
          expect(
            () => new Function("payload", `return (${expr});`),
            `${event}/${ex.label}: expr "${expr}" failed to compile`,
          ).not.toThrow();
        }
      }
    }
  });

  it("every condition compiles", () => {
    for (const [event, list] of Object.entries(EXAMPLES)) {
      for (const ex of list) {
        if (ex.condition === undefined) continue;
        expect(
          () => new Function("payload", `return (${ex.condition});`),
          `${event}/${ex.label}: condition failed to compile`,
        ).not.toThrow();
      }
    }
  });

  it("covers the documented event keys", () => {
    for (const key of [
      "flow:added",
      "flow:updated",
      "flow:error",
      "breakpoint:hit",
      "breakpoint:timeout",
      "breakpoint:resolved",
      "rule:applied",
      "rule:error",
      "update:available",
      "plugin:installed",
      "*",
    ]) {
      expect(EXAMPLES[key], `missing examples for ${key}`).toBeDefined();
      expect(EXAMPLES[key].length).toBeGreaterThan(0);
    }
  });

  it("rule:error's example has no redundant always-true condition", () => {
    for (const ex of EXAMPLES["rule:error"]) {
      expect(ex.condition, `${ex.label}: unexpected condition`).toBeUndefined();
    }
  });
});

describe("insertPath", () => {
  it("wraps a plain path in a payload template expr", () => {
    expect(insertPath("method")).toBe("{{payload.method}}");
  });

  it("converts [] array markers to [0]", () => {
    expect(insertPath("appliedRules[]")).toBe("{{payload.appliedRules[0]}}");
  });

  it("handles nested dotted paths with array markers", () => {
    expect(insertPath("url.host")).toBe("{{payload.url.host}}");
    expect(insertPath("items[].name")).toBe("{{payload.items[0].name}}");
  });
});

import { describe, expect, it } from "vitest";
import { evalCondition, renderTemplate, throttled } from "./render";

describe("renderTemplate", () => {
  it("evaluates {{}} as JS expressions against payload", () => {
    const out = renderTemplate("{{payload.method}} {{payload.url.path}} took {{payload.ms + 1}}ms", {
      method: "GET",
      url: { path: "/x" },
      ms: 41,
    });
    expect(out).toBe("GET /x took 42ms");
  });

  it("stringifies objects and blanks null/undefined", () => {
    expect(renderTemplate("{{payload.o}}|{{payload.missing}}", { o: { a: 1 } })).toBe('{"a":1}|');
  });

  it("renders {{error}} for a broken expression", () => {
    expect(renderTemplate("x {{payload..}} y", {})).toBe("x {{error}} y");
  });
});

describe("evalCondition", () => {
  it("empty condition is true", () => {
    expect(evalCondition(undefined, {})).toBe(true);
    expect(evalCondition("   ", {})).toBe(true);
  });
  it("evaluates against payload", () => {
    expect(evalCondition("payload.status >= 500", { status: 502 })).toBe(true);
    expect(evalCondition("payload.status >= 500", { status: 200 })).toBe(false);
  });
  it("a throwing condition is false", () => {
    expect(evalCondition("payload.a.b.c", {})).toBe(false);
  });
});

describe("throttled", () => {
  it("no throttle or no previous send → not throttled", () => {
    expect(throttled(undefined, 60, 1000)).toBe(false);
    expect(throttled(500, undefined, 1000)).toBe(false);
    expect(throttled(500, 0, 1000)).toBe(false);
  });
  it("suppresses within the window, allows after", () => {
    expect(throttled(1000, 60, 1000 + 59_000)).toBe(true);
    expect(throttled(1000, 60, 1000 + 60_000)).toBe(false);
  });
});

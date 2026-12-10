import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("requirements traceability (NFR-MNT-002)", () => {
  it("req:check passes and the RTM is current", () => {
    const out = execFileSync("node", ["scripts/check-requirements.mjs", "--check"], { encoding: "utf8" });
    expect(out).toContain("req:check passed");
  });
});

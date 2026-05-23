import { describe, it, expect } from "vitest";
import { PACKAGE_NAME } from "./index.js";

describe("@local-first-finance/analytics", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("@local-first-finance/analytics");
  });
});

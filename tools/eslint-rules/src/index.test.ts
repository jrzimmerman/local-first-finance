import { describe, it, expect } from "vitest";
import { plugin, PACKAGE_NAME } from "./index.js";

describe("@local-first-finance/eslint-rules", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("@local-first-finance/eslint-rules");
  });

  it("registers the no-number-money rule", () => {
    expect(plugin.rules["no-number-money"]).toBeDefined();
  });
});

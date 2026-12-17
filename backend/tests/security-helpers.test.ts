import { describe, expect, it } from "vitest";
import { generateSessionToken, hashSessionToken } from "@/middleware/auth";

describe("Auth Token Helpers", () => {
  it("shouldGenerateUniqueRandomTokensAndDeterministicHmacHashes", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();

    expect(t1).toHaveLength(64);
    expect(t2).toHaveLength(64);
    expect(t1).not.toBe(t2);

    const h1a = hashSessionToken(t1);
    const h1b = hashSessionToken(t1);
    expect(h1a).toBe(h1b);
    expect(h1a).not.toBe(t1);
  });
});

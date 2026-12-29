import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetRateLimitsForTest,
  type RateLimitConfig,
} from "@/lib/utils/rate-limit";

const TEST_CONFIG: RateLimitConfig = {
  bucketKey: "test-extract",
  maxPerIp: 3,
  ipWindowMs: 60_000,
  maxGlobal: 5,
  globalWindowMs: 3_600_000,
};

describe("Testing-mode rate limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("allows requests up to per-IP limit and blocks the next one", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("1.2.3.4", TEST_CONFIG, t0).allowed).toBe(true);
    expect(checkRateLimit("1.2.3.4", TEST_CONFIG, t0 + 10).allowed).toBe(true);
    expect(checkRateLimit("1.2.3.4", TEST_CONFIG, t0 + 20).allowed).toBe(true);

    const blocked = checkRateLimit("1.2.3.4", TEST_CONFIG, t0 + 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets per-IP bucket after the window expires", () => {
    const t0 = 1_000_000;
    checkRateLimit("1.2.3.4", TEST_CONFIG, t0);
    checkRateLimit("1.2.3.4", TEST_CONFIG, t0);
    checkRateLimit("1.2.3.4", TEST_CONFIG, t0);
    expect(checkRateLimit("1.2.3.4", TEST_CONFIG, t0).allowed).toBe(false);

    const afterWindow = checkRateLimit("1.2.3.4", TEST_CONFIG, t0 + 61_000);
    expect(afterWindow.allowed).toBe(true);
  });

  it("enforces global testing cap across different IPs", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(`10.0.0.${i}`, TEST_CONFIG, t0).allowed).toBe(true);
    }
    const globalBlocked = checkRateLimit("10.0.0.99", TEST_CONFIG, t0);
    expect(globalBlocked.allowed).toBe(false);
    expect(globalBlocked.reason).toContain("Testing quota cap reached");
  });
});

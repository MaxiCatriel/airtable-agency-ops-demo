import { describe, expect, it, vi } from "vitest";

import { withRetry } from "../src/utils/retry.js";

describe("withRetry", () => {
  it("reintenta y luego retorna éxito", async () => {
    let callCount = 0;
    const delays: number[] = [];

    const result = await withRetry(
      async () => {
        callCount += 1;
        if (callCount < 3) {
          const error = new Error("temporary");
          (error as Error & { status?: number }).status = 503;
          throw error;
        }
        return "ok";
      },
      {
        maxAttempts: 4,
        baseDelayMs: 100,
        factor: 2,
        jitter: false,
        sleepFn: async (ms) => {
          delays.push(ms);
        }
      }
    );

    expect(result).toBe("ok");
    expect(callCount).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  it("no reintenta cuando shouldRetry retorna false", async () => {
    const operation = vi.fn(async () => {
      throw new Error("fatal");
    });

    await expect(
      withRetry(operation, {
        maxAttempts: 3,
        shouldRetry: () => false
      })
    ).rejects.toThrow("fatal");

    expect(operation).toHaveBeenCalledTimes(1);
  });
});

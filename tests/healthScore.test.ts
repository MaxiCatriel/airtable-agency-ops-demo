import { describe, expect, it } from "vitest";

import { calculateHealthScore, getHealthBand } from "../src/domain/healthScore.js";

describe("calculateHealthScore", () => {
  it("retorna score alto para proyecto saludable", () => {
    const score = calculateHealthScore({
      totalTasks: 10,
      completedTasks: 8,
      blockedTasks: 0,
      overdueTasks: 0,
      daysToDeadline: 12
    });

    expect(score).toBeGreaterThanOrEqual(80);
    expect(getHealthBand(score)).toBe("Healthy");
  });

  it("penaliza bloqueos, vencidos y deadline superado", () => {
    const score = calculateHealthScore({
      totalTasks: 8,
      completedTasks: 2,
      blockedTasks: 2,
      overdueTasks: 3,
      daysToDeadline: -1
    });

    expect(score).toBeLessThan(45);
    expect(getHealthBand(score)).toBe("Critical");
  });

  it("acota el resultado entre 0 y 100", () => {
    const lowScore = calculateHealthScore({
      totalTasks: 3,
      completedTasks: 0,
      blockedTasks: 20,
      overdueTasks: 20,
      daysToDeadline: -5
    });
    const highScore = calculateHealthScore({
      totalTasks: 100,
      completedTasks: 100,
      blockedTasks: 0,
      overdueTasks: 0,
      daysToDeadline: 200
    });

    expect(lowScore).toBeGreaterThanOrEqual(0);
    expect(highScore).toBeLessThanOrEqual(100);
  });
});

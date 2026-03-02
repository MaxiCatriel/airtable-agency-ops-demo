export interface HealthScoreInput {
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  overdueTasks: number;
  daysToDeadline?: number | null;
}

export type HealthBand = "Healthy" | "Watch" | "Critical";

export function calculateHealthScore(input: HealthScoreInput): number {
  const safeTotal = Math.max(0, input.totalTasks);
  const safeCompleted = clamp(input.completedTasks, 0, safeTotal);
  const safeBlocked = Math.max(0, input.blockedTasks);
  const safeOverdue = Math.max(0, input.overdueTasks);

  let score = 100;

  if (safeTotal > 0) {
    const completionRatio = safeCompleted / safeTotal;
    score += Math.round(completionRatio * 12);
    score -= Math.round((1 - completionRatio) * 8);
  } else {
    score -= 12;
  }

  score -= safeBlocked * 16;
  score -= safeOverdue * 12;

  if (typeof input.daysToDeadline === "number") {
    if (input.daysToDeadline < 0) {
      score -= 20;
    } else if (input.daysToDeadline <= 3) {
      score -= 8;
    }
  }

  return clamp(Math.round(score), 0, 100);
}

export function getHealthBand(score: number): HealthBand {
  if (score >= 75) {
    return "Healthy";
  }

  if (score >= 45) {
    return "Watch";
  }

  return "Critical";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

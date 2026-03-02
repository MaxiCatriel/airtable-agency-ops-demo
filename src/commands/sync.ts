import type { AirtableFields } from "../airtable/types.js";
import { AirtableClient } from "../airtable/client.js";
import { getConfig } from "../config.js";
import { calculateHealthScore, getHealthBand } from "../domain/healthScore.js";
import { logger } from "../logger.js";
import { daysBetween } from "../utils/time.js";

interface ProjectFields extends AirtableFields {
  Name?: string;
  Deadline?: string;
  "Health Score"?: number;
  "Health Status"?: string;
}

interface TaskFields extends AirtableFields {
  Name?: string;
  Status?: string;
  Deadline?: string;
  Project?: string[];
}

interface ProjectMetric {
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  overdueTasks: number;
}

export async function runSync(): Promise<number> {
  const config = getConfig();
  const client = new AirtableClient({
    pat: config.AIRTABLE_PAT,
    baseId: config.AIRTABLE_BASE_ID,
    timeoutMs: config.AIRTABLE_TIMEOUT_MS,
    logger
  });

  logger.info({ event: "sync.start" }, "Sincronizando Health Score de proyectos...");

  const [projects, tasks] = await Promise.all([
    client.listRecords<ProjectFields>("Projects", {
      fields: ["Name", "Deadline", "Health Score", "Health Status"]
    }),
    client.listRecords<TaskFields>("Tasks", {
      fields: ["Name", "Status", "Deadline", "Project"]
    })
  ]);

  const metricByProjectId = new Map<string, ProjectMetric>();
  for (const project of projects) {
    metricByProjectId.set(project.id, {
      totalTasks: 0,
      completedTasks: 0,
      blockedTasks: 0,
      overdueTasks: 0
    });
  }

  const today = new Date();

  for (const task of tasks) {
    const projectId = task.fields.Project?.[0];
    if (!projectId || !metricByProjectId.has(projectId)) {
      continue;
    }

    const metric = metricByProjectId.get(projectId);
    if (!metric) {
      continue;
    }

    const normalizedStatus = (task.fields.Status ?? "").toLowerCase();
    const deadline = task.fields.Deadline ? new Date(task.fields.Deadline) : undefined;

    metric.totalTasks += 1;

    if (normalizedStatus === "done" || normalizedStatus === "completed") {
      metric.completedTasks += 1;
    }

    if (normalizedStatus === "blocked") {
      metric.blockedTasks += 1;
    }

    const isCompleted =
      normalizedStatus === "done" || normalizedStatus === "completed";
    if (deadline && deadline < today && !isCompleted) {
      metric.overdueTasks += 1;
    }
  }

  const updates: Array<{
    id: string;
    fields: {
      "Health Score": number;
      "Health Status": string;
      "Task Count": number;
      "Blocked Tasks": number;
      "Overdue Tasks": number;
    };
  }> = [];

  for (const project of projects) {
    const metric = metricByProjectId.get(project.id) ?? {
      totalTasks: 0,
      completedTasks: 0,
      blockedTasks: 0,
      overdueTasks: 0
    };

    const daysToDeadline =
      project.fields.Deadline !== undefined
        ? daysBetween(today, new Date(project.fields.Deadline))
        : null;

    const score = calculateHealthScore({
      ...metric,
      daysToDeadline
    });
    const band = getHealthBand(score);

    const currentScore = Number(project.fields["Health Score"] ?? -1);
    const currentBand = String(project.fields["Health Status"] ?? "");

    if (currentScore === score && currentBand === band) {
      continue;
    }

    updates.push({
      id: project.id,
      fields: {
        "Health Score": score,
        "Health Status": band,
        "Task Count": metric.totalTasks,
        "Blocked Tasks": metric.blockedTasks,
        "Overdue Tasks": metric.overdueTasks
      }
    });
  }

  if (updates.length === 0) {
    logger.info(
      {
        event: "sync.no_changes",
        projectCount: projects.length
      },
      "No hubo cambios para sincronizar."
    );
    return 0;
  }

  await client.updateRecords("Projects", updates);

  logger.info(
    {
      event: "sync.completed",
      updates: updates.length
    },
    "Sync completado."
  );

  return 0;
}

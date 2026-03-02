import type { AirtableFields } from "../airtable/types.js";
import { AirtableClient } from "../airtable/client.js";
import { getConfig } from "../config.js";
import { logger } from "../logger.js";
import { addDays, toDateOnly } from "../utils/time.js";

type UpsertResult = {
  id: string;
  created: boolean;
};

type SeedCounters = Record<string, { created: number; updated: number }>;

interface ClientFields extends AirtableFields {
  Name: string;
  Industry: string;
  "Primary Contact Email": string;
  Status: "Active" | "Onboarding";
  external_key: string;
}

interface ProjectFields extends AirtableFields {
  Name: string;
  Client: string[];
  Status: "On Track" | "At Risk" | "Planning";
  "Start Date": string;
  Deadline: string;
  Budget: number;
  external_key: string;
}

interface TaskFields extends AirtableFields {
  Name: string;
  Project: string[];
  Status: "Todo" | "In Progress" | "Blocked" | "Done";
  Deadline: string;
  Priority: "Low" | "Medium" | "High";
  Assignee: string;
  external_key: string;
}

interface DeliverableFields extends AirtableFields {
  Name: string;
  Project: string[];
  Task: string[];
  Status: "Draft" | "Pending approval" | "Approved" | "Rejected";
  "Due Date": string;
  Version: string;
  external_key: string;
}

interface ApprovalFields extends AirtableFields {
  Deliverable: string[];
  Client: string[];
  Decision: "Pending" | "Approved" | "Rejected";
  "Client Comment": string;
  external_key: string;
}

interface InvoiceFields extends AirtableFields {
  "Invoice Number": string;
  Client: string[];
  Project: string[];
  Amount: number;
  Status: "Draft" | "Sent" | "Paid";
  "Due Date": string;
  external_key: string;
}

export async function runSeed(): Promise<number> {
  const config = getConfig();
  const client = new AirtableClient({
    pat: config.AIRTABLE_PAT,
    baseId: config.AIRTABLE_BASE_ID,
    timeoutMs: config.AIRTABLE_TIMEOUT_MS,
    logger
  });

  const counters: SeedCounters = {
    Clients: { created: 0, updated: 0 },
    Projects: { created: 0, updated: 0 },
    Tasks: { created: 0, updated: 0 },
    Deliverables: { created: 0, updated: 0 },
    Approvals: { created: 0, updated: 0 },
    Invoices: { created: 0, updated: 0 }
  };

  logger.info({ event: "seed.start" }, "Seeding de datos demo iniciado...");

  const today = new Date();

  const acmeClient = await upsertRecordByExternalKey<ClientFields>(
    client,
    "Clients",
    "client_acme",
    {
      Name: "Acme Corp",
      Industry: "B2B SaaS",
      "Primary Contact Email": "ops@acme.example",
      Status: "Active",
      external_key: "client_acme"
    }
  );
  trackCounter(counters, "Clients", acmeClient.created);

  const globexClient = await upsertRecordByExternalKey<ClientFields>(
    client,
    "Clients",
    "client_globex",
    {
      Name: "Globex Retail",
      Industry: "E-commerce",
      "Primary Contact Email": "marketing@globex.example",
      Status: "Onboarding",
      external_key: "client_globex"
    }
  );
  trackCounter(counters, "Clients", globexClient.created);

  const acmeProject = await upsertRecordByExternalKey<ProjectFields>(
    client,
    "Projects",
    "project_acme_relaunch",
    {
      Name: "Website Relaunch Q2",
      Client: [acmeClient.id],
      Status: "On Track",
      "Start Date": toDateOnly(addDays(today, -15)),
      Deadline: toDateOnly(addDays(today, 18)),
      Budget: 22000,
      external_key: "project_acme_relaunch"
    }
  );
  trackCounter(counters, "Projects", acmeProject.created);

  const globexProject = await upsertRecordByExternalKey<ProjectFields>(
    client,
    "Projects",
    "project_globex_ads",
    {
      Name: "Paid Media Sprint",
      Client: [globexClient.id],
      Status: "At Risk",
      "Start Date": toDateOnly(addDays(today, -7)),
      Deadline: toDateOnly(addDays(today, 10)),
      Budget: 14000,
      external_key: "project_globex_ads"
    }
  );
  trackCounter(counters, "Projects", globexProject.created);

  const taskRecords = [
    {
      externalKey: "task_acme_discovery",
      table: "Tasks",
      fields: {
        Name: "Discovery workshop",
        Project: [acmeProject.id],
        Status: "Done",
        Deadline: toDateOnly(addDays(today, -10)),
        Priority: "High",
        Assignee: "ana.pm@agency.demo",
        external_key: "task_acme_discovery"
      } satisfies TaskFields
    },
    {
      externalKey: "task_acme_copy",
      table: "Tasks",
      fields: {
        Name: "Homepage copy v1",
        Project: [acmeProject.id],
        Status: "In Progress",
        Deadline: toDateOnly(addDays(today, 3)),
        Priority: "Medium",
        Assignee: "jose.content@agency.demo",
        external_key: "task_acme_copy"
      } satisfies TaskFields
    },
    {
      externalKey: "task_acme_qa",
      table: "Tasks",
      fields: {
        Name: "QA responsive checks",
        Project: [acmeProject.id],
        Status: "Todo",
        Deadline: toDateOnly(addDays(today, 8)),
        Priority: "Medium",
        Assignee: "lea.qa@agency.demo",
        external_key: "task_acme_qa"
      } satisfies TaskFields
    },
    {
      externalKey: "task_globex_tracking",
      table: "Tasks",
      fields: {
        Name: "Fix conversion tracking",
        Project: [globexProject.id],
        Status: "Blocked",
        Deadline: toDateOnly(addDays(today, -1)),
        Priority: "High",
        Assignee: "diego.ops@agency.demo",
        external_key: "task_globex_tracking"
      } satisfies TaskFields
    },
    {
      externalKey: "task_globex_creatives",
      table: "Tasks",
      fields: {
        Name: "Creative set refresh",
        Project: [globexProject.id],
        Status: "In Progress",
        Deadline: toDateOnly(addDays(today, 2)),
        Priority: "High",
        Assignee: "mila.design@agency.demo",
        external_key: "task_globex_creatives"
      } satisfies TaskFields
    }
  ];

  const taskIds = new Map<string, string>();
  for (const task of taskRecords) {
    const result = await upsertRecordByExternalKey<TaskFields>(
      client,
      task.table,
      task.externalKey,
      task.fields
    );
    trackCounter(counters, "Tasks", result.created);
    taskIds.set(task.externalKey, result.id);
  }

  const acmeDeliverable = await upsertRecordByExternalKey<DeliverableFields>(
    client,
    "Deliverables",
    "deliverable_acme_homepage_v1",
    {
      Name: "Homepage v1",
      Project: [acmeProject.id],
      Task: [taskIds.get("task_acme_copy") ?? ""].filter(Boolean),
      Status: "Pending approval",
      "Due Date": toDateOnly(addDays(today, 4)),
      Version: "v1",
      external_key: "deliverable_acme_homepage_v1"
    }
  );
  trackCounter(counters, "Deliverables", acmeDeliverable.created);

  const globexDeliverable = await upsertRecordByExternalKey<DeliverableFields>(
    client,
    "Deliverables",
    "deliverable_globex_adset_v2",
    {
      Name: "Ad set package v2",
      Project: [globexProject.id],
      Task: [taskIds.get("task_globex_creatives") ?? ""].filter(Boolean),
      Status: "Draft",
      "Due Date": toDateOnly(addDays(today, 5)),
      Version: "v2",
      external_key: "deliverable_globex_adset_v2"
    }
  );
  trackCounter(counters, "Deliverables", globexDeliverable.created);

  const acmeApproval = await upsertRecordByExternalKey<ApprovalFields>(
    client,
    "Approvals",
    "approval_acme_homepage_v1",
    {
      Deliverable: [acmeDeliverable.id],
      Client: [acmeClient.id],
      Decision: "Pending",
      "Client Comment": "Waiting stakeholder review.",
      external_key: "approval_acme_homepage_v1"
    }
  );
  trackCounter(counters, "Approvals", acmeApproval.created);

  const globexInvoice = await upsertRecordByExternalKey<InvoiceFields>(
    client,
    "Invoices",
    "invoice_globex_2026_03",
    {
      "Invoice Number": "INV-2026-0301",
      Client: [globexClient.id],
      Project: [globexProject.id],
      Amount: 6800,
      Status: "Sent",
      "Due Date": toDateOnly(addDays(today, 14)),
      external_key: "invoice_globex_2026_03"
    }
  );
  trackCounter(counters, "Invoices", globexInvoice.created);

  logger.info(
    {
      event: "seed.completed",
      counters
    },
    "Seeding completado."
  );

  return 0;
}

async function upsertRecordByExternalKey<TFields extends AirtableFields>(
  client: AirtableClient,
  tableName: string,
  externalKey: string,
  fields: TFields
): Promise<UpsertResult> {
  const existing = await client.findRecordByExternalKey<TFields>(tableName, externalKey);

  if (existing) {
    await client.updateRecords<TFields>(tableName, [
      {
        id: existing.id,
        fields
      }
    ]);
    return {
      id: existing.id,
      created: false
    };
  }

  const [createdRecord] = await client.createRecords<TFields>(tableName, [fields]);
  return {
    id: createdRecord.id,
    created: true
  };
}

function trackCounter(counters: SeedCounters, tableName: string, created: boolean): void {
  if (!counters[tableName]) {
    counters[tableName] = { created: 0, updated: 0 };
  }

  if (created) {
    counters[tableName].created += 1;
  } else {
    counters[tableName].updated += 1;
  }
}

import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  AIRTABLE_PAT: z.string().min(1, "AIRTABLE_PAT es obligatorio."),
  AIRTABLE_BASE_ID: z.string().min(1, "AIRTABLE_BASE_ID es obligatorio."),
  SLACK_WEBHOOK_URL: z
    .string()
    .url("SLACK_WEBHOOK_URL debe ser una URL válida."),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  AIRTABLE_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  AIRTABLE_FALLBACK_TABLE: z.string().min(1).default("Clients")
});

export type AppConfig = z.infer<typeof envSchema>;

export function parseEnv(input: NodeJS.ProcessEnv): AppConfig {
  const parsed = envSchema.safeParse(input);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join(" | ");
    throw new Error(`Configuración inválida de entorno. ${details}`);
  }

  return parsed.data;
}

let cachedConfig: AppConfig | undefined;

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = parseEnv(process.env);
  }

  return cachedConfig;
}

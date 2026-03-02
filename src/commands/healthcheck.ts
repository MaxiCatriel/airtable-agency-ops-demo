import { AirtableClient } from "../airtable/client.js";
import { getConfig } from "../config.js";
import { logger } from "../logger.js";

export async function runHealthcheck(): Promise<number> {
  const config = getConfig();
  const client = new AirtableClient({
    pat: config.AIRTABLE_PAT,
    baseId: config.AIRTABLE_BASE_ID,
    timeoutMs: config.AIRTABLE_TIMEOUT_MS,
    logger
  });

  logger.info({ event: "healthcheck.start" }, "Ejecutando healthcheck...");

  try {
    const tables = await client.listTables();
    logger.info(
      {
        event: "healthcheck.meta_ok",
        tableCount: tables.length,
        tables: tables.map((table) => table.name)
      },
      "Meta API disponible."
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    logger.warn(
      {
        event: "healthcheck.meta_unavailable",
        error: message
      },
      "No se pudo consultar Meta API. Ejecutando fallback..."
    );
  }

  try {
    const records = await client.listRecords(config.AIRTABLE_FALLBACK_TABLE, {
      maxRecords: 1
    });
    logger.info(
      {
        event: "healthcheck.fallback_ok",
        table: config.AIRTABLE_FALLBACK_TABLE,
        sampleRecordCount: records.length
      },
      "Conectividad Airtable validada con fallback de registros."
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    logger.error(
      {
        event: "healthcheck.failed",
        table: config.AIRTABLE_FALLBACK_TABLE,
        error: message
      },
      "Healthcheck falló."
    );
    return 1;
  }
}

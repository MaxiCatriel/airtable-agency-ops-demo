import type { Logger } from "pino";

import { logger as defaultLogger } from "../logger.js";
import {
  isRetryableStatus,
  parseRetryAfterHeader,
  withRetry
} from "../utils/retry.js";
import type {
  AirtableFields,
  AirtableRecord,
  AirtableTable,
  CreateRecordsResponse,
  ListRecordsOptions,
  ListRecordsResponse,
  MetaTablesResponse,
  UpdateRecordPayload
} from "./types.js";

const AIRTABLE_API_BASE = "https://api.airtable.com/v0";
const MAX_RECORDS_PER_WRITE = 10;

export class AirtableApiError extends Error {
  status: number;
  details?: string;
  retryAfterMs?: number;

  constructor(message: string, status: number, details?: string, retryAfterMs?: number) {
    super(message);
    this.name = "AirtableApiError";
    this.status = status;
    this.details = details;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface AirtableClientOptions {
  pat: string;
  baseId: string;
  timeoutMs?: number;
  logger?: Logger;
}

interface RequestOptions {
  query?: URLSearchParams;
  body?: unknown;
}

export class AirtableClient {
  private readonly pat: string;
  private readonly baseId: string;
  private readonly timeoutMs: number;
  private readonly logger: Logger;

  constructor(options: AirtableClientOptions) {
    this.pat = options.pat;
    this.baseId = options.baseId;
    this.timeoutMs = options.timeoutMs ?? 10000;
    this.logger = options.logger ?? defaultLogger;
  }

  async listTables(): Promise<AirtableTable[]> {
    const response = await this.request<MetaTablesResponse>(
      "GET",
      `meta/bases/${this.baseId}/tables`
    );
    return response.tables;
  }

  async listRecords<TFields extends AirtableFields = AirtableFields>(
    tableName: string,
    options: ListRecordsOptions = {}
  ): Promise<AirtableRecord<TFields>[]> {
    const allRecords: AirtableRecord<TFields>[] = [];
    let offset: string | undefined;

    do {
      const query = new URLSearchParams();
      query.set("pageSize", String(Math.min(options.pageSize ?? 100, 100)));

      if (offset) {
        query.set("offset", offset);
      }

      if (options.maxRecords) {
        query.set("maxRecords", String(options.maxRecords));
      }

      if (options.view) {
        query.set("view", options.view);
      }

      if (options.filterByFormula) {
        query.set("filterByFormula", options.filterByFormula);
      }

      for (const field of options.fields ?? []) {
        query.append("fields[]", field);
      }

      const response = await this.request<ListRecordsResponse<TFields>>(
        "GET",
        `${this.baseId}/${encodeURIComponent(tableName)}`,
        { query }
      );

      allRecords.push(...response.records);
      offset = response.offset;

      if (options.maxRecords && allRecords.length >= options.maxRecords) {
        return allRecords.slice(0, options.maxRecords);
      }
    } while (offset);

    return allRecords;
  }

  async createRecords<TFields extends AirtableFields = AirtableFields>(
    tableName: string,
    records: TFields[]
  ): Promise<AirtableRecord<TFields>[]> {
    const result: AirtableRecord<TFields>[] = [];

    for (let i = 0; i < records.length; i += MAX_RECORDS_PER_WRITE) {
      const chunk = records.slice(i, i + MAX_RECORDS_PER_WRITE);
      const response = await this.request<CreateRecordsResponse<TFields>>(
        "POST",
        `${this.baseId}/${encodeURIComponent(tableName)}`,
        {
          body: {
            typecast: true,
            records: chunk.map((fields) => ({ fields }))
          }
        }
      );

      result.push(...response.records);
    }

    return result;
  }

  async updateRecords<TFields extends AirtableFields = AirtableFields>(
    tableName: string,
    records: UpdateRecordPayload<TFields>[]
  ): Promise<AirtableRecord<TFields>[]> {
    const result: AirtableRecord<TFields>[] = [];

    for (let i = 0; i < records.length; i += MAX_RECORDS_PER_WRITE) {
      const chunk = records.slice(i, i + MAX_RECORDS_PER_WRITE);
      const response = await this.request<CreateRecordsResponse<TFields>>(
        "PATCH",
        `${this.baseId}/${encodeURIComponent(tableName)}`,
        {
          body: {
            typecast: true,
            records: chunk
          }
        }
      );

      result.push(...response.records);
    }

    return result;
  }

  async findRecordByExternalKey<TFields extends AirtableFields = AirtableFields>(
    tableName: string,
    externalKey: string
  ): Promise<AirtableRecord<TFields> | null> {
    const escapedKey = escapeFormulaValue(externalKey);
    const records = await this.listRecords<TFields>(tableName, {
      maxRecords: 1,
      filterByFormula: `{external_key}='${escapedKey}'`
    });

    return records[0] ?? null;
  }

  private async request<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = new URL(`${AIRTABLE_API_BASE}/${path}`);
    options.query?.forEach((value, key) => {
      url.searchParams.append(key, value);
    });

    const requestBody = options.body ? JSON.stringify(options.body) : undefined;

    return withRetry<T>(
      async (_attempt) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
          const response = await fetch(url, {
            method,
            headers: {
              Authorization: `Bearer ${this.pat}`,
              "Content-Type": "application/json"
            },
            body: requestBody,
            signal: controller.signal
          });

          if (!response.ok) {
            const details = await response.text();
            const retryAfterMs = parseRetryAfterHeader(
              response.headers.get("retry-after")
            );
            throw new AirtableApiError(
              `Airtable respondió con status ${response.status} en ${method} ${path}`,
              response.status,
              details,
              retryAfterMs
            );
          }

          const responseText = await response.text();
          if (!responseText) {
            return {} as T;
          }

          return JSON.parse(responseText) as T;
        } catch (error) {
          if (error instanceof AirtableApiError) {
            throw error;
          }

          if (error instanceof DOMException && error.name === "AbortError") {
            throw new AirtableApiError(
              `Timeout de ${this.timeoutMs}ms en ${method} ${path}`,
              504
            );
          }

          const message = error instanceof Error ? error.message : "Error desconocido";
          throw new AirtableApiError(
            `Error de red al contactar Airtable: ${message}`,
            503
          );
        } finally {
          clearTimeout(timeoutId);
        }
      },
      {
        maxAttempts: 5,
        baseDelayMs: 400,
        factor: 2,
        maxDelayMs: 8000,
        shouldRetry: (error) =>
          error instanceof AirtableApiError && isRetryableStatus(error.status),
        getDelayMs: (_attempt, error) =>
          error instanceof AirtableApiError ? error.retryAfterMs : undefined,
        onRetry: ({ attempt, delayMs, error }) => {
          const message = error instanceof Error ? error.message : "retry";
          this.logger.warn(
            {
              event: "airtable.retry",
              attempt,
              delayMs
            },
            `${message}. Reintentando...`
          );
        }
      }
    );
  }
}

function escapeFormulaValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

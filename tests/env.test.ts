import { describe, expect, it } from "vitest";

import { parseEnv } from "../src/config.js";

describe("parseEnv", () => {
  it("valida un entorno correcto", () => {
    const result = parseEnv({
      AIRTABLE_PAT: "pat_test",
      AIRTABLE_BASE_ID: "app_test",
      SLACK_WEBHOOK_URL: "https://hooks.slack.com/services/A/B/C",
      LOG_LEVEL: "debug",
      AIRTABLE_TIMEOUT_MS: "12000",
      AIRTABLE_FALLBACK_TABLE: "Projects"
    });

    expect(result.AIRTABLE_PAT).toBe("pat_test");
    expect(result.AIRTABLE_TIMEOUT_MS).toBe(12000);
    expect(result.LOG_LEVEL).toBe("debug");
    expect(result.AIRTABLE_FALLBACK_TABLE).toBe("Projects");
  });

  it("falla cuando faltan variables obligatorias", () => {
    expect(() =>
      parseEnv({
        AIRTABLE_PAT: "",
        AIRTABLE_BASE_ID: "",
        SLACK_WEBHOOK_URL: "invalid-url"
      })
    ).toThrow("Configuración inválida de entorno.");
  });
});

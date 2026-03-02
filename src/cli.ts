import { runHealthcheck } from "./commands/healthcheck.js";
import { runSeed } from "./commands/seed.js";
import { runSync } from "./commands/sync.js";
import { logger } from "./logger.js";

type CommandHandler = () => Promise<number>;

const commandMap: Record<string, CommandHandler> = {
  healthcheck: runHealthcheck,
  seed: runSeed,
  sync: runSync
};

async function main(): Promise<void> {
  const commandName = process.argv[2];
  const command = commandMap[commandName];

  if (!command) {
    logger.error(
      { event: "cli.invalid_command", command: commandName ?? null },
      "Comando inválido. Usar: healthcheck | seed | sync"
    );
    process.exitCode = 1;
    return;
  }

  try {
    const exitCode = await command();
    process.exitCode = exitCode;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    logger.error(
      {
        event: "cli.execution_failed",
        command: commandName,
        error: message
      },
      "La ejecución del comando falló."
    );
    process.exitCode = 1;
  }
}

void main();

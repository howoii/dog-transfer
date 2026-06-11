import { pino, type Logger } from "pino";

export type { Logger };

let rootLogger: Logger | null = null;

export function initLogger(level: string): Logger {
  rootLogger = pino({
    level,
    timestamp: pino.stdTimeFunctions.isoTime,
  });
  return rootLogger;
}

export function getLogger(): Logger {
  if (!rootLogger) {
    rootLogger = pino({ level: "info" });
  }
  return rootLogger;
}

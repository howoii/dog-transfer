import { createServer } from "node:http";
import { loadConfig } from "./config/index.js";
import { initDb } from "./db/index.js";
import { createApp } from "./http/app.js";
import { setContext } from "./http/context.js";
import { initSocketServer } from "./socket/index.js";
import { buildBaseUrls } from "./utils/local-ip.js";
import { initLogger } from "./utils/logger.js";

async function bootstrap(): Promise<void> {
  let loaded;
  try {
    loaded = loadConfig();
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
    return;
  }

  const { config, paths } = loaded;
  const log = initLogger(config.logs.level);

  initDb(paths.dbFile);
  setContext({ config, paths });

  const app = createApp();
  const server = createServer(app);
  initSocketServer(server);

  server.listen(config.server.port, config.server.host, () => {
    printBanner(config.server.port, config.https.enabled, paths.storageRoot);
  });

  const shutdown = (signal: string) => {
    log.info({ signal }, "shutting down");
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

function printBanner(port: number, https: boolean, storageRoot: string): void {
  const { localhost, lan } = buildBaseUrls({ port, https });
  const lines = [
    "",
    "LAN Transfer started",
    "",
    "Local:",
    `  ${localhost}`,
    "",
    "LAN:",
    ...(lan.length > 0 ? lan.map((u) => `  ${u}`) : ["  (未检测到局域网地址)"]),
    "",
    "Storage:",
    `  ${storageRoot}`,
    "",
  ];
  // 用 console 直接输出横幅，便于用户从终端复制访问地址
  console.log(lines.join("\n"));
}

void bootstrap();

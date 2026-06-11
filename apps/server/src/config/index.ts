import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { configSchema, type AppConfig } from "./schema.js";

/** 仓库根目录：从编译/运行文件位置上溯 4 层（.../apps/server/{src|dist}/config -> 根）。 */
export const repoRoot = resolve(import.meta.dirname, "../../../..");

export interface ResolvedPaths {
  runtimeDir: string;
  configDir: string;
  configFile: string;
  dataDir: string;
  dbFile: string;
  logsDir: string;
  storageRoot: string;
  filesDir: string;
  tusTmpDir: string;
  trashDir: string;
}

export interface LoadedConfig {
  config: AppConfig;
  paths: ResolvedPaths;
}

function resolveFromRoot(p: string): string {
  return isAbsolute(p) ? p : resolve(repoRoot, p);
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * 读取并校验配置：
 * 1. 若 runtime/config/config.json 不存在，则用默认值生成一份。
 * 2. 用 Zod 校验，非法配置直接抛错（由调用方决定退出）。
 * 3. 解析所有运行期目录路径，并确保目录存在。
 */
export function loadConfig(): LoadedConfig {
  const runtimeDir = resolve(repoRoot, "runtime");
  const configDir = resolve(runtimeDir, "config");
  const configFile = resolve(configDir, "config.json");

  ensureDir(configDir);

  let raw: unknown = {};
  if (existsSync(configFile)) {
    const text = readFileSync(configFile, "utf8").trim();
    raw = text.length > 0 ? JSON.parse(text) : {};
  }

  const parsed = configSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`配置文件校验失败 (${configFile}):\n${issues}`);
  }
  const config = parsed.data;

  // 首次运行写出一份完整默认配置，便于用户后续编辑
  if (!existsSync(configFile)) {
    writeFileSync(configFile, JSON.stringify(config, null, 2) + "\n", "utf8");
  }

  const storageRoot = resolveFromRoot(config.storage.rootDir);
  const paths: ResolvedPaths = {
    runtimeDir,
    configDir,
    configFile,
    dataDir: resolve(runtimeDir, "data"),
    dbFile: resolve(runtimeDir, "data", "app.db"),
    logsDir: resolve(runtimeDir, "logs"),
    storageRoot,
    filesDir: resolve(storageRoot, "files"),
    tusTmpDir: resolve(storageRoot, "tus-tmp"),
    trashDir: resolve(storageRoot, "trash"),
  };

  // 确保所有运行期目录存在
  ensureDir(paths.dataDir);
  ensureDir(paths.logsDir);
  ensureDir(paths.storageRoot);
  ensureDir(paths.filesDir);
  ensureDir(paths.tusTmpDir);
  ensureDir(paths.trashDir);
  ensureDir(dirname(paths.dbFile));

  return { config, paths };
}

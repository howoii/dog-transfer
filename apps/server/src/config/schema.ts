import { z } from "zod";

/**
 * 配置 schema：每个叶子字段带默认值；每个分组对象再整体带一份完整默认值，
 * 这样既支持"整段缺省"（用分组默认），也支持"部分提供"（缺失叶子用叶子默认）。
 */
export const configSchema = z.object({
  server: z
    .object({
      host: z.string().default("0.0.0.0"),
      port: z.number().int().positive().default(3030),
      publicBaseUrl: z.string().default(""),
    })
    .default({ host: "0.0.0.0", port: 3030, publicBaseUrl: "" }),
  network: z
    .object({
      allowPublicNetwork: z.boolean().default(false),
      preferredAddress: z.string().default(""),
    })
    .default({ allowPublicNetwork: false, preferredAddress: "" }),
  storage: z
    .object({
      rootDir: z.string().default("./runtime/storage"),
      trashRetentionDays: z.number().int().nonnegative().default(7),
    })
    .default({ rootDir: "./runtime/storage", trashRetentionDays: 7 }),
  upload: z
    .object({
      maxFileSizeBytes: z.number().int().positive().default(10737418240),
      maxConcurrentUploadsPerDevice: z.number().int().positive().default(3),
      maxTotalActiveUploads: z.number().int().positive().default(10),
    })
    .default({
      maxFileSizeBytes: 10737418240,
      maxConcurrentUploadsPerDevice: 3,
      maxTotalActiveUploads: 10,
    }),
  pairing: z
    .object({
      pairCodeTtlSeconds: z.number().int().positive().default(600),
      // 开发期默认关闭人工确认，便于联调；上线建议改为 true
      requireHostApproval: z.boolean().default(false),
    })
    .default({ pairCodeTtlSeconds: 600, requireHostApproval: false }),
  session: z
    .object({
      ttlSeconds: z.number().int().positive().default(86400),
    })
    .default({ ttlSeconds: 86400 }),
  security: z
    .object({
      originCheck: z.boolean().default(true),
      lanOnly: z.boolean().default(true),
      rateLimit: z.boolean().default(true),
    })
    .default({ originCheck: true, lanOnly: true, rateLimit: true }),
  https: z
    .object({
      enabled: z.boolean().default(false),
      certPath: z.string().default(""),
      keyPath: z.string().default(""),
    })
    .default({ enabled: false, certPath: "", keyPath: "" }),
  logs: z
    .object({
      level: z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .default("info"),
    })
    .default({ level: "info" }),
});

export type AppConfig = z.infer<typeof configSchema>;

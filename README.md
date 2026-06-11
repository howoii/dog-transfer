# 局域网文件与文字传输工具

在电脑上运行一个 HTTP 服务，手机扫码即可打开同一网页，实现：

- **文件互传**：手机/电脑双向上传下载，基于 [tus](https://tus.io/) 协议，支持大文件**断点续传**；上传完成后保存到电脑固定目录。
- **文字实时同步**：多条「笔记」，任意设备编辑都会实时同步到其他设备（全文 + 版本号协议，带冲突检测）；可**归档**，归档后只读、可查看与复制。
- **设备管理**：二维码配对、HttpOnly Cookie 会话、设备列表与移除。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 包管理 / 工程 | pnpm workspaces（`apps/server` + `apps/web`） |
| 后端 | Node.js（≥ 22，使用内置 `node:sqlite`）、Express 5、Socket.IO |
| 文件传输 | `@tus/server` + `@tus/file-store` |
| 前端 | React + TypeScript + Vite、TanStack Query、Zustand、Uppy |
| 存储 | SQLite（WAL + 外键）+ 本地文件目录 |
| 日志 / 校验 | Pino、Zod |

## 目录结构

```
apps/
  server/        # Node 后端（HTTP + Socket.IO + tus）
  web/           # React 前端
runtime/
  config/config.json   # 运行配置（见下）
  data/app.db          # SQLite 数据库（自动创建）
  storage/files        # 已完成文件
  storage/trash        # 软删除文件
  storage/tus-tmp      # 上传临时分片
docs/            # 需求与技术方案文档
```

## 快速开始

前置：Node.js ≥ 22、pnpm 11+。

```bash
pnpm install

# 开发模式：后端 + 前端（Vite）并行，前端经代理访问后端
pnpm dev

# 生产构建 + 运行（后端会托管前端构建产物）
pnpm build
pnpm start
```

启动后终端会打印本机回环地址与局域网地址。用电脑浏览器打开本机地址，页面上会显示二维码；手机连同一 Wi-Fi 扫码即可加入。

> 本机浏览器无需扫码：访问 `http://localhost:3030` 会自动建立「本机」会话。

## 配置说明（`runtime/config/config.json`）

| 字段 | 含义 | 默认 |
| --- | --- | --- |
| `server.port` | 监听端口 | `3030` |
| `server.host` | 监听地址（`0.0.0.0` 允许局域网访问） | `0.0.0.0` |
| `network.allowPublicNetwork` | 允许非局域网来源访问（**谨慎开启**） | `false` |
| `storage.rootDir` | 文件存储根目录 | `./runtime/storage` |
| `storage.trashRetentionDays` | 回收站保留天数 | `7` |
| `upload.maxFileSizeBytes` | 单文件大小上限 | `10 GiB` |
| `pairing.pairCodeTtlSeconds` | 配对二维码有效期 | `600` |
| `session.ttlSeconds` | 会话有效期 | `86400` |
| `security.lanOnly` | 仅允许局域网/回环访问 | `true` |
| `security.originCheck` | 写操作同源校验（CSRF 防护） | `true` |
| `security.rateLimit` | 启用限流 | `true` |
| `logs.level` | 日志级别 | `info` |

## 安全说明

本工具面向**可信局域网**使用，已内置以下防护，但请勿直接暴露到公网：

- **仅局域网访问**：`security.lanOnly` 开启时，仅放行回环与私有网段（`10/8`、`172.16/12`、`192.168/16`、`169.254/16`、IPv6 ULA/链路本地）的 HTTP 请求与 Socket.IO 连接。
- **会话与配对**：短时效二维码配对，HttpOnly Cookie 会话，配对接口独立严格限流（防暴力猜测）。
- **CSRF 基础防护**：对写操作（POST/PUT/PATCH/DELETE）校验 `Origin`/`Referer` 与 `Host` 同源；非浏览器客户端（无来源头）放行。
- **路径与文件名安全**：下载路径经 `resolveWithin` 限定在存储目录内，落盘文件名使用服务端生成的 ID，原始文件名经 `sanitize-filename` 清洗。
- **限流**：全局限流 + 配对接口分级限流（上传分片与长连接轮询不计入全局限流）。

如需在更开放的网络使用，建议：启用 HTTPS（`https.enabled` + 证书）、开启 `pairing.requireHostApproval`、按需收紧限流阈值，并评估 `network.allowPublicNetwork` 的风险。

## 端到端自测清单

1. 电脑打开首页，显示二维码与「本机」设备；连接状态显示「已连接」。
2. 手机扫码 → 跳转配对 → 回到首页，电脑端设备列表实时出现该手机。
3. 手机上传文件 → 电脑端文件列表实时出现；下载、重命名、删除均生效（删除移入回收站）。
4. 大文件上传中断网/刷新 → 重新上传可断点续传。
5. 新建笔记，在两端同时编辑 → 实时同步；制造版本冲突 → 提示「采用远端 / 保留本地并覆盖」。
6. 归档笔记 → 变为只读，出现在「归档」列表，可查看与复制。
7. 任一端断网重连 → 自动重连并全量拉取最新文件/设备/笔记。
8. 移除某设备 → 该设备会话与连接被断开，需重新配对。

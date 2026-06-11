# 局域网文件与文字实时传输工具：Node.js 最终版技术方案

生成日期：2026-06-11  
修订：1.1（混合档 + 多 note）  
方案范围：电脑端运行 Node.js HTTP 服务；手机和电脑均使用浏览器访问；不做桌面化，不依赖 Electron / Tauri / 原生移动 App。  
设计目标：包含二维码配对、断点续传、双向文件传输、文字实时同步、归档只读、安全控制和本地持久化。

方案档位说明：

- 文件传输走 **tus 断点续传**（面向大文件、暂停/恢复）。
- 文字同步走 **轻量「全文 + 版本号」方案，复用 Socket.IO 通道**，不引入 CRDT（Yjs/Hocuspocus）。适用于「多端共享、但极少同时编辑同一段文字」的场景，并通过版本号检测避免静默覆盖。
- 文字区支持 **多 note**：可创建多段文字，各自独立归档。
- 实时通道因此从三套（Socket.IO + Hocuspocus + tus）精简为两套（Socket.IO + tus/HTTP）。

---

## 1. 目标与边界

### 1.1 核心目标

构建一个局域网内使用的文件与文字传输工具：

1. 电脑端启动 Node.js 服务。
2. 电脑浏览器打开本地网页，页面展示二维码。
3. 手机扫码后打开同一 Web 应用。
4. 手机端可以上传文件，文件保存到电脑固定目录。
5. 电脑端可以把文件拖入传输区域，手机端可以下载。
6. 文件上传支持大文件、进度显示、暂停、断点续传和失败恢复。
7. 文件下载走 HTTP 流式下载，支持大文件下载。
8. 文字编辑区支持多设备实时同步。
9. 文字编辑区支持归档，归档后只能查看和复制，不能继续编辑。
10. 所有访问都必须经过二维码配对和会话校验。
11. 所有元数据、文本归档和设备会话保存在本地数据库。

### 1.2 不做的事情

本方案明确不包含：

1. 桌面化壳：不使用 Electron、Tauri、NW.js。
2. 公网访问：不做公网中继、NAT 穿透、云端同步。
3. 原生移动 App：手机端只使用浏览器。
4. 用户账号系统：不做多账号登录，只做本地会话和设备授权。
5. 文件内容安全扫描：只保存和传输文件，不判断文件是否恶意。
6. 自动执行文件：上传完成后绝不自动打开、运行或执行文件。

---

## 2. 总体架构

### 2.1 架构图

```text
电脑 Node.js 服务进程
  |
  |-- Express HTTP Server
  |     |-- 前端静态资源
  |     |-- REST API
  |     |-- 文件列表、下载、删除、重命名
  |     |-- 配对、设备、设置、归档 API
  |
  |-- @tus/server
  |     |-- 断点续传上传接口
  |     |-- 上传元数据接收
  |     |-- 上传完成事件
  |
  |-- Socket.IO
  |     |-- 文件列表变更广播
  |     |-- 设备在线/离线广播
  |     |-- 上传完成/删除/重命名通知
  |     |-- 归档状态通知
  |     |-- 文字内容同步（全文 + 版本号）
  |     |-- 文字编辑冲突回报
  |
  |-- SQLite
  |     |-- 文件元数据
  |     |-- 设备会话
  |     |-- 配对码
  |     |-- 笔记元数据 + 当前全文 + 版本号
  |     |-- 归档快照（纯文本）
  |
  |-- 本地文件系统
        |-- storage/files/
        |-- storage/tus-tmp/
        |-- storage/trash/
        |-- data/app.db
        |-- logs/
```

### 2.2 运行方式

电脑端：

```bash
pnpm install
pnpm build
pnpm start
```

服务启动后监听：

```text
http://0.0.0.0:3030
```

电脑浏览器访问：

```text
http://localhost:3030
```

手机扫码访问：

```text
http://<电脑局域网IP>:3030/pair?code=<短期配对码>
```

例如：

```text
http://192.168.1.23:3030/pair?code=K8n7a2Pq
```

### 2.3 URL 路由规划

```text
/                         前端应用
/pair                     手机扫码配对入口
/api/*                    REST API
/api/uploads/*            tus 断点续传上传接口
/socket.io/*              Socket.IO 系统事件 + 文字同步通道
/api/files/:id/download   文件下载接口
```

---

## 3. 技术选型

### 3.1 后端

| 模块 | 选型 | 用途 |
|---|---|---|
| 运行时 | Node.js 24 LTS | 当前长期支持版本，适合生产工具 |
| 语言 | TypeScript | 类型约束、可维护性 |
| 包管理 | pnpm | 快速、锁定依赖、适合 monorepo |
| HTTP 框架 | Express 5 | REST API、静态资源、下载路由 |
| 上传协议 | tus | 基于 HTTP 的断点续传协议 |
| 上传服务端 | @tus/server + @tus/file-store | 大文件上传、暂停、恢复、完成事件 |
| 实时通道 | Socket.IO | 文件变化、设备状态、归档通知、文字内容同步 |
| 文字同步 | 自实现「全文 + 版本号」协议（基于 Socket.IO） | 多端共享文字，版本号检测冲突，避免静默覆盖 |
| 数据库 | SQLite | 本地单机工具最合适 |
| SQLite Driver | better-sqlite3 | 简单、同步、性能好 |
| 入参校验 | Zod | REST 和 Socket payload 校验 |
| 日志 | Pino + pino-http | 结构化日志 |
| 安全中间件 | Helmet | HTTP 安全头 |
| 限流 | express-rate-limit | 防止局域网恶意刷接口 |
| 文件名清理 | sanitize-filename | 防止非法文件名和路径问题 |
| ID 生成 | nanoid | fileId、noteId、sessionId、deviceId |
| 二维码 | qrcode | 生成二维码 URL |
| MIME 识别 | mime-types | 下载 Content-Type |

### 3.2 前端

| 模块 | 选型 | 用途 |
|---|---|---|
| 框架 | React + TypeScript | 单页应用 |
| 构建 | Vite | 快速开发与构建 |
| 文件上传 UI | Uppy Dashboard | 文件选择、拖拽、进度、取消、恢复 |
| 上传插件 | @uppy/tus | 对接 tus 断点续传 |
| 实时事件客户端 | socket.io-client | 接收文件、设备状态、文字内容更新 |
| 文本编辑器 | 受控 `<textarea>`（可选自适应高度） | 纯文本编辑区，无需富文本/CRDT 绑定 |
| UI 组件 | Radix UI 或 Ant Design | 表单、对话框、按钮、列表 |
| 状态管理 | Zustand | 设备状态、文件列表、当前 note 状态 |
| 数据请求 | TanStack Query | REST API 缓存、刷新、错误处理 |

### 3.3 为什么这样选

1. 文件上传主链路直接使用 tus，不再用 Multer / Busboy 自己处理大文件分片。
2. tus 负责断点续传、暂停、恢复和上传偏移量管理。
3. Uppy 负责浏览器端文件上传体验，不自己实现拖拽、进度、取消、恢复。
4. Socket.IO 负责文件/设备状态事件，并复用同一通道做文字内容同步；不传文件本体。
5. 文字同步使用自实现的「全文 + 版本号」协议（last-write-wins + 冲突检测），不引入 CRDT。理由：目标场景极少多端同时编辑同一段文字，CRDT（Yjs/Hocuspocus）带来的依赖与通道复杂度收益不成正比；用版本号即可在并发时检测冲突并提示，避免静默覆盖。
6. SQLite 足够支撑本地单机工具，部署简单，不需要额外数据库服务。
7. Express 负责普通 HTTP API 和文件下载，保持技术栈简单。

---

## 4. 文件传输设计

### 4.1 文件传输原则

1. 文件本体只走 HTTP。
2. 实时通知只走 Socket.IO。
3. 上传使用 tus 断点续传。
4. 下载使用 HTTP 流式响应。
5. 不让前端指定服务端保存路径。
6. 服务端只接受 fileId，不接受任意 path。
7. 所有文件先进入临时区，完成后再移动到正式目录。移动一律用 `fs.rename`（同分区为原子级、不复制数据）；仅当临时区与正式目录跨分区导致 `EXDEV` 时，才回退为「流式 copy + 删除源」。禁止默认整文件 copy，避免大文件（如 10GB）在本机被复制一遍、占双倍空间且变慢。
8. 所有文件元数据写入 SQLite。
9. 大文件不进入 Node.js 内存，一律流式处理。

### 4.2 手机上传文件到电脑

流程：

```text
手机选择文件
  ↓
Uppy Dashboard 加入上传队列
  ↓
@uppy/tus 发送 tus 创建上传请求
  ↓
@tus/server 接收上传
  ↓
@tus/file-store 保存到 storage/tus-tmp/
  ↓
上传完成触发 POST_FINISH 事件
  ↓
FileService 读取 tus metadata
  ↓
清理原始文件名
  ↓
生成 fileId
  ↓
移动文件到 storage/files/YYYY/MM/DD/<fileId>/
  ↓
计算 size、mime、sha256
  ↓
写入 files 表
  ↓
Socket.IO 广播 file.created
  ↓
电脑端文件列表自动刷新
```

### 4.3 电脑拖文件给手机下载

电脑端拖入文件时，流程与手机上传完全一致：

```text
电脑浏览器拖入文件
  ↓
Uppy Dashboard 接管文件
  ↓
@uppy/tus 上传到本机 Node.js 服务
  ↓
服务端保存并写入 SQLite
  ↓
Socket.IO 广播 file.created
  ↓
手机端文件列表出现新文件
  ↓
手机点击下载
```

说明：

浏览器网页无法直接把本机文件路径交给服务端，也不能绕过浏览器权限直接读取本地路径。因此电脑端拖文件本质上仍然是一次“浏览器到本机服务”的上传。这是浏览器环境下最稳妥、兼容性最高的方案。

### 4.4 文件下载

下载接口：

```http
GET /api/files/:fileId/download
```

服务端处理逻辑：

```text
1. 校验 session。
2. 查 SQLite files 表。
3. 检查文件是否存在、是否未删除。
4. 根据 relative_path 拼出真实路径。
5. 确认真实路径位于 storage/files/ 之内。
6. 设置 Content-Type。
7. 设置 Content-Disposition。
8. 设置 Accept-Ranges。
9. 流式返回文件。
```

下载时禁止这种接口：

```http
GET /download?path=C:\Users\xxx\Desktop\a.zip
```

原因：这类接口容易产生任意文件读取漏洞。

### 4.5 文件状态

文件状态建议使用：

```text
uploading     上传中
processing    上传完成，正在移动、计算 hash、写元数据
ready         可下载
deleted       已删除
failed        处理失败
```

数据库字段：

```text
status TEXT NOT NULL DEFAULT 'ready'
```

如果文件很大，计算 hash 可能需要时间。可以先进入 `processing`，完成后变为 `ready` 并广播 `file.ready`。

### 4.6 文件命名策略

用户原始文件名只用于展示，不直接作为真实文件名。

示例：

```text
原始文件名：春节照片 01.jpg
展示文件名：春节照片 01.jpg
真实目录：storage/files/2026/06/11/file_a8dX3pQk/
真实文件：payload
```

这样可以避免：

1. 同名覆盖。
2. 超长文件名。
3. 特殊字符。
4. 路径穿越。
5. 不同系统文件名兼容问题。

### 4.7 文件删除策略

建议使用软删除：

```text
DELETE /api/files/:fileId
```

处理：

```text
1. files.deleted_at = 当前时间
2. 文件移动到 storage/trash/
3. 广播 file.deleted
```

可配置：

```text
trashRetentionDays = 7
```

定期清理：

```text
超过保留期后删除真实文件
```

---

## 5. 文字同步设计（全文 + 版本号）

### 5.1 方案选择

文字同步使用自实现的轻量协议：

```text
全文快照 + 单调递增版本号，承载在 Socket.IO 通道上
```

不引入 CRDT（Yjs / Hocuspocus / y-codemirror.next）。

原因：

1. 目标场景是「多端共享一段文字」，极少出现两端逐字符同时编辑同一个 note。
2. CRDT 的价值在于字符级并发自动合并，但会引入一整条独立的 WebSocket 协同通道、服务端协同扩展和编辑器绑定，依赖与维护成本高。
3. 用「版本号」即可在并发写入时**检测**冲突并提示用户，从而避免静默覆盖（满足 REQ-037），成本远低于 CRDT。
4. 文字区是纯文本，受控 `<textarea>` 即可，无需富文本编辑器。

代价（已知并接受）：放弃字符级自动合并。若两端确实同时编辑同一 note，采用「后到者检测到版本落后 → 提示冲突，由用户决定覆盖或合并」，不做自动三方合并。

### 5.2 数据模型

每个可编辑文字区对应一个 note，支持多 note：

```text
noteId          = note_xxx
title           = 显示标题
content         = 当前全文（纯文本）
version         = 单调递增整数，每次成功写入 +1
archived        = 0 | 1
```

note 全文与版本号直接保存在业务库 `notes` 表，不需要额外的文档持久化扩展。

### 5.3 编辑同步流程

```text
用户在某端编辑 textarea
  ↓
本地防抖（约 300~500ms）
  ↓
通过 Socket.IO 发送 note.update { noteId, baseVersion, content }
  ↓
服务端校验 session、校验 note 未归档
  ↓
比较 baseVersion 与 notes.version
  ├─ 相等：接受 → version+1 → 写 notes.content/version → 广播 note.updated 给其他设备
  └─ 落后：拒绝 → 回发 note.conflict { noteId, serverVersion, serverContent }
  ↓
其他设备收到 note.updated：
  ├─ 本地编辑器无未保存改动：直接用新全文替换，更新 baseVersion
  └─ 本地正在输入（dirty）：不打断输入，顶部显示「有新版本，点此查看/合并」横幅
```

要点：

1. 接收端在「本地干净」时才直接替换全文，避免重置正在输入的光标。
2. 接收端在「本地 dirty」时只提示，由用户决定是否拉取最新版本，避免静默覆盖本地未保存内容。
3. 发送端始终带上 `baseVersion`，服务端据此判定是否冲突。

### 5.4 持久化

业务数据库维护 note：

```text
notes 表：
  id
  title
  content            当前全文（纯文本）
  version            当前版本号
  archived
  archived_at
  created_at
  updated_at
```

写入策略：

```text
note.update 成功 → 在一次 SQLite 写入中更新 content / version / updated_at
```

不再需要 `@hocuspocus/extension-sqlite` 或单独的 Yjs 状态表。`content` 字段同时用于：列表预览、刷新页面后的全量恢复、归档快照来源。

### 5.5 归档设计

归档接口：

```http
POST /api/notes/:noteId/archive
```

归档流程（顺序固定为「先锁 → 再读 → 再写 → 广播」，规避归档竞态）：

```text
1. 校验 session。
2. 在内存中将该 noteId 标记为「归档中/锁定」，此后 note.update 一律拒绝写入（返回 NOTE_ARCHIVED）。
3. 读取 notes.content 与 notes.version 作为快照。
4. 在一个 SQLite transaction 中：
   - 插入 note_archives（content = 快照、version = 快照版本）
   - notes.archived = 1
   - notes.archived_at = 当前时间
5. 解除内存锁定（此时 archived=1 已落库，后续写入由归档状态拦截）。
6. Socket.IO 广播 note.archived { noteId, archiveId }。
7. 前端收到后切换为只读视图，显示复制按钮。
```

因为「锁定」发生在读取快照之前，所以快照与最终落库之间不会再有新的成功写入，归档内容与各端看到的内容一致。

### 5.6 归档后只读保证

只读必须由服务端保证，不能只靠前端禁用输入框。

服务端策略：

1. Socket.IO `note.update` 处理器在写入前检查 `notes.archived`，已归档则拒绝并返回 `NOTE_ARCHIVED`。
2. 所有 REST 编辑接口同样检查 `archived`。
3. 已归档的 note 不再广播 `note.updated`。
4. 前端只展示只读内容和复制按钮（仅为体验层，非安全边界）。

### 5.7 归档查看

归档记录接口：

```http
GET /api/note-archives
GET /api/note-archives/:archiveId
```

返回：

```json
{
  "id": "archive_xxx",
  "noteId": "note_xxx",
  "title": "临时文本",
  "content": "归档时的完整文本",
  "createdAt": "2026-06-11T10:00:00.000Z"
}
```

归档视图只走普通 REST 获取纯文本，不连接任何实时编辑通道。

---

## 6. 二维码配对与会话设计

### 6.1 配对原则

二维码不能只放裸 IP 地址。二维码链接必须包含短期配对码。

推荐链接：

```text
http://192.168.1.23:3030/pair?code=<pairCode>
```

配对码特性：

```text
长度：8~12 位 URL-safe 随机字符串
有效期：5~10 分钟
用途：只用于换取 session
存储：只保存 hash，不保存明文
使用次数：可配置为一次性或有效期内多次
```

### 6.2 配对流程

```text
电脑端打开首页
  ↓
POST /api/pair-codes
  ↓
服务端生成 pairCode
  ↓
电脑端显示二维码
  ↓
手机扫码访问 /pair?code=xxx
  ↓
服务端校验 pairCode
  ↓
服务端创建 session + device
  ↓
设置 HttpOnly Cookie
  ↓
手机跳转到 /
  ↓
Socket.IO 连接自动携带 Cookie
```

### 6.3 可选人工确认

为了提高安全性，可以启用人工确认模式：

```text
手机扫码
  ↓
电脑端弹出：
  “iPhone Safari 请求连接，是否允许？”
  ↓
用户点击允许
  ↓
手机获得 session
```

配置项：

```json
{
  "pairing": {
    "requireHostApproval": true
  }
}
```

### 6.4 Session Cookie

推荐使用 Cookie 而不是把 access token 暴露给前端 JS。

Cookie 设置：

```text
HttpOnly = true
SameSite = Lax
Secure = false   // HTTP 局域网模式
Secure = true    // HTTPS 模式
Path = /
Max-Age = 24h 或 本次启动有效
```

如果启用 HTTPS，则使用 Secure Cookie。

### 6.5 设备管理

设备信息：

```text
deviceId
sessionId
name
userAgent
ip
firstSeenAt
lastSeenAt
revokedAt
```

电脑端展示：

```text
已连接设备：
- Mac Chrome，本机
- iPhone Safari，192.168.1.45
- Android Chrome，192.168.1.52
```

支持操作：

```text
踢出设备
踢出全部手机设备
重新生成二维码
停止共享
```

---

## 7. 安全设计

### 7.1 网络访问限制

默认只允许局域网地址访问。

允许来源：

```text
127.0.0.1
::1
10.0.0.0/8
172.16.0.0/12
192.168.0.0/16
169.254.0.0/16
```

拒绝公网来源：

```text
remoteAddress 不在 allowlist 内 → 403
```

配置：

```json
{
  "network": {
    "allowPublicNetwork": false
  }
}
```

### 7.2 Host 与 Origin 检查

所有非 GET API 检查：

```text
Origin
Host
Sec-Fetch-Site
```

策略：

```text
Origin 必须是当前服务 origin
无 Origin 的非浏览器请求可按配置拒绝
禁止任意跨站 POST
```

### 7.3 API 权限

所有接口分为：

```text
public:
  GET /
  GET /pair
  GET /assets/*
  POST /api/pair-codes   // 仅 localhost 或已有 host session

authenticated:
  /api/files/*
  /api/notes/*
  /api/uploads/*
  /api/devices/*
  /socket.io/*
```

### 7.4 文件路径安全

必须保证：

1. 不接受客户端传入保存路径。
2. 不接受 `../`。
3. 下载只接受 fileId。
4. 服务端通过 fileId 查询 relative_path。
5. 使用 `path.resolve()` 得到真实路径。
6. 确认真实路径以 storage 根目录开头。
7. 原始文件名只用于 Content-Disposition，不用于真实路径。
8. 使用 sanitize-filename 清理展示名。

### 7.5 上传限制

配置项：

```json
{
  "upload": {
    "maxFileSizeBytes": 10737418240,
    "maxConcurrentUploadsPerDevice": 3,
    "maxTotalActiveUploads": 10,
    "allowedExtensions": [],
    "blockedExtensions": [".exe", ".bat", ".cmd", ".ps1", ".scr"]
  }
}
```

说明：

1. blockedExtensions 默认只做提示和二次确认，不一定强制禁止。
2. 即使允许上传可执行文件，也不能自动打开。
3. 大小限制由 @tus/server、业务逻辑和磁盘空间检查共同处理。

### 7.6 速率限制

建议限制：

```text
POST /api/pair-codes      每分钟 10 次
POST /api/session         每分钟 20 次
DELETE /api/files/*       每分钟 60 次
普通 API                 每分钟 300 次
```

上传速率不使用普通 rate-limit 卡死，而是用：

```text
并发数限制
单文件大小限制
剩余磁盘空间检查
```

### 7.7 HTTPS

局域网内 HTTP 可以满足文件上传、下载、WebSocket 和二维码访问。

如果需要更强安全性或未来要使用浏览器安全上下文能力，可以提供 HTTPS 模式：

```text
https.enabled = true
https.certPath = ./certs/lan.pem
https.keyPath = ./certs/lan-key.pem
```

但手机访问自签证书会有信任成本，因此 HTTPS 作为可配置增强项，不作为强制要求。

---

## 8. 数据库设计

### 8.1 files

```sql
CREATE TABLE files (
  id TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  stored_dir TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  relative_path TEXT NOT NULL,
  size INTEGER NOT NULL,
  mime_type TEXT,
  sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'ready',
  source_device_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_files_created_at ON files(created_at);
CREATE INDEX idx_files_status ON files(status);
```

### 8.2 uploads

```sql
CREATE TABLE uploads (
  id TEXT PRIMARY KEY,
  tus_upload_id TEXT NOT NULL,
  file_id TEXT,
  original_name TEXT,
  size INTEGER,
  mime_type TEXT,
  status TEXT NOT NULL,
  source_device_id TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  failed_at TEXT,
  error_message TEXT
);

CREATE UNIQUE INDEX idx_uploads_tus_upload_id ON uploads(tus_upload_id);
```

### 8.3 pair_codes

```sql
CREATE TABLE pair_codes (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  used_by_device_id TEXT
);

CREATE INDEX idx_pair_codes_expires_at ON pair_codes(expires_at);
```

### 8.4 sessions

```sql
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'device',
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT
);

CREATE UNIQUE INDEX idx_sessions_token_hash ON sessions(token_hash);
```

### 8.5 devices

```sql
CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  name TEXT,
  user_agent TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT,
  revoked_at TEXT,
  FOREIGN KEY(session_id) REFERENCES sessions(id)
);

CREATE INDEX idx_devices_session_id ON devices(session_id);
```

### 8.6 notes

```sql
CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  title TEXT,
  content TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_notes_archived ON notes(archived);
```

说明：`content` 为当前全文纯文本，`version` 为单调递增版本号；不再需要 Hocuspocus 的 `doc_name` 或单独的 Yjs 状态表。

### 8.7 note_archives

```sql
CREATE TABLE note_archives (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  created_by_device_id TEXT,
  FOREIGN KEY(note_id) REFERENCES notes(id)
);

CREATE INDEX idx_note_archives_note_id ON note_archives(note_id);
CREATE INDEX idx_note_archives_created_at ON note_archives(created_at);
```

### 8.8 settings

```sql
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

---

## 9. 本地目录结构

### 9.1 运行数据目录

```text
runtime/
  data/
    app.db
    app.db-wal
    app.db-shm
  storage/
    tus-tmp/        // tus 临时分片，与 files/ 同分区以便 rename
    files/
      2026/
        06/
          11/
            file_a8dX3pQk/
              payload
    trash/
  logs/
    app.log
    error.log
  config/
    config.json
```

### 9.2 项目源码目录

```text
lan-transfer/
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  tsconfig.json

  apps/
    server/
      src/
        main.ts
        config/
          index.ts
          schema.ts
        db/
          index.ts
          migrations/
          schema.sql
        http/
          app.ts
          middleware/
            auth.ts
            origin-check.ts
            lan-only.ts
            error-handler.ts
          routes/
            server.routes.ts
            pair.routes.ts
            files.routes.ts
            notes.routes.ts
            devices.routes.ts
        upload/
          tus-server.ts
          upload-events.ts
          file-finalizer.ts
        socket/
          socket-server.ts
          auth.ts
          file-events.ts
          device-events.ts
          note-events.ts
          note-sync.ts        // 全文 + 版本号同步处理、冲突检测
          archive-lock.ts     // 归档时的内存锁定，拦截写入
        services/
          file.service.ts
          note.service.ts
          archive.service.ts
          pair.service.ts
          session.service.ts
          device.service.ts
          settings.service.ts
        utils/
          local-ip.ts
          token.ts
          safe-path.ts
          sanitize-name.ts
          hash.ts
          time.ts
          qrcode.ts
          disk-space.ts

    web/
      src/
        main.tsx
        App.tsx
        api/
          client.ts
          query.ts
        socket/
          socket.ts
          noteSync.ts         // 文字全文同步、本地脏标记、冲突横幅
        upload/
          uppy.ts
        store/
          deviceStore.ts
          fileStore.ts
          noteStore.ts
        pages/
          HomePage.tsx
          PairPage.tsx
          ArchivePage.tsx
        components/
          QrPanel.tsx
          AddressSelector.tsx
          DeviceList.tsx
          FileDropZone.tsx
          UploadQueue.tsx
          FileList.tsx
          SharedTextEditor.tsx
          ArchiveList.tsx
          ReadOnlyTextView.tsx
          SettingsPanel.tsx
```

---

## 10. REST API 设计

### 10.1 服务信息

```http
GET /api/server/info
```

返回：

```json
{
  "serverId": "srv_xxx",
  "version": "1.0.0",
  "addresses": [
    "http://192.168.1.23:3030",
    "http://10.0.0.5:3030"
  ],
  "activeAddress": "http://192.168.1.23:3030"
}
```

### 10.2 生成二维码

```http
POST /api/pair-codes
```

仅允许电脑本机或已授权 host session 调用。

返回：

```json
{
  "pairCodeId": "pair_xxx",
  "url": "http://192.168.1.23:3030/pair?code=K8n7a2Pq",
  "expiresAt": "2026-06-11T10:10:00.000Z"
}
```

### 10.3 配对

```http
POST /api/pair
Content-Type: application/json
```

请求：

```json
{
  "code": "K8n7a2Pq",
  "deviceName": "iPhone Safari"
}
```

响应：

```json
{
  "ok": true,
  "device": {
    "id": "dev_xxx",
    "name": "iPhone Safari"
  }
}
```

响应同时设置 HttpOnly Cookie。

### 10.4 文件列表

```http
GET /api/files?status=ready
```

返回：

```json
{
  "items": [
    {
      "id": "file_xxx",
      "displayName": "photo.jpg",
      "size": 2459012,
      "mimeType": "image/jpeg",
      "sha256": "abc...",
      "status": "ready",
      "createdAt": "2026-06-11T10:00:00.000Z",
      "downloadUrl": "/api/files/file_xxx/download"
    }
  ]
}
```

### 10.5 文件下载

```http
GET /api/files/:fileId/download
```

响应头：

```http
Content-Type: application/octet-stream
Content-Disposition: attachment; filename*=UTF-8''photo.jpg
Accept-Ranges: bytes
```

### 10.6 文件删除

```http
DELETE /api/files/:fileId
```

返回：

```json
{
  "ok": true
}
```

### 10.7 文件重命名

```http
PATCH /api/files/:fileId
Content-Type: application/json
```

请求：

```json
{
  "displayName": "新的展示文件名.zip"
}
```

说明：只改展示名，不改真实磁盘路径。

### 10.8 Note 列表

```http
GET /api/notes
```

返回：

```json
{
  "items": [
    {
      "id": "note_xxx",
      "title": "临时文本",
      "archived": false,
      "version": 12,
      "contentPreview": "hello...",
      "updatedAt": "2026-06-11T10:00:00.000Z"
    }
  ]
}
```

### 10.9 创建 Note

```http
POST /api/notes
```

请求：

```json
{
  "title": "临时文本"
}
```

### 10.9.1 获取单个 Note 全文

```http
GET /api/notes/:noteId
```

用途：进入页面、刷新、Socket 重连后拉取全量内容作为兜底。

返回：

```json
{
  "id": "note_xxx",
  "title": "临时文本",
  "content": "当前完整文本",
  "version": 12,
  "archived": false,
  "updatedAt": "2026-06-11T10:00:00.000Z"
}
```

### 10.9.2 更新 Note 全文（REST 兜底）

```http
PUT /api/notes/:noteId
Content-Type: application/json
```

主同步路径走 Socket.IO（见 11.6），此 REST 接口作为兜底（如 WebSocket 不可用）。语义与 Socket 一致：携带 `baseVersion` 做冲突检测。

请求：

```json
{
  "baseVersion": 12,
  "content": "新的完整文本"
}
```

成功返回：

```json
{
  "ok": true,
  "version": 13
}
```

版本冲突返回 409：

```json
{
  "error": {
    "code": "NOTE_VERSION_CONFLICT",
    "message": "内容已被其他设备更新",
    "serverVersion": 14,
    "serverContent": "服务端最新文本"
  }
}
```

note 已归档时返回 `NOTE_ARCHIVED`。

### 10.10 归档 Note

```http
POST /api/notes/:noteId/archive
```

返回：

```json
{
  "ok": true,
  "archiveId": "archive_xxx"
}
```

### 10.11 归档列表

```http
GET /api/note-archives
GET /api/note-archives/:archiveId
```

---

## 11. Socket.IO 事件设计

Socket.IO 用于系统事件**和文字内容同步**，不用于文件内容传输（文件本体走 tus/HTTP）。

### 11.1 连接认证

客户端连接：

```ts
io("/", {
  withCredentials: true,
});
```

服务端认证：

```text
读取 Cookie
校验 session
读取 device
socket.data.deviceId = device.id
socket.join("main")
```

### 11.2 设备事件

服务端广播：

```text
device.online
device.offline
device.updated
device.revoked
```

payload：

```json
{
  "deviceId": "dev_xxx",
  "name": "iPhone Safari",
  "lastSeenAt": "2026-06-11T10:00:00.000Z"
}
```

### 11.3 文件事件

```text
file.created
file.ready
file.updated
file.deleted
upload.processing
upload.failed
```

示例：

```json
{
  "fileId": "file_xxx",
  "displayName": "photo.jpg",
  "size": 2459012,
  "status": "ready"
}
```

### 11.4 Note 元事件

```text
note.created
note.updatedMeta      // 标题变化等
note.archived
archive.created
```

### 11.5 Note 内容同步事件

客户端 → 服务端：

```text
note.update           // { noteId, baseVersion, content }
```

服务端 → 客户端：

```text
note.updated          // { noteId, version, content, byDeviceId }   广播给其他设备
note.conflict         // { noteId, serverVersion, serverContent }   仅回发给提交者
```

规则：

1. 服务端校验 session 与 `notes.archived`，已归档返回错误（`NOTE_ARCHIVED`）。
2. `baseVersion === notes.version` → 接受、`version+1`、写库、广播 `note.updated`。
3. `baseVersion < notes.version` → 回发 `note.conflict`，不写库、不广播。
4. 接收端应用 `note.updated`：本地干净则直接替换全文并更新 `baseVersion`；本地 dirty 则显示「有新版本」横幅，不静默覆盖。

### 11.6 重连策略

客户端 Socket.IO 重连后必须主动拉全量状态：

```text
GET /api/files
GET /api/notes
GET /api/notes/:noteId   // 重新对齐当前 note 的 content 与 version
GET /api/devices
```

原因：实时事件可能在断线期间丢失，REST 全量拉取作为最终一致性兜底；重连后用服务端 `version` 重置本地 `baseVersion`。

---

## 12. 文字同步协议细节（全文 + 版本号）

### 12.1 客户端状态

每个打开的 note 在前端维护：

```text
content        编辑器当前文本
baseVersion    最近一次与服务端对齐的版本号
dirty          本地是否有未提交改动
```

连接复用现有 Socket.IO（`withCredentials: true`，Cookie 自动携带 session），不另开 WebSocket。

### 12.2 提交（防抖 + 乐观版本）

```text
1. 用户输入 → dirty = true。
2. 防抖 300~500ms 后发送 note.update { noteId, baseVersion, content }。
3. 服务端接受 → 回 ack { version } → 前端 baseVersion = version、dirty = false。
4. 服务端冲突 → 回 note.conflict { serverVersion, serverContent }：
   - 顶部提示「内容已被其他设备更新」。
   - 提供「用对方版本覆盖我」或「保留我的、再提交一次（baseVersion = serverVersion）」。
```

### 12.3 接收（避免打断输入）

```text
收到 note.updated { version, content }：
  ├─ dirty == false：直接替换 content，baseVersion = version。
  └─ dirty == true ：不替换，显示「有新版本，点此查看/合并」横幅，
                     由用户选择丢弃本地或手动合并。
```

要点：永远不要在用户正在输入时静默替换文本框（会丢内容、跳光标）。这是放弃 CRDT 后唯一需要前端认真处理的体验细节。

### 12.4 服务端写入与一致性

```text
note.update 处理：
  1. 校验 session。
  2. 若 note 处于「归档中锁定」或 archived=1 → 拒绝（NOTE_ARCHIVED）。
  3. 读取当前 notes.version。
  4. baseVersion != version → note.conflict（携带最新 content/version）。
  5. baseVersion == version → 单条 SQL 原子更新 content/version+1/updated_at，
     广播 note.updated 给同房间其他设备，回 ack 给提交者。
```

并发同版本提交由「读取-比较-写入」串行化保证：SQLite 写为串行，第二个相同 `baseVersion` 的提交在第一个提交后会因版本已 +1 而判定冲突，不会互相覆盖。

### 12.5 归档实现细节

归档直接读 `notes.content`，无需从任何文档对象提取：

```text
1. 内存锁定 noteId（拦截后续 note.update）。
2. 读取 notes.content / notes.version 作为快照。
3. 事务内：insert note_archives(content, version) + notes.archived=1 + archived_at。
4. 解锁。
5. 广播 note.archived。
6. 客户端切只读视图 + 复制按钮。
```

---

## 13. 前端页面设计

### 13.1 电脑端首页

布局：

```text
顶部：
  - 服务状态
  - 当前局域网地址
  - 停止共享
  - 设置

左侧：
  - 二维码
  - 重新生成二维码
  - 已连接设备列表

中间：
  - 文件拖拽上传区域
  - 上传队列
  - 文件列表

右侧：
  - 共享文字编辑区
  - 归档按钮
  - 归档历史
```

### 13.2 手机端页面

布局：

```text
顶部：
  - 连接状态
  - 电脑名称
  - 当前设备名称

主体：
  - 上传文件按钮
  - 上传队列
  - 可下载文件列表
  - 共享文字编辑区
  - 归档历史入口
```

### 13.3 交互要求

1. 移动端按钮高度不低于 44px。
2. 上传进度必须显示百分比、速度、剩余时间。
3. 上传失败时显示“继续上传”。
4. 网络断开时顶部显示明显状态。
5. 文件列表支持按时间排序。
6. 文件大小使用人类可读格式。
7. 归档后编辑器立即变只读。
8. 归档文本提供“一键复制”。
9. 删除文件需要二次确认。
10. 大文件下载提示使用系统浏览器下载能力。

---

## 14. 配置设计

配置文件：

```text
runtime/config/config.json
```

示例：

```json
{
  "server": {
    "host": "0.0.0.0",
    "port": 3030,
    "publicBaseUrl": ""
  },
  "network": {
    "allowPublicNetwork": false,
    "preferredAddress": ""
  },
  "storage": {
    "rootDir": "./runtime/storage",
    "trashRetentionDays": 7
  },
  "upload": {
    "maxFileSizeBytes": 10737418240,
    "maxConcurrentUploadsPerDevice": 3,
    "maxTotalActiveUploads": 10
  },
  "pairing": {
    "pairCodeTtlSeconds": 600,
    "requireHostApproval": true
  },
  "session": {
    "ttlSeconds": 86400
  },
  "security": {
    "originCheck": true,
    "lanOnly": true,
    "rateLimit": true
  },
  "https": {
    "enabled": false,
    "certPath": "",
    "keyPath": ""
  },
  "logs": {
    "level": "info"
  }
}
```

配置校验：

```text
使用 Zod 校验 config.json
启动时如果配置非法，直接退出并打印明确错误
```

---

## 15. 启动流程

```text
1. 读取 config.json。
2. 用 Zod 校验配置。
3. 创建 runtime 目录。
4. 初始化 SQLite。
5. 开启 WAL 模式。
6. 执行数据库迁移。
7. 初始化 Express。
8. 注册安全中间件。
9. 注册 REST API。
10. 初始化 @tus/server。
11. 初始化 Socket.IO（含文件/设备事件与文字同步处理器）。
12. 枚举局域网 IPv4 地址。
13. 启动 HTTP server。
14. 控制台打印 localhost 和局域网访问地址。
```

启动日志示例：

```text
LAN Transfer started

Local:
  http://localhost:3030

LAN:
  http://192.168.1.23:3030
  http://10.0.0.5:3030

Storage:
  /Users/haiwei/lan-transfer/runtime/storage
```

---

## 16. 依赖安装建议

### 16.1 后端依赖

```bash
pnpm add express socket.io @tus/server @tus/file-store
pnpm add better-sqlite3 zod pino pino-http helmet express-rate-limit
pnpm add nanoid qrcode sanitize-filename mime-types cookie cookie-parser
pnpm add content-disposition send
```

说明：文字同步为自实现的「全文 + 版本号」协议，复用 socket.io，无需 Hocuspocus / Yjs 相关依赖。

### 16.2 前端依赖

```bash
pnpm add react react-dom
pnpm add @uppy/core @uppy/dashboard @uppy/tus
pnpm add socket.io-client
pnpm add zustand @tanstack/react-query
```

说明：文字编辑区使用受控 `<textarea>`，不引入 CodeMirror / Yjs / Hocuspocus provider。

### 16.3 开发依赖

```bash
pnpm add -D typescript tsx vite @vitejs/plugin-react
pnpm add -D eslint prettier vitest
pnpm add -D @types/node @types/express @types/cookie-parser @types/better-sqlite3
```

---

## 17. 错误处理设计

### 17.1 API 错误格式

统一返回：

```json
{
  "error": {
    "code": "FILE_NOT_FOUND",
    "message": "文件不存在或已删除",
    "requestId": "req_xxx"
  }
}
```

常见错误码：

```text
UNAUTHORIZED
FORBIDDEN
PAIR_CODE_EXPIRED
PAIR_CODE_INVALID
DEVICE_REVOKED
FILE_NOT_FOUND
FILE_TOO_LARGE
UPLOAD_FAILED
NOTE_ARCHIVED
NOTE_VERSION_CONFLICT
NOTE_NOT_FOUND
INVALID_PAYLOAD
NETWORK_NOT_ALLOWED
INTERNAL_ERROR
```

### 17.2 前端错误展示

1. 顶部全局错误条：网络断开、服务不可用。
2. 上传队列内错误：单个文件失败、可继续上传。
3. 对话框错误：删除失败、归档失败。
4. 编辑器错误：归档后尝试编辑、权限失效。

---

## 18. 日志与审计

### 18.1 日志内容

记录：

```text
服务启动/停止
局域网地址
设备连接/断开
配对成功/失败
上传开始/完成/失败
文件删除
note 归档
鉴权失败
Origin 检查失败
未授权访问
```

不记录：

```text
文件内容
文字编辑区完整内容
session token 明文
pairCode 明文
```

### 18.2 日志格式

使用 JSON Lines：

```json
{"level":"info","time":"2026-06-11T10:00:00.000Z","event":"file.created","fileId":"file_xxx","size":2459012}
```

---

## 19. 性能设计

### 19.1 上传性能

1. tus 上传直接写临时文件。
2. 不把文件读入内存。
3. 单设备限制并发上传数量。
4. 总上传数限制避免磁盘 IO 被打满。
5. 上传完成后再做 hash 和元数据写入。
6. 大文件 hash 可进入 processing 状态，完成后再 ready。

### 19.2 下载性能

1. 使用 Node.js stream。
2. 支持 Range 请求。
3. 不缓存整个文件。
4. 下载接口按 fileId 查库后再返回。
5. 大文件下载不走 Socket.IO。

### 19.3 数据库性能

1. SQLite 开启 WAL。
2. 元数据写入使用 transaction。
3. 高频 note plain text 更新做节流。
4. 文件列表分页或限制最近 N 条。
5. 删除使用软删除，后台定期清理。

SQLite 初始化建议：

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

---

## 20. 测试方案

### 20.1 功能测试

1. 电脑打开网页，二维码正常显示。
2. 手机扫码后可以配对。
3. 未扫码设备访问 API 被拒绝。
4. 手机上传小文件，电脑端看到文件。
5. 手机上传大文件，中断后可以恢复。
6. 电脑拖入文件，手机端可以下载。
7. 删除文件后两端列表同步。
8. 重命名文件后两端列表同步。
9. 手机编辑文字，电脑实时同步。
10. 电脑编辑文字，手机实时同步。
11. 两端同时编辑文字，后提交方收到版本冲突提示，本地内容不被静默覆盖。
12. 归档后两端变只读。
13. 归档后刷新页面仍然只读。
14. 归档文本可以复制。

### 20.2 安全测试

1. 无 Cookie 访问 `/api/files` 返回 401。
2. 过期 pairCode 不能配对。
3. 被踢出的设备不能继续访问。
4. 非局域网来源被拒绝。
5. 非法 Origin 的 POST 被拒绝。
6. 下载接口传不存在 fileId 返回 404。
7. 尝试路径穿越不能读到 storage 外文件。
8. 上传超大文件被拒绝。
9. 上传奇怪文件名不会破坏目录结构。
10. 向已归档 note 提交 note.update（或 PUT /api/notes/:id）被服务端拒绝（NOTE_ARCHIVED）。

### 20.3 兼容性测试

浏览器：

```text
Chrome Desktop
Edge Desktop
Safari iOS
Chrome Android
Safari macOS
```

网络：

```text
同一 Wi-Fi
电脑有多个网卡
手机切换网络后重连
路由器开启客户端隔离
电脑防火墙开启
```

### 20.4 大文件测试

测试文件：

```text
100MB
1GB
5GB
10GB
```

测试项：

```text
上传进度
暂停
断点续传
页面刷新后恢复
手机锁屏后恢复能力
上传完成后 hash
下载速度
磁盘空间不足
```

---

## 21. 交付清单

最终交付应包含：

```text
1. Node.js 服务端源码
2. React 前端源码
3. SQLite schema 和 migrations
4. 默认 config.json
5. 启动脚本
6. 构建脚本
7. README
8. 安全说明
9. 测试用例
10. 依赖锁文件 pnpm-lock.yaml
```

运行命令：

```bash
pnpm install
pnpm build
pnpm start
```

开发命令：

```bash
pnpm dev
```

---

## 22. 推荐实现顺序

虽然这是最终版方案，但实际开发仍建议按依赖关系实现：

```text
1. 项目骨架、配置、日志、SQLite。
2. Express 静态页面和 REST 基础接口。
3. 局域网 IP 枚举和二维码配对。
4. Session、Cookie、设备管理。
5. @tus/server 上传链路。
6. Uppy 前端上传界面。
7. 文件元数据、下载、删除、重命名。
8. Socket.IO 文件和设备事件。
9. Socket.IO「全文 + 版本号」文字同步与冲突处理。
10. 归档、只读、复制。
11. 安全检查：LAN only、Origin、限流、路径安全。
12. 大文件、断线、重连、兼容性测试。
```

---

## 23. 关键设计结论

1. 文件本体走 tus over HTTP，不走 WebSocket。
2. 文件状态广播走 Socket.IO。
3. 文字同步走「全文 + 版本号」协议（复用 Socket.IO），用版本号检测冲突避免静默覆盖，不引入 CRDT。
4. 归档只读必须服务端强制（写入处校验 archived），前端禁用只是体验层。
5. 二维码只用于短期配对，不能是永久访问令牌。
6. 下载接口只接受 fileId，不接受 path。
7. 存储层使用 SQLite + 本地文件系统，简单可靠。
8. 不做桌面化，保持 Node.js 服务 + 浏览器访问的模式。
9. 局域网工具也要做鉴权、Origin 检查、路径安全和设备踢出。
10. 文件默认支持大文件断点续传；finalize 用 rename 不用 copy。
11. 实时通道精简为两套：Socket.IO（事件 + 文字）与 tus/HTTP（文件本体）。

---

## 24. 参考资料

以下资料用于确认技术选型和能力边界，访问日期：2026-06-11。

1. Node.js Release Schedule  
   https://github.com/nodejs/Release/blob/main/schedule.json

2. Express 官方文档  
   https://expressjs.com/

3. Socket.IO Rooms 文档  
   https://socket.io/docs/v4/rooms/

4. tus 官方网站  
   https://tus.io/

5. @tus/server npm  
   https://www.npmjs.com/package/@tus/server

6. @tus/file-store npm  
   https://www.npmjs.com/package/@tus/file-store

7. Uppy Tus 文档  
   https://uppy.io/docs/tus/

8. Socket.IO Acknowledgements 文档（用于 note.update 的 ack）  
   https://socket.io/docs/v4/emitting-events/#acknowledgements

9. better-sqlite3 npm  
   https://www.npmjs.com/package/better-sqlite3

10. Multer 官方说明  
   https://expressjs.com/en/resources/middleware/multer/

说明：

1. 文件上传主链路选择 tus，因此 Multer/Busboy 不作为主上传方案，只作为背景参考。
2. 本版（1.1 混合档）文字同步为自实现协议，已移除 Yjs / Hocuspocus 相关依赖与参考资料。

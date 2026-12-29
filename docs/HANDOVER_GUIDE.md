# GSAI Project Manager 交接与运行指南

## 1. 交接结论

当前仓库是可运行、可交互、可在单浏览器内持久化的 React 前端原型，不是已经完成生产后端的业务系统。它适合用于需求确认、界面验收、字段和权限规则讨论，以及后续后端工程的契约基线。

已具备：

- 完整的多项目管理 UI 与演示业务闭环；
- 版本化 localStorage 数据恢复和迁移；
- IndexedDB 文件拖拽/上传与本机打开；
- 权限账号模拟、模块权限、项目范围和操作权限；
- 回款计算纯函数及自动化测试；
- Vite 开发/构建、Nginx 预览和 Docker 一键启动。

未具备：真实后端、共享数据库、生产认证、真实飞书/企业微信集成、服务端文件存储、真实机器人调度和生产可观测性。详见 `docs/OPEN_QUESTIONS.md`。

## 2. 环境要求

| 工具 | 要求 |
| --- | --- |
| Node.js | 22.13.0 或更高；交接验证使用 Node 24.19.0 |
| pnpm | 11.19.0 |
| 浏览器 | 现代 Chromium 浏览器可用于当前验证；正式支持矩阵待确认 |
| Docker（可选） | Docker Desktop/Engine 与 Compose v2 |

当前应用没有 `.env` 必填项，也不应在仓库中加入 token、私钥或真实客户数据。

## 3. 目录说明

```text
gsai-project-manager/
├─ app/
│  ├─ page.tsx                 # 领域类型、演示数据、根状态和业务视图
│  └─ globals.css              # 全局样式和 Tailwind 入口
├─ components/ui/              # 无业务语义的可复用 UI 原语
├─ hooks/                      # 跨页面 hooks
├─ lib/
│  ├─ receivables.ts           # 可测试的回款领域计算
│  └─ utils.ts                 # 通用样式工具
├─ tests/
│  └─ receivables.test.ts      # Node 内置测试运行器测试
├─ docs/
│  ├─ PRD.md
│  ├─ ARCHITECTURE.md
│  ├─ PROJECT_FIELD_SPEC.md
│  ├─ TRACEABILITY.md
│  ├─ OPEN_QUESTIONS.md
│  └─ HANDOVER_GUIDE.md
├─ handover/MANIFEST.md        # 交接包内容与结果记录
├─ scripts/                    # Windows 启停与 GitHub 辅助脚本
├─ docker/nginx.conf           # 静态服务、缓存和健康检查
├─ Dockerfile
├─ compose.yaml
├─ main.tsx                    # 浏览器应用入口
├─ index.html
├─ vite.config.ts
├─ tsconfig.json
├─ package.json
└─ pnpm-lock.yaml
```

## 4. 本地启动

### 4.1 开发模式

```powershell
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

访问：`http://127.0.0.1:5173/`。

开发服务器依赖当前终端进程；关闭终端或重启电脑后需重新运行。它没有必须启动的业务后端。

### 4.2 生产构建与静态预览

```powershell
pnpm run build
pnpm run preview
```

访问：`http://127.0.0.1:4173/`。

### 4.3 Docker 一键启动

```powershell
pnpm run docker:up
pnpm run docker:logs
```

访问：`http://127.0.0.1:5173/`；健康检查：`http://127.0.0.1:5173/healthz`。

停止：

```powershell
pnpm run docker:down
```

Windows 用户也可双击根目录 `启动Demo.cmd` / `停止Demo.cmd`。容器只绑定本机回环地址，不会直接对局域网或公网开放。

## 5. 验证

### 5.1 一键验证

```powershell
pnpm run verify
```

等价于：

1. `pnpm run typecheck`
2. `pnpm run test`
3. `pnpm run build`

代码格式/静态检查：

```powershell
pnpm run lint
pnpm run format
```

`format` 会改写文件，交接接收方应先检查工作区再运行。

### 5.2 冒烟验证清单

1. 页面加载后能看到项目总览。
2. 顶部切换 Demo 账号后，菜单、财务入口和项目列表变化。
3. 项目工作台能切换甘特、里程碑、任务、测试与验收、项目资料、项目款项、修改记录。
4. 修改任务状态后刷新页面，变更仍存在。
5. 上传一个非代码文件，保存后能点击打开；刷新后同一浏览器仍能打开。
6. 新增 GitHub 资料只要求仓库链接，不重复上传代码文件。
7. 登记确认到账后，本月预计收款减少；冲销后重新加回待收。
8. `pnpm run test` 的 4 个测试全部通过。

## 6. 数据、备份与重置

### 6.1 当前数据位置

- 领域元数据：浏览器 localStorage，key `delivery-command-demo-v10`。
- 文件本体：浏览器 IndexedDB，数据库 `gsai-project-file-cache-v1`，对象仓库 `project-files`。
- 容器：不保存业务数据；重建容器不会主动清除浏览器数据。

### 6.2 重置 Demo

在浏览器开发者工具中清除 `127.0.0.1:5173` 的站点数据，然后刷新。此操作会删除本机 Demo 修改和已上传文件，无法从应用内恢复；执行前先确认不需要保留。

不同端口、域名和浏览器拥有不同的站点存储，数据不会自动同步。

### 6.3 迁移提示

正式系统不应直接把 localStorage JSON 当数据库导入。应先：

1. 冻结目标服务端 schema 和 ID 规则；
2. 编写显式导出、校验、去重和映射程序；
3. 将文件 Blob 上传到正式文件服务，生成校验和；
4. 对金额、权限和审计记录做双人核对；
5. 在脱敏预演环境完成回滚演练。

## 7. 关键技术说明

### 7.1 状态与权限

根组件 `Home` 当前集中管理领域状态。有效权限由角色、个人允许、个人禁止计算，再叠加项目范围和资源操作规则。前端校验只是交互原型；生产后端必须按每次请求重新授权。

### 7.2 回款计算

`lib/receivables.ts` 是目前从超大页面抽出的第一个领域模块。计算函数显式接收基准日期，不读取隐式系统时间，便于北京时间调度、重算和自动化测试。

### 7.3 文件

Demo 的 Blob 存在 IndexedDB。生产建议保持页面字段契约，但把实现替换为上传会话、对象存储/文件服务器、病毒扫描、文件版本、短效下载 URL 和访问审计。

### 7.4 模板与快照

项目模板和标准里程碑是配置；项目创建时复制为快照。更改配置只影响后续新项目，不能隐式改写已存在项目。若需要升级存量项目，应新增“对比—选择变更—生成新快照—审计”的显式流程。

## 8. 生产化路线建议

### 阶段 A：决策冻结

- 关闭 `docs/OPEN_QUESTIONS.md` 中的阻断项。
- 冻结实体 ID、金额精度、日期/时区、审计、权限和文件边界。
- 用本 PRD 的 AC-001～AC-018 作为原型回归基线。

### 阶段 B：领域拆分与 API

- 将 `app/page.tsx` 按 `domain / adapters / features / app` 渐进拆分。
- 先迁移项目、计划、权限和财务领域；保留现有页面行为。
- 引入服务端事务、乐观锁、幂等键、软删除和审计事件。

### 阶段 C：身份、文件与消息

- 接飞书人员主源与 SSO，验证离职停用和账号合并。
- 接正式文件存储、扫描、预览、版本和下载鉴权。
- 接企业微信/飞书通知和卡片回调，加入队列、重试与死信。

### 阶段 D：迁移与上线

- 脱敏预演迁移、UAT、性能、安全、备份恢复与告警演练。
- 灰度发布；浏览器本地数据仅作为一次性迁移源，不再作为权威。
- 上线后保留原型只读快照或归档，不与生产数据双写。

## 9. 协作与发布

- GitHub `hopeoverseas/gsai-project-manager` 的 `main` 是协作基线。
- 从最新 `origin/main` 创建主题分支，通过 Pull Request 合并。
- 不提交 `.env*`、token、私钥、真实客户数据、`node_modules` 或本地工具目录。
- PR 至少执行 `pnpm run typecheck`、`pnpm run test` 和 `pnpm run build`。
- 修改 localStorage key、领域类型、金额或权限语义时，PR 必须附迁移与兼容说明。

## 10. 故障排查

| 现象 | 常见原因 | 处理 |
| --- | --- | --- |
| `ERR_CONNECTION_REFUSED` | 开发/容器服务未运行 | 运行 `pnpm dev` 或 `pnpm run docker:up` |
| 5173 端口被占用 | 其他进程/旧容器占用 | 先识别占用者，再停止明确目标；不要盲目结束所有 Node 进程 |
| 页面数据与预期不同 | localStorage 恢复了旧会话 | 先导出/确认，再清除本站点数据 |
| 文件打不开 | IndexedDB 被清除、权限被拒或换了浏览器/端口 | 在原浏览器/原地址检查；必要时重新上传 |
| Docker 启动失败 | Engine 未启动或首次 WSL 初始化未完成 | 打开 Docker Desktop 完成初始化，再重试 |
| 机器人工具不可见 | 当前宿主没有 `document.modelContext` | 使用页面手工操作；不影响普通浏览器运行 |

## 11. 交接接收确认

- [ ] 已阅读 `docs/PRD.md` 和 `docs/OPEN_QUESTIONS.md`
- [ ] 已在接收环境运行 `pnpm run verify`
- [ ] 已验证开发模式或 Docker 模式至少一种
- [ ] 已理解 localStorage/IndexedDB 不是生产数据源
- [ ] 已确认没有把演示数据当真实财务或客户数据
- [ ] 已为生产化阻断问题指定决策人和截止日期
- [ ] 已核对交接 ZIP 的 SHA-256

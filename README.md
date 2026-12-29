# GSAI Project Manager

面向出海业务团队的多项目管理工作台：统一查看客户项目与内部项目的项目组合、里程碑、任务、资源负载、自动跟进、模板与标准里程碑，并提供人员、角色和项目访问权限配置。

当前保留 React + Vite 本地原型，并新增独立的多人试用构建：Fastify API、PostgreSQL、飞书身份接入、服务端权限、共享文件隔离扫描。多人版尚未通过完整 PRD 与真实外部服务验收，不能据此开始真实业务试用。默认 dev/build 仍是原型；多人入口为 dev:api、dev:pilot、build:pilot。

2026-09-19 多人实施材料：[运行手册](docs/PILOT_RUNBOOK.md)、[双轨 97 项清单](docs/PILOT_PRD_CHECKLIST.md)、[实际验证与缺口](docs/PILOT_VALIDATION.md)、[新依赖评估](docs/PILOT_DEPENDENCIES.md)、[新增/修改文件](docs/PILOT_CHANGES.md)、[API 说明](docs/PILOT_API.md)。用户要求先完善代码，部署留到后续。2026-09-20 第二轮补齐审计前后对比与导出、我的任务与必交资料、检查模板与整改闭环、资料移交/版本/预览、回款字段与四卡、配置约束与 KPI、角色删除与成员版本、多项目甘特与资源明细；第三轮补齐人员资料与检索、标准节点/字段选项引用约束、模板节点排序与复制、资料筛选与拖拽上传、我的任务页内上传、甘特延期标记；工作区已迁移到 `D:\oa`。

2026-09-18 的实施基线为工作区上一级《项目管理系统功能模块PRD.docx》（正文 v1.0）。审查、逐项验收和变更清单分别见 [实施前审查](docs/IMPLEMENTATION_REVIEW.md)、[PRD 验收矩阵](docs/PRD_CHECKLIST.md)、[运行验证报告](docs/VALIDATION_REPORT.md) 和 [文件变更清单](docs/CHANGE_MANIFEST.md)。矩阵中的“部分完成”不能作为整项验收通过。

## 主要能力

- 项目组合总览、项目属性/主业务类型精确筛选和项目切换
- 回款总览、签约合同金额、分期应收、到账登记、冲销与月末/下月收款预测
- 含税合同额、确认实际到账后计入已收款、一个项目一种币种及多币种分别汇总
- 项目详情、里程碑计划、任务状态、甘特视图和变更记录
- 轻量交付验证：按业务类型带出固定检查模板，人工填写结果并上传截图、文件、链接或文字证据，异常可生成整改任务
- 项目资料中心：非代码文件必须选择或拖拽上传到系统，不再通过飞书或企业微信文件入口跳转；文件与项目/里程碑/任务关联，上传后可直接点击打开
- 文件存储策略可切换云对象存储、独立服务器或本地部署；当前文件实际均保存在本机浏览器 IndexedDB，这个切换不会上传至真实云服务。代码继续关联 GitHub 仓库、目录、Commit 或 Release
- 资源与自动跟进工作台，支持延迟模拟和进度确认
- 业务类型、项目模板、标准里程碑和字段选项配置
- 权限演示账号切换、角色模板、个人例外、项目范围过滤与权限审计
- 回款查看、分期调整、到账登记和到账冲销的独立操作权限
- 多状态项目筛选、跨项目任务筛选、人员新增/编辑/停用、真实 CSV 审计下载
- 本地自动化规则预览、动态周报草稿、模拟成功/失败/重试记录；没有真实消息投递或后台调度

## 技术栈与目录

- React 19、TypeScript、Vite、Tailwind CSS v4
- `app/page.tsx`：页面状态、演示数据和视图组件
- `components/ui/`：可复用的 UI 原语
- `hooks/`：跨视图的 React hooks
- `lib/`：通用工具函数
- `public/`：静态资源和 favicon
- `index.html` → `main.tsx` → `app/page.tsx`：浏览器入口链路

更完整的边界、数据流和发布说明见 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)。协作规则见 [`AGENTS.md`](AGENTS.md) 与 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 本地开发

环境要求：Node.js 22.13+、pnpm 11（推荐用 Corepack 管理）。

```powershell
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

浏览器访问 `http://127.0.0.1:5173`。生产构建和本地预览：

```powershell
pnpm build
pnpm preview
```

检查命令：

```powershell
pnpm run verify
pnpm run lint
```

`verify` 依次执行 Lint、单元/领域集成测试、类型检查与生产构建、Playwright 端到端测试。浏览器测试使用 4173 的生产预览，单 worker 和独立浏览器上下文，不读取用户日常浏览器的数据。Windows 默认使用已安装的 Edge；Linux/CI 先执行 `pnpm exec playwright install --with-deps chromium`。

```powershell
pnpm test
pnpm build
pnpm test:e2e
pnpm audit
```

`format` 会直接改写代码，请限定需要格式化的路径。测试报告位于 `playwright-report/` 和 `test-results/`，均不提交 Git。

本次 Windows 环境出现系统提交内存不足。必要时可设置 `$env:PNPM_MAX_WORKERS='1'`、`$env:RAYON_NUM_THREADS='1'`、`$env:GOMAXPROCS='1'` 并关闭不用的程序；类型检查需要约 640 MB 的 Node 堆上限，不宜把全部检查限制为 256 MB。不要把内存不足、浏览器资源不足或 Docker 连接中断记为测试通过。

本地元数据读取失败时会保留原始存储并停止覆盖，页面提供 JSON 备份下载；保存配额不足时也会显示提示。JSON 备份不包含 IndexedDB 文件字节，不能替代文件备份。权限控制用于演示交互，不是生产安全边界；生产认证、授权、审计不可篡改和共享存储仍需服务端实现。

`dist/`、`.next/`、`.vinext/` 和 `.wrangler/` 都是可再生成产物，不提交到 Git。

## 一键启动 Demo（推荐）

`127.0.0.1:5173` 是本机地址，只有本机存在正在运行的服务时才能访问。当前 Demo 是纯前端静态应用，并没有必须启动的业务后端；此前每天打不开，是因为临时的 Vite 开发或预览进程在电脑重启、终端关闭或任务结束后停止了。

仓库现已提供 Docker 容器化运行方式。Windows 用户第一次使用前安装 Docker Desktop，并在 Docker Desktop 设置中启用“登录 Windows 时启动”。之后直接双击仓库根目录的 [`启动Demo.cmd`](启动Demo.cmd)：

2026-09-18 本机验证中，Compose 配置检查通过，但完整镜像构建两次因 Docker daemon/BuildKit EOF 失败。以下是脚本预期流程，当前环境尚未完成容器部署验收；详情见 [`docs/VALIDATION_REPORT.md`](docs/VALIDATION_REPORT.md)。本地 Vite 启动、生产构建及浏览器测试已通过。

1. 脚本自动检查并启动 Docker Desktop；
2. 自动构建最新前端并启动 Nginx 容器；
3. 健康检查通过后自动打开 `http://127.0.0.1:5173/`；
4. 容器使用 `unless-stopped` 策略，Docker Desktop 重启后会自动恢复。

需要手动停止时，双击 [`停止Demo.cmd`](停止Demo.cmd)。命令行方式如下：

```powershell
pnpm run docker:up
pnpm run docker:logs
pnpm run docker:down
```

容器只监听本机回环地址，不会直接开放给局域网或互联网。用户编辑的数据仍保存在当前浏览器的 `localStorage`，重启或重建容器不会清空；清除浏览器站点数据或更换浏览器则不会自动同步。

如果首次运行提示 Docker 引擎未就绪，请从 Windows 开始菜单以管理员身份运行一次 Docker Desktop，完成许可确认或 WSL 初始化，等界面显示引擎已运行后再双击 `启动Demo.cmd`。这一步只用于 Docker Desktop 的首次系统初始化，不是 Demo 自身需要的后端配置。

## 协作与发布

GitHub 组织仓库是团队协作的基线：[`hopeoverseas/gsai-project-manager`](https://github.com/hopeoverseas/gsai-project-manager)。开始工作前先同步 `origin/main`，在主题分支上提交，通过 Pull Request 合并。

Sites 仅是可选的静态托管方式，本地开发、GitHub 协作和构建均不依赖原 Sites 工作区或其账号。任何公开发布前先完成 `pnpm run build`，并确认页面不含真实凭据、客户数据或未脱敏的个人信息。

## 数据与后续演进

当前数据只存在于浏览器本地，适合演示流程和单机原型。若要支持多人实时协作，应在不改变现有视图契约的前提下增加身份认证、服务端 API、持久化数据库、审计日志和权限校验，并将本地存储迁移逻辑作为独立适配层实现。

## 技术交接文档

- 最新本地业务基线：上级目录《项目管理系统功能模块PRD.docx》v1.0，2026-09-18；下面的技术 PRD 为 2026-09-17 的交接补充。
- [`docs/IMPLEMENTATION_REVIEW.md`](docs/IMPLEMENTATION_REVIEW.md)：实施前架构、复用评估和初始需求映射
- [`docs/PRD_CHECKLIST.md`](docs/PRD_CHECKLIST.md)：97 条业务需求逐项验收状态、代码映射和运行证据
- [`docs/VALIDATION_REPORT.md`](docs/VALIDATION_REPORT.md)：实际修改、验证命令、失败记录与剩余阻塞
- [`docs/CHANGE_MANIFEST.md`](docs/CHANGE_MANIFEST.md)：与原始交接包比较的修改、新增和删除文件
- [`docs/OPEN_SOURCE_EVALUATION.md`](docs/OPEN_SOURCE_EVALUATION.md)：依赖版本、许可证、官方链接与选型取舍
- [`docs/PRD.md`](docs/PRD.md)：基于 Demo 代码反推的完整技术 PRD
- [`docs/TRACEABILITY.md`](docs/TRACEABILITY.md)：需求、代码符号和验证方式映射
- [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md)：不得臆造、需要业务或技术决策的事项
- [`docs/HANDOVER_GUIDE.md`](docs/HANDOVER_GUIDE.md)：启动、测试、数据边界和生产化路线
- [`handover/MANIFEST.md`](handover/MANIFEST.md)：可交接压缩包的内容与排除项

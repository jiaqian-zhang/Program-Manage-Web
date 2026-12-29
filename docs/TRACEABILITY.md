# 需求与代码可追溯矩阵

> 行号以 2026-09-17 交接版本为参考；长期维护应优先使用“文件 + 符号名”定位。

## 1. 入口、技术栈与运行

| 事实 | 代码/配置出处 | 验证方式 |
| --- | --- | --- |
| 浏览器入口链路为 `index.html → main.tsx → app/page.tsx` | `index.html`、`main.tsx::createRoot`、`app/page.tsx::Home` | `pnpm dev` 打开 5173 |
| React 19 + TypeScript + Vite + Tailwind CSS v4 | `package.json`、`vite.config.ts`、`app/globals.css` | `pnpm run typecheck && pnpm run build` |
| 单页视图，不使用 URL 路由 | `app/page.tsx::ViewKey`、`Home` 中 `view` 状态 | 切换侧栏，URL 不变化 |
| Docker 使用 Node 多阶段构建和 Nginx 静态托管 | `Dockerfile`、`compose.yaml`、`docker/nginx.conf` | `pnpm run docker:up`，访问 `/healthz` |
| Docker 仅绑定本机 `127.0.0.1:5173` | `compose.yaml::ports` | `docker compose ps` |

## 2. 领域模型与业务模块

| 需求域 | 主要类型/函数/组件 | 说明 |
| --- | --- | --- |
| 项目组合 | `Project`、`PortfolioView`、`FinancePortfolioView`、`MultiProjectGantt` | 项目属性、主业务类型、状态、负责人、健康度筛选；进度与回款视图 |
| 项目工作台 | `ProjectView`、`ProjectWorkspaceTab`、`SingleProjectGantt` | 甘特、里程碑、任务、测试与验收、项目资料、项目款项、修改记录 |
| 里程碑 | `Milestone`、`MilestoneDialog`、`saveMilestone`、`deleteMilestone` | 项目快照内增改删，联动单/多项目甘特与修改记录 |
| 任务 | `Task`、`TaskDialog`、`TaskTable`、`saveTask`、`deleteTask` | 状态、负责人、交付要求、阻塞、依赖、子任务、资料关联 |
| 测试与验收 | `QualityCheck`、`QUALITY_CHECK_TEMPLATES`、`DependenciesPanel` | 按业务类型带模板，人工结果/证据，负责人复核，异常转整改任务 |
| 资料中心 | `ProjectDocument`、`DocumentCenterView`、`ProjectDocumentsPanel`、`DocumentStoragePolicy` | 非代码文件上传、业务上下文关联、GitHub 代码链接、权限和版本元数据 |
| 浏览器文件缓存 | `DEMO_FILE_DATABASE`、`cacheDemoProjectFile`、`openCachedProjectFile` | IndexedDB 保存 Demo 文件 Blob，localStorage 保存元数据 |
| 回款 | `ReceivablePlan`、`PaymentRecord`、`ProjectFinancePanel`、`FinancePortfolioView` | 含税合同额、分期、确认到账、冲销、本月/下月预测 |
| 回款计算 | `lib/receivables.ts::calculateReceivableSummary` | 已从页面抽为纯函数并由自动化测试覆盖 |
| 资源负载 | `ResourcesView` | 演示按净投入人日展示跨项目冲突 |
| 自动汇报 | `AutomationView` | 周五催更、周一周报和阻塞升级的交互演示；无服务端调度 |
| 项目配置 | `BusinessTypesView`、`ProjectTemplatesView`、`StandardMilestonesViewV2`、`FieldOptionsView`、`ConfigAuditViewV2` | 业务类型、模板、标准里程碑、选项和配置审计 |
| 人员权限 | `PeopleView`、`RolesView`、`ProjectAccessView`、`BindingsView`、`PermissionAuditView` | 角色、个人例外、项目授权、账号绑定、审计 |

## 3. 规则与安全边界

| 规则 | 出处 | 自动化覆盖 |
| --- | --- | --- |
| 状态仅五种：未开始/进行中/阻塞/已完成/已取消 | `ProjectStatus`、WebMCP `allowedStatuses` | 类型检查；工具运行时校验 |
| 业务类型精确匹配，AI 工作流不包含综合出海 | `Home::filteredProjects`（`businessTypeId === businessTypeFilter`） | 待补 UI 级测试（OQ/生产化） |
| 配置修改不重写历史项目，项目使用模板快照 | `buildMilestonesFromConfig`、`milestonePlans`、`docs/PROJECT_FIELD_SPEC.md` | 待补领域测试 |
| 财务操作权限拆分 | `PermissionKey`、`permissionLabels`、`effectivePermissionsFor` | 类型检查；待补服务端授权测试 |
| 项目范围为全部或显式授权项目 | `Home::accessibleProjects`、`canManageProject`、`canUpdateTask` | 待补服务端授权测试 |
| 个人禁止覆盖角色默认 | `effectivePermissionsFor` 中 `revokes` | 待补领域测试 |
| 已收款只统计“已确认” | `lib/receivables.ts::calculateReceivableSummary` | `tests/receivables.test.ts` |
| 冲销保留原记录并重算 | `PaymentRecord.status`、`reversePayment` | 回款纯函数测试覆盖不计入冲销记录 |
| 本月预计/下月预估按未收余额计算 | `lib/receivables.ts::calculateReceivableSummary` | `tests/receivables.test.ts` |

## 4. 持久化与对外能力

| 能力 | 出处 | 当前边界 |
| --- | --- | --- |
| 版本化页面状态 | `Home` 恢复/保存 effect，key `delivery-command-demo-v10` | 当前浏览器、当前设备，不支持多人共享 |
| 旧数据迁移 | `Home` 恢复 effect 兼容 v3～v9 | 仅客户端迁移，失败时回退内置数据 |
| 任务状态工具 | `Home` 中 `document.modelContext.registerTool({name:'update_task_status'})` | 宿主支持 WebMCP 时暴露；不是 HTTP API |
| 飞书同步 | `syncPeopleFromFeishu` | 仅 Demo 延时与状态更新，无真实网络请求 |
| 文件打开 | `openCachedProjectFile` / 外链打开 | 本地文件依赖 IndexedDB；GitHub 依赖链接权限 |
| REST/GraphQL API | 无 | 生产后端待设计，见 OQ-001/OQ-030 |

## 5. 文档对应关系

| 文档 | 用途 |
| --- | --- |
| `docs/PRD.md` | 完整技术 PRD 与验收标准 |
| `docs/PROJECT_FIELD_SPEC.md` | 字段口径、模板/里程碑/任务、回款及审计规则 |
| `docs/ARCHITECTURE.md` | 当前运行架构、数据边界和演进方向 |
| `docs/OPEN_QUESTIONS.md` | 无法从代码确认、必须由业务/技术决策的问题 |
| `docs/HANDOVER_GUIDE.md` | 本地启动、验证、发布、数据重置和生产化清单 |
| `handover/MANIFEST.md` | 交接包范围、排除项和校验记录 |

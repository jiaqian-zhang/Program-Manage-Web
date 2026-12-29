# 项目实施与验证报告（2026-09-18）

## 结论与验收边界

本轮已完成实际代码修改和自动化验证，仍不能宣称 97 条 PRD 全部验收通过。逐项状态见 [PRD_CHECKLIST.md](PRD_CHECKLIST.md)。已通过的功能限本地前端原型；真实 SSO、API、服务端授权、文件共享和消息调度并不存在。Docker 完整构建两次遇到 daemon/BuildKit EOF，不能声称容器交付成功。

## 最新 PRD 的确认

- 业务文件：`../项目管理系统功能模块PRD.docx`，正文 v1.0、2026-09-18，作者小五，按 Demo 反推；Word 元数据创建/修改时间 2026-09-18T14:11:22Z。
- SHA-256：`fae6691e32a2e301f2e3f2990097dca8109ebf19240739ee402a7f91331f8115`。
- 完整文本和表格提取为工作区 `audit-20260918/business-prd.txt`（544 行）；功能操作逐条提取为 97 项。
- 仓库 `docs/PRD.md` 是 2026-09-17 的技术交接补充。M2.5 外链与 M4 非代码必须上传存在冲突，本轮按 M4 和字段规范执行，保留 GitHub 代码外链。
- 交接包没有 `.git`，只能确认当前工作区中的最新 PRD，不能证明远端没有更新版本。未覆盖其他任务或远端提交。

## 架构、运行方式与复用

入口 `index.html → main.tsx → app/page.tsx`，React 19.2.6、TypeScript 5.9.3、Vite 8.0.16、Tailwind 4.2.1、Base UI 1.7.0；通过 ViewKey 切换 16 个页面入口和项目内 7 个工作台页签。无服务端 API 或 URL 路由。Home 集中保存业务状态，元数据使用 localStorage v10，文件字节使用 IndexedDB `gsai-project-file-cache-v1/project-files`。

主要模块包括项目组合/项目主档、甘特与里程碑、任务、质量检查、资料中心、回款、资源演示、自动化演示、业务类型/模板/节点/字段配置、人员/角色/授权/绑定和三类审计。主页面仍约 2.7 万行，是后续维护和代码拆分的主要成本。

复用了现有 Button、Dialog、AlertDialog、Input、Label、Select、Table、Tabs、Sidebar、Progress、Checkbox，模板快照逻辑、回款计算及原生 IndexedDB 契约；新增 access/money/validation/storage/export/file-cache 模块及人员、自动化业务组件。未重建 UI 框架，也未凭空加入未确认的后端架构。

开发启动：`pnpm dev`，127.0.0.1:5173。生产产物：`pnpm build` → dist；预览 `pnpm preview`，127.0.0.1:4173。容器路径为 Node 多阶段构建和 NGINX 静态运行时，Compose 回环 5173、healthz 健康检查，完整容器构建本轮未成功。

## 主要问题及修复

1. v10 恢复不再补回已删除的任务、资料、检查项与字段；项目、任务、里程碑快照不再执行旧版本字段补写；损坏数据停止覆盖，配额失败显示提示并提供 JSON 备份。浏览器实测删除后刷新、空项目、损坏 JSON、配额失败与快照保持。
2. 停用/未知账号不再继承权限；资料中心和项目工作台共用 scope 判断；管理写操作增加权限与记录所属项目检查；最后管理员和最后项目负责人保护。执行人跨入口资料隔离、停用访问和管理员边界已实测。
3. 抽出 Decimal 金额运算，金额/日期/GitHub 地址校验，避免小数残差、日期回滚和部分无效输入；实际验证 0.30 元分两笔 0.20/0.10 收清、合同额下限、原因必填、凭证核对和冲销保留原账链。
4. 新建项目生成质量检查，项目编号按最大序号分配；实际操作者进入审计，导出变为真实 UTF-8 CSV，并防止表格公式注入。
5. 交付验证证据保存真实文件字节；替换资料取消不再删除原文件；停止会误删历史/未提交文件的自动清理；HTML/SVG 等活动内容以下载处理，减少同源执行风险。
6. 补项目状态多选、跨项目任务条件、项目授权的项目/人员检索、人员新增/编辑/停用及绑定 ID 重复校验；日期筛选进入配置/权限审计。甘特按单个里程碑展开/收起；修复任务协作名单再次编辑被中文顿号合成一人的问题，限制实际完成日期不得晚于今天。
7. 延期读取输入日期；复制操作有失败反馈；自动化增加授权范围的动态周报、风险/催更预览和模拟成功/失败/重试记录，并明确没有真实投递。执行日志按账号隔离，财务权限撤回后隐藏含财务内容的记录。
8. Vite 与 esbuild 安全补丁升级；审计由高 1/中 1/低 1 降到 0。依赖详细兼容、维护、许可证、性能和成本见 [OPEN_SOURCE_EVALUATION.md](OPEN_SOURCE_EVALUATION.md)。
9. 修复部分原有 UI 原语的 effect、清理事件订阅、label/anchor 和图表 key 类型问题。仅对 polymorphic UI 原语关闭“优先使用原生语义标签”的样式偏好规则，保留类型检查、权限校验与其余可访问性检查；InputGroup 指针聚焦便利行为有局部解释性豁免。
10. 手动触发的 CI 保持不变，补 Lint、单测、浏览器安装、E2E 和失败产物上传。Dockerfile 复制 pnpm-workspace 配置、限制安装并发，NGINX location 显式保留安全响应头；这些部署改动尚未完成容器端验收。

## 验证命令与结果

本机 Node 24.18.0、pnpm 11.19.0、Windows，测试使用 Edge。低内存运行环境设置：PNPM_MAX_WORKERS=1、RAYON_NUM_THREADS=1、GOMAXPROCS=1、UV_THREADPOOL_SIZE=1；最终完整验证 Node 堆上限 640 MB。

| 命令 | 结果与范围 |
| --- | --- |
| `pnpm install --frozen-lockfile --child-concurrency=1 --network-concurrency=1` | 安装成功；依赖升级后再执行，Already up to date、退出 0 |
| `pnpm dev` / 直接 Vite 启动 | 实际启动成功，初次遇 Rust 内存分配失败后用单线程启动；agent-browser 在 Edge 打开首页，截图、交互元素和错误检查完成 |
| `pnpm run verify` | 退出 0：Lint、15 项单元/领域集成、类型检查、生产构建、28 项浏览器测试全部通过；日志见 audit-20260918/verify-final.log |
| `pnpm run lint` | 最终通过；早期确实发现新增和原有规则错误，修复后重跑，没有把失败记为通过 |
| `pnpm test` | 15/15 通过，含 Decimal、日历、权限覆盖/撤销、资料 scope、存储格式、CSV 和回款跨期集成 |
| `pnpm run typecheck` | `tsc --noEmit` 通过 |
| `pnpm build` | Vite 8.0.16 构建成功；主 JS 约 1.03 MB，gzip 约 280 KB，仍有大块警告 |
| `pnpm test:e2e` | 28/28 通过；覆盖 16 导航页面、7 个项目页签、配置/授权/项目/任务/财务/资料/质量/模拟自动化和异常恢复；独立上下文不修改用户常用浏览器数据 |
| `pnpm audit --json` | 升级前 3 项公告；升级后 0 告警，563 个依赖条目 |
| `pnpm licenses list --json` | 成功，完整依赖许可清单已保存 |
| `pnpm exec oxfmt --write --threads=1 <本轮变更源码>` | 格式化成功，仅处理选定文件 |
| `docker compose config --quiet` | 通过 |
| `docker compose up --build --detach` | 两次失败：依赖安装阶段 daemon/BuildKit `Unavailable / EOF`；降低并发后仍失败，不能证明完整部署成功 |

早期环境失败还包括 Node 堆不足、Rust allocator OOM、浏览器加载源码时 ERR_INSUFFICIENT_RESOURCES。改用生产预览、限制并发并停止本轮启动的 Docker 后，本地验证通过。完整记录保留失败日志，不用成功重跑掩盖环境问题。

## 测试证据与文件保护

工作区 `audit-20260918/` 保存原始 102 个非生成文件的 ZIP 和 SHA-256、原始 PRD 提取、依赖审计前后 JSON、许可证清单、首屏截图、完整验证和 Docker 失败日志。项目 `test-results/`、`playwright-report/` 为可再生成的浏览器证据，已加入 Git/Docker ignore。

最后增加移动端抽屉关闭后的等待与横向溢出断言，单独重跑该用例 1/1 通过，随后再次执行 Lint 和类型检查均通过。最终移动截图已实际查看，位于 `audit-20260918/mobile-recheck/configuration-mobile-navig-0e069-nd-supports-task-navigation/mobile-tasks.png`；额外验证日志为 `mobile-recheck.log`、`lint-final.log`、`typecheck-final.log`。完整 28 项报告没有被单项复核覆盖。

源文件精确修改/新增/删除列表见 [CHANGE_MANIFEST.md](CHANGE_MANIFEST.md)。原始交接文档未删除，无浏览器用户数据清空动作，无远端提交、发消息或生产发布操作。

## 未完成内容、阻塞和后续建议

1. **完整容器构建与部署未通过。** Docker 服务在构建过程中两次断连；需稳定 Docker Desktop/WSL 和系统提交内存后重新执行 Compose、NGINX 配置、healthz 与响应头检查。本地 build 和 E2E 通过不能代替部署成功。
2. **尚无真实后端/API/认证/消息/共享文件服务。** OPEN_QUESTIONS.md 已明确生产架构、SSO、应用凭证、接收人映射、调度与重试、存储配额等未决定。本轮没有假造第三方调用成功；本地权限不构成生产安全边界。
3. **资源冲突仍是静态演示建议。** 正式容量、工作日与冲突阈值没有确认；不能声称已经能随任务变化计算负载冲突。
4. **PRD 中仍有未完成验证的操作组合。** 部分项目档案、模板节点编辑组合、标准节点适用属性、字段业务范围、前置依赖、子任务生命周期、商机转移、多币种视图和身份失败恢复等仍需按矩阵补测试。未覆盖项没有标为整项完成。
5. **维护和数据治理限制。** 主页面仍大，主 bundle 超 500 KB；审计短日期没有真实年份时只能按当前年过滤；取消上传/历史文件保留策略会积累孤立 blob，需确认清理与备份策略后实现可恢复回收。JSON 备份不包含文件字节。
6. **测试边界。** 本轮验证 Windows Edge 的桌面和移动视口；没有 Safari、Firefox、真实移动设备、并发多用户、生产数据规模压测或真实第三方沙箱联调。CI 配置已更新但没有远端 GitHub Actions 运行证据。

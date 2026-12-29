# 实施前项目审查（2026-09-18）

## PRD 基线

最新业务 PRD 为根目录《项目管理系统功能模块PRD.docx》，正文 v1.0、2026-09-18；SHA-256 `fae6691e32a2e301f2e3f2990097dca8109ebf19240739ee402a7f91331f8115`。仓库 `docs/PRD.md` 为前一天的技术交接补充。Word M2.5 提到外链，M4 和字段规范明确非代码必须上传：按统一文件中心上传约束实现，GitHub 继续作为代码来源。

## 架构与边界

React 19.2.6 / TypeScript 5.9.3 / Vite 8.0.13 / Tailwind 4.2.1；Base UI 1.7.0 和本地 shadcn 原语；入口 index.html → main.tsx → app/page.tsx（26697 行）。Home 集中持有业务状态，ViewKey 切换，无 HTTP API/路由服务。localStorage v10 保存元数据，IndexedDB 保存文件。Docker 多阶段构建 + Nginx，5173 回环绑定，healthz 健康检查。

代码交接副本无 .git，无法核验远端最新提交或执行 ff-only 同步。原始 102 个非生成文件已保存到工作区 audit-20260918/original-source.zip 和 SHA-256 清单。没有重置、覆盖其他工作区或远端提交。

## 复用与选型（编码前）

继续复用 Button/Dialog/AlertDialog/Input/Label/Select/Table/Tabs/Sidebar、cn、useIsMobile、回款纯函数、资料 IndexedDB 操作、模板生成和所有已有业务表单。不替换 React/Vite，不再引入 UI 或状态管理框架。

| 方案 | 核验版本/许可证 | 兼容与维护 | 安全/性能/成本 | 决策 |
| --- | --- | --- | --- | --- |
| [Playwright](https://github.com/microsoft/playwright) | 1.63.0 / Apache-2.0，2026-09-04 发布 | Node >=20，支持现有 Node 22+、Windows、CI | 仅开发依赖；独立浏览器上下文，避免覆盖用户数据；浏览器下载与运行有成本 | 引入关键流程 E2E 与浏览器集成验证 |
| [decimal.js](https://github.com/MikeMcl/decimal.js) | 10.6.0 / MIT，2025-07-06 发布 | 成熟稳定，内置类型，无运行依赖 | 小型十进制计算库；避免浮点残差；保留原有 number 存储契约，不能声称完成服务端 Decimal | 引入计算/校验边界 |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval) | 6.3.0 / Apache-2.0，2026-07-08 发布 | 与浏览器 TS 兼容，无依赖 | 小体积；替换原生缓存要迁移库/仓库与事务语义 | 暂不引入，复用已有 IndexedDB 服务 |
| [Zod](https://github.com/colinhacks/zod) | 4.6.5 / MIT，2026-09-13 发布 | TS/React 兼容，无依赖 | 适合外部 API schema；当前无 API，全面转换 20+ 领域结构成本较高 | 暂不引入；保留现有表单校验并补关键边界 |

以上宽松许可证可用于私有应用，保留版权和许可声明；项目自身未声明开源许可证，不能推断允许重新发布源码。已读取官方仓库及 npm registry 元数据；安全结论需要安装后审计，不用维护活跃度替代漏洞检查。

## 已定位问题与实施顺序

1. 本地恢复补回已删除任务/字段，损坏数据被默认数据覆盖、保存失败静默。
2. 停用账号、资料查看范围、配置写入、项目负责人降级和财务档案编辑缺少一致校验。
3. 新项目质量检查缺失；证据只记文件名；审计导出为空操作。
4. 修改人写死；金额浮点残差和无效日期未覆盖；跨项目任务筛选、人员 CRUD 不完整。
5. 测试仅 4 个回款单测，CI 不测 Lint/测试/E2E；Docker 验证待执行。

生产接口、真实身份、消息发送、存储、资源算法和部署决策按 PRD/OQ 边界保留待接入；不把占位或模拟流程记成真实服务完成。

## 逐项初始映射

所有条目尚未验收，因此此刻无“已完成”结论。下表为写代码前的逐条映射，实施后另输出带证据的验收矩阵。

| 需求 | PRD 原文 | 已有代码 | 初始状态 |
| --- | --- | --- | --- |
| M1-01 | 查询 / 筛选：按项目属性、业务类型（精确）、状态（可多选）、负责人、健康度、关键词过滤；选择后指标卡/甘特/列表/风险聚焦统一使用同一范围。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-02 | 交付态势展示：展示组合实际进度大数、进度偏差、健康度三色块（正常/预警/严重）。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-03 | KPI 卡片：展示四指标：进行中项目数、未来14天里程碑、存在阻塞的项目、同时负责≥3个活跃项目的多项目负责人。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-04 | 多项目甘特：展示跨项目时间安排与今天红线；点击进入单项目工作台。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-05 | 经营模式切换：切换到『经营』模式时，对有权限者渲染回款视图（仅客户项目纳入，多币种分别汇总不直接相加）。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-06 | 新建项目入口：具备创建权限者显示『添加』按钮，进入项目创建与主档编辑。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M1-07 | 权限控制：先按项目授权范围过滤，再执行业务条件过滤；无财务查看权限不展示回款视图。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成（仅定位代码，运行待验证） |
| M2.1-01 | 查看甘特：里程碑分组任务行、时间刻度、今天红线；显示原计划基线（灰）、延期『+N天』标记、客户责任方（紫）、客户验收点（紫菱形）。 | SingleProjectGantt / saveMilestone / deleteMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.1-02 | 展开/收起：按里程碑展开或收起其下任务行。 | SingleProjectGantt / saveMilestone / deleteMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.1-03 | 管理态增删：具备项目管理权限时可新增/删除里程碑与任务（删除里程碑连带其下任务，保留历史）。 | SingleProjectGantt / saveMilestone / deleteMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.2-01 | 查看交付路线：时间线展示各里程碑阶段、权重；权重合计≠100% 时报警。 | ProjectView / completeMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.2-02 | 查看里程碑详情：阶段交付物、验收标准、验收人、客户验收、验收方式、客户承诺验收日、前置里程碑、后置影响、实际完成日。 | ProjectView / completeMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.2-03 | 确认验收/评审通过：具备权限者可将里程碑置为『已完成』并写实际完成日。 | ProjectView / completeMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.2-04 | 新增/修改/删除里程碑：管理态维护里程碑信息；删除连带任务并保留历史。 | ProjectView / completeMilestone | 部分完成（仅定位代码，运行待验证） |
| M2.3-01 | 查看任务：按里程碑展示任务列表，含负责/协作、计划/完成、净投入、责任方、状态、阻塞原因与依赖。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成（仅定位代码，运行待验证） |
| M2.3-02 | 新增/修改任务：维护任务名称、所属里程碑、负责人、协作者、日期、净投入、状态、交付要求、阻塞、依赖。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成（仅定位代码，运行待验证） |
| M2.3-03 | 提交资料：任务完成时提交/关联交付资料。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成（仅定位代码，运行待验证） |
| M2.3-04 | 修改/删除任务：管理态可改可删；删除记录进修改记录。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成（仅定位代码，运行待验证） |
| M2.3-05 | 状态更新：完成时写实际完成日；阻塞时须登记阻塞分类与原因。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成（仅定位代码，运行待验证） |
| M2.4-01 | 查看检查项：系统按业务类型带出固定『交付验证』检查模板。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成（仅定位代码，运行待验证） |
| M2.4-02 | 录入检测结果：执行人/负责人填写实际值、检测结论（通过/警告/不通过/无法检测）、证据（截图/文件/链接/文字）。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成（仅定位代码，运行待验证） |
| M2.4-03 | 复核：负责人提交复核结论（已确认通过/有条件通过/需整改）并记录复核人。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成（仅定位代码，运行待验证） |
| M2.4-04 | 生成整改任务：对异常检查项一键生成关联整改任务，保留与原检查项关联。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成（仅定位代码，运行待验证） |
| M2.5-01 | 查看资料：展示本项目上下文关联的资料，按里程碑/任务分组。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成（仅定位代码，运行待验证） |
| M2.5-02 | 上传/关联：上传本地文件（拖拽/选择）或登记 GitHub/服务器/飞书链接。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成（仅定位代码，运行待验证） |
| M2.5-03 | 重要/正式交付物标记：勾选重要文件、正式交付物，用于齐套检查与验收。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成（仅定位代码，运行待验证） |
| M2.5-04 | 权限控制：按查看范围（项目成员/负责人/管理层/财务）与受限档案权限控制可见性。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成（仅定位代码，运行待验证） |
| M2.6-01 | 查看回款四卡：展示签约合同金额（含税）、累计已确认收款、本月底前预计待收、逾期未收。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-02 | 调整合同额：具备权限者调整签约合同金额（下限=已排计划合计与已收的较大值），原因必填。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-03 | 新增分期：新增收款分期（名称/触发条件/计划金额/负责人/合同应收日/预计收款日/备注）。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-04 | 确认实际到账：登记到账（金额/到账日/方式/凭证号/确认勾选）；金额>0 且≤剩余，凭证号必填，须勾选已核对凭证。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-05 | 修改分期：具备权限者修改分期信息。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-06 | 删除分期：具备权限者删除分期（已有记录时禁用）；删除前内容进修改记录。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-07 | 冲销到账：对『已确认』记录冲销，原因必填；原记录保留为『已冲销』并重新计算待收。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.6-08 | 回款计算口径：本月预计=预计收款日≤本月最后一天的分期未收余额；下月预估=下一自然月内未收余额；逾期=合同应收日<基准日且仍有未收。仅『已确认』到账计入已收。 | ProjectFinancePanel / lib/receivables.ts | 部分完成（仅定位代码，运行待验证） |
| M2.7-01 | 查看变更：按时间展示项目内所有修改记录（里程碑/任务/款项/资料/配置）。 | AuditTrail / recordChange | 部分完成（仅定位代码，运行待验证） |
| M2.7-02 | 查看前后对比：展开查看修改前内容与修改后内容、操作人、角色、来源入口、原因、影响范围。 | AuditTrail / recordChange | 部分完成（仅定位代码，运行待验证） |
| M3-01 | 查询 / 筛选：按项目、里程碑、状态、负责人、关键词检索跨项目任务。 | TasksView / TaskTable | 部分完成（仅定位代码，运行待验证） |
| M3-02 | 我的任务：仅展示当前用户可操作的本人任务；支持快速状态更新与上传资料。 | TasksView / TaskTable | 部分完成（仅定位代码，运行待验证） |
| M3-03 | 状态更新：执行人仅可改本人任务；完成时写实际完成日。 | TasksView / TaskTable | 部分完成（仅定位代码，运行待验证） |
| M3-04 | 提交资料：任务完成时提交或关联交付资料，并提示未补交的必交/建议资料。 | TasksView / TaskTable | 部分完成（仅定位代码，运行待验证） |
| M3-05 | 增删改（管理态）：负责人/PMO 按项目范围新增、修改、删除任务与子任务。 | TasksView / TaskTable | 部分完成（仅定位代码，运行待验证） |
| M4-01 | 分类切换 / 查询：按资料分类（客户/前期/交付/重要/待确认/历史）切换视图，按名称/项目/标签检索。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-02 | 上传 / 登记：非代码资料选择或拖拽上传；代码资料记录 GitHub 仓库/目录/Commit/Release 链接，不重复上传。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-03 | 打开 / 下载：从存储读取并通过预览打开；GitHub 资料外链打开。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-04 | 重要 / 正式交付物：勾选后进入重要文件视图、用于齐套与验收检查。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-05 | 作废与历史：资料作废保留历史版本，不物理删除。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-06 | 转移商机资料：将商机资料关联至已签约项目，保留当时版本快照。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M4-07 | 存储后端切换：具备权限者切换存储策略（云/服务器/本地）。 | DocumentCenterView / saveProjectDocument | 部分完成（仅定位代码，运行待验证） |
| M5-01 | 负载展示：展示人员投入明细、跨项目占用与可用容量（当前为演示数据）。 | ResourcesView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M5-02 | 冲突提示：标识同一人在时间上重叠过量的冲突项目与风险等级。 | ResourcesView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M6-01 | 催更：按规则识别未更新人员并生成催更动作。 | AutomationView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M6-02 | 周报：按周汇总项目状态、任务进展、阻塞与回款，生成周报草稿/消息卡片。 | AutomationView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M6-03 | 阻塞与逾期升级：按阻塞时长或逾期规则通知负责人、PMO 与管理层。 | AutomationView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M6-04 | 执行记录：查看通知任务的成功/失败/重试状态（演示态）。 | AutomationView（静态演示） | 部分完成（仅定位代码，运行待验证） |
| M7.1-01 | 查询 / 状态筛选：按编码、名称、状态检索业务类型。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.1-02 | 新增：维护编号、名称、说明、排序、启用状态。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.1-03 | 修改：编辑业务类型信息。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.1-04 | 启用 / 停用：停用的业务类型不能被引用它的启用模板使用。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.1-05 | 删除：未被引用的可删除；写入配置审计。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.1-06 | KPI 卡片：展示总数/启用数/关联模板数/本月新增。 | BusinessTypesView / saveBusinessType | 部分完成（仅定位代码，运行待验证） |
| M7.2-01 | 查询 / 状态筛选：按名称、业务类型、状态检索模板。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.2-02 | 新增模板：选择业务类型、适用项目属性、默认周期、编排标准里程碑。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.2-03 | 编辑（编辑器）：维护里程碑顺序/周期/必选/交付要求/交付物名称/资料分类；版本+1。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.2-04 | 复制：基于现有模板快速复制为新模板。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.2-05 | 删除：未被项目引用的可删除；已引用则阻止并提示。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.2-06 | 版本与快照：保存 version+1；现有项目用创建时快照，不批量改写。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成（仅定位代码，运行待验证） |
| M7.3-01 | 查询 / 状态筛选：按名称、分类、状态检索标准里程碑。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成（仅定位代码，运行待验证） |
| M7.3-02 | 新增 / 修改：维护名称、分类、默认周期、交付物、验收标准、责任方、适用属性、可跳过、状态。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成（仅定位代码，运行待验证） |
| M7.3-03 | 启用 / 停用：被模板引用时停用/删除受约束。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成（仅定位代码，运行待验证） |
| M7.3-04 | 删除：未被引用可删；引用中则限制。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成（仅定位代码，运行待验证） |
| M7.4-01 | 分组查询：按选项组（如 milestone_category、acceptance_method）检索。 | FieldOptionsView / saveFieldOption | 部分完成（仅定位代码，运行待验证） |
| M7.4-02 | 新增 / 修改：维护标签、描述、适用业务类型、状态、排序。 | FieldOptionsView / saveFieldOption | 部分完成（仅定位代码，运行待验证） |
| M7.4-03 | 启用 / 停用：被引用的选项只能停用不能删除。 | FieldOptionsView / saveFieldOption | 部分完成（仅定位代码，运行待验证） |
| M7.4-04 | 删除：未被项目/模板/里程碑引用的可删除。 | FieldOptionsView / saveFieldOption | 部分完成（仅定位代码，运行待验证） |
| M7.5-01 | 查询：按对象、操作人、时间检索配置变更。 | ConfigAuditViewV2 / recordConfigChange | 部分完成（仅定位代码，运行待验证） |
| M7.5-02 | 详情展开：查看修改前→修改后、操作人、角色、原因、影响范围。 | ConfigAuditViewV2 / recordConfigChange | 部分完成（仅定位代码，运行待验证） |
| M7.5-03 | 导出：演示态支持导出配置审计（生产化为服务端导出）。 | ConfigAuditViewV2 / recordConfigChange | 部分完成（仅定位代码，运行待验证） |
| M8.1-01 | 查询：按姓名、部门、角色、状态检索人员。 | PeopleView / syncPeopleFromFeishu | 部分完成（仅定位代码，运行待验证） |
| M8.1-02 | 新增 / 编辑：维护姓名、部门、职位、邮箱、飞书ID、企微ID、角色、状态。 | PeopleView / syncPeopleFromFeishu | 部分完成（仅定位代码，运行待验证） |
| M8.1-03 | 启用 / 停用：停用离职人员，停止其访问。 | PeopleView / syncPeopleFromFeishu | 部分完成（仅定位代码，运行待验证） |
| M8.1-04 | 查看绑定状态：展示飞书/企微绑定与最近同步时间。 | PeopleView / syncPeopleFromFeishu | 部分完成（仅定位代码，运行待验证） |
| M8.2-01 | 查看角色：查看内置/自定义角色及其 13 个权限点勾选。 | RolesView / effectivePermissionsFor | 部分完成（仅定位代码，运行待验证） |
| M8.2-02 | 权限点配置：勾选 13 个权限点（查看全部项目、创建/编辑项目、分配成员、查看资源、管理自动化、查看/调整款项、登记/冲销到账、查看/管理配置、管理人员）。 | RolesView / effectivePermissionsFor | 部分完成（仅定位代码，运行待验证） |
| M8.2-03 | 新增自定义角色：新增自定义角色并配置权限。 | RolesView / effectivePermissionsFor | 部分完成（仅定位代码，运行待验证） |
| M8.2-04 | 删除：仅未被人员使用的自定义角色可删；内置角色不可删。 | RolesView / effectivePermissionsFor | 部分完成（仅定位代码，运行待验证） |
| M8.2-05 | 锁定保护：系统内置角色（如超管）锁定不可改。 | RolesView / effectivePermissionsFor | 部分完成（仅定位代码，运行待验证） |
| M8.3-01 | 查询：按项目或人员检索授权关系。 | ProjectAccessView / updateProjectMember | 部分完成（仅定位代码，运行待验证） |
| M8.3-02 | 分配成员：为项目添加成员并指定访问角色（负责人/执行人/只读）。 | ProjectAccessView / updateProjectMember | 部分完成（仅定位代码，运行待验证） |
| M8.3-03 | 修改 / 删除：调整或移除成员的项目访问角色。 | ProjectAccessView / updateProjectMember | 部分完成（仅定位代码，运行待验证） |
| M8.3-04 | 权限覆盖：与个人例外（允许/禁止）联动计算有效权限。 | ProjectAccessView / updateProjectMember | 部分完成（仅定位代码，运行待验证） |
| M8.4-01 | 绑定 / 解绑：绑定或解绑飞书、企业微信登录账号。 | BindingsView / updateWecomBinding | 部分完成（仅定位代码，运行待验证） |
| M8.4-02 | 查看同步状态：展示最近同步时间 lastSync 与异常提示。 | BindingsView / updateWecomBinding | 部分完成（仅定位代码，运行待验证） |
| M8.4-03 | 异常提示：绑定失败或同步异常时给出提示。 | BindingsView / updateWecomBinding | 部分完成（仅定位代码，运行待验证） |
| M8.5-01 | 查询：按人员、角色、对象、时间检索权限变更。 | PermissionAuditView | 部分完成（仅定位代码，运行待验证） |
| M8.5-02 | 前后对比：查看修改前→修改后、操作人、角色、原因、影响范围。 | PermissionAuditView | 部分完成（仅定位代码，运行待验证） |
| M8.5-03 | 导出：演示态支持导出。 | PermissionAuditView | 部分完成（仅定位代码，运行待验证） |

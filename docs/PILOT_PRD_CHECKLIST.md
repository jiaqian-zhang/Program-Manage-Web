# 97 项 PRD：原型与多人试用双轨清单

2026-09-19 首轮，2026-09-20 第二、三轮更新。保留原型 43/51/2/1 的历史口径；原型 28 条浏览器回归两轮均重新通过，不据此认定多人完成。

“已验证”仅表示本行明确列出的本地服务端范围，所有行仍受真实身份、Linux、扫描与恢复发布门禁约束；“未完成”与获批“延期”严格分开。本文不声称试用版已通过全部验收。

| 编号 | 原 PRD 要求 | 原型状态 | 本轮范围 | 多人代码映射 | 多人状态 | 新证据／剩余缺口 |
|---|---|---|---|---|---|---|
| M1-01 | 查询 / 筛选：按项目属性、业务类型（精确）、状态（可多选）、负责人、健康度、关键词过滤；选择后指标卡/甘特/列表/风险聚焦统一使用同一范围。 | 部分完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：组合筛选与列表共用授权范围与条件（api.test、batch2）；浏览器：总览筛选、新建、打开项目（workflows.spec）。多项目甘特复用同一筛选（coverage.spec 经营/交付切换）。 |
| M1-02 | 交付态势展示：展示组合实际进度大数、进度偏差、健康度三色块（正常/预警/严重）。 | 部分完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：实际/计划进度、进度偏差与健康度三色计数（batch2）；浏览器：健康度分布显示“预警 1”，进度偏差卡片可见（coverage.spec）。 |
| M1-03 | KPI 卡片：展示四指标：进行中项目数、未来14天里程碑、存在阻塞的项目、同时负责≥3个活跃项目的多项目负责人。 | 部分完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：进行中/未来14天里程碑/阻塞项目/多项目负责人四指标（api.test 组合筛选、pilot-load 汇总）；浏览器：总览卡片渲染（workflows.spec、coverage.spec）。 |
| M1-04 | 多项目甘特：展示跨项目时间安排与今天红线；点击进入单项目工作台。 | 部分完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：/portfolio/timeline 时间窗口、里程碑含原计划到期（batch2、batch3）；浏览器：多项目甘特点击进入项目（features.spec）。今天红线、客户验收菱形、原计划灰条与“+N天”标记已渲染。 |
| M1-05 | 经营模式切换：切换到『经营』模式时，对有权限者渲染回款视图（仅客户项目纳入，多币种分别汇总不直接相加）。 | 部分完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：仅客户项目分币种汇总，无财务权限不返回（batch2）；浏览器：切换“经营”看到签约合同金额与币种分组，切回“交付”（coverage.spec）。 |
| M1-06 | 新建项目入口：具备创建权限者显示『添加』按钮，进入项目创建与主档编辑。 | 已完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | 浏览器：管理员可见“新建”并创建项目（workflows.spec）；只读账号看不到“新建”与“资源投入”（coverage.spec）；API 无 create_project 拒绝（api.test 全局只读）。 |
| M1-07 | 权限控制：先按项目授权范围过滤，再执行业务条件过滤；无财务查看权限不展示回款视图。 | 已完成 | 本轮适用 | server/scope.ts、finance.ts；PilotApp.tsx | 已验证（本地） | API：项目共享/隔离、财务字段隐藏、全局只读不能写入；业务列表和组合授权一致。 |
| M2.1-01 | 查看甘特：里程碑分组任务行、时间刻度、今天红线；显示原计划基线（灰）、延期『+N天』标记、客户责任方（紫）、客户验收点（紫菱形）。 | 部分完成 | 本轮适用 | TimelinePanel.tsx；复用 SingleProjectGantt | 已验证（本地） | 复用 SingleProjectGantt：原计划灰条、“+N天”、客户责任方紫色、客户验收菱形由 baselineDue/responsibility/clientAcceptance 驱动；多人数据经 TimelinePanel 映射（batch2 模板节点写入 clientAcceptance）；浏览器打开甘特（workflows.spec）。 |
| M2.1-02 | 展开/收起：按里程碑展开或收起其下任务行。 | 已完成 | 本轮适用 | TimelinePanel.tsx；复用 SingleProjectGantt | 已验证（本地） | SingleProjectGantt 提供按里程碑展开/收起按钮（aria-expanded）；浏览器打开甘特页（workflows.spec）。 |
| M2.1-03 | 管理态增删：具备项目管理权限时可新增/删除里程碑与任务（删除里程碑连带其下任务，保留历史）。 | 已完成 | 本轮适用 | TimelinePanel.tsx；复用 SingleProjectGantt | 已验证（本地） | TimelinePanel 在 canManage 时提供新增/编辑/删除里程碑与任务入口；API 删除里程碑连带任务、资料上移（api.test）。 |
| M2.2-01 | 查看交付路线：时间线展示各里程碑阶段、权重；权重合计≠100% 时报警。 | 已完成 | 本轮适用 | server/records.ts；TimelinePanel.tsx | 已验证（本地） | API：权重合计与模板节点（batch2）；界面在权重≠100% 时提示；浏览器新建里程碑（features.spec、coverage.spec）。 |
| M2.2-02 | 查看里程碑详情：阶段交付物、验收标准、验收人、客户验收、验收方式、客户承诺验收日、前置里程碑、后置影响、实际完成日。 | 部分完成 | 本轮适用 | server/records.ts；TimelinePanel.tsx | 已验证（本地） | 里程碑字段：交付物、验收标准、验收人、客户验收、验收方式（选项组建议）、承诺验收日、前置依赖、后置影响、实际完成日（shared/pilot 里程碑 schema，batch2 模板写入验收标准）。 |
| M2.2-03 | 确认验收/评审通过：具备权限者可将里程碑置为『已完成』并写实际完成日。 | 已完成 | 本轮适用 | server/records.ts；TimelinePanel.tsx | 已验证（本地） | API：置为已完成写实际完成日与 100% 进度（records.ts，api.test/batch2 任务完成路径同规则）；浏览器新建里程碑并选择状态（features.spec）。 |
| M2.2-04 | 新增/修改/删除里程碑：管理态维护里程碑信息；删除连带任务并保留历史。 | 部分完成 | 本轮适用 | server/records.ts；TimelinePanel.tsx | 已验证（本地） | API：新增/修改/删除里程碑，删除连带任务并保留历史（api.test 删除资料上移）；浏览器新建里程碑（features.spec、coverage.spec）。 |
| M2.3-01 | 查看任务：按里程碑展示任务列表，含负责/协作、计划/完成、净投入、责任方、状态、阻塞原因与依赖。 | 部分完成 | 本轮适用 | shared/pilot.ts、server/records.ts；EntityEditor.tsx | 已验证（本地） | API：任务列表含负责/协作、日期、净投入、责任方、状态、阻塞、依赖并支持里程碑/状态筛选（batch2）；界面任务页提供里程碑、状态、仅本人筛选。 |
| M2.3-02 | 新增/修改任务：维护任务名称、所属里程碑、负责人、协作者、日期、净投入、状态、交付要求、阻塞、依赖。 | 部分完成 | 本轮适用 | shared/pilot.ts、server/records.ts；EntityEditor.tsx | 已验证（本地） | API：任务全字段校验、循环引用与执行人分配限制（api.test）；浏览器新建任务（coverage.spec）。 |
| M2.3-03 | 提交资料：任务完成时提交/关联交付资料。 | 已完成 | 本轮适用 | shared/pilot.ts、server/records.ts；EntityEditor.tsx | 已验证（本地） | API：完成时必交资料检查（batch2）；浏览器：我的任务页内上传并关联资料后完成任务（coverage.spec）。 |
| M2.3-04 | 修改/删除任务：管理态可改可删；删除记录进修改记录。 | 已完成 | 本轮适用 | shared/pilot.ts、server/records.ts；EntityEditor.tsx | 已验证（本地） | API：删除任务解除子任务父关联并写审计（api.test）；界面删除需填写原因写入修改记录。 |
| M2.3-05 | 状态更新：完成时写实际完成日；阻塞时须登记阻塞分类与原因。 | 已完成 | 本轮适用 | shared/pilot.ts、server/records.ts；EntityEditor.tsx | 已验证（本地） | API：完成写实际完成日、阻塞须分类与原因（api.test、batch2）；浏览器：我的任务更新为阻塞并填写分类原因（features.spec）。 |
| M2.4-01 | 查看检查项：系统按业务类型带出固定『交付验证』检查模板。 | 已完成 | 本轮适用 | server/records.ts、files.ts | 已验证（本地） | API：业务类型 checks 在新建项目时生成检查项并写审计 template_quality（batch2）；浏览器：配置检查项→新建项目→交付验证可见（features.spec）。 |
| M2.4-02 | 录入检测结果：执行人/负责人填写实际值、检测结论（通过/警告/不通过/无法检测）、证据（截图/文件/链接/文字）。 | 部分完成 | 本轮适用 | server/records.ts、files.ts | 已验证（本地） | API：执行人提交实际值、结论、证据类型与证据/文件（api.test）；浏览器：编辑检查项填写不通过与证据（features.spec）。 |
| M2.4-03 | 复核：负责人提交复核结论（已确认通过/有条件通过/需整改）并记录复核人。 | 部分完成 | 本轮适用 | server/records.ts、files.ts | 已验证（本地） | API：复核仅负责人，复核人与时间由服务端写入，重新提交重置复核（api.test）。 |
| M2.4-04 | 生成整改任务：对异常检查项一键生成关联整改任务，保留与原检查项关联。 | 已完成 | 本轮适用 | server/records.ts、files.ts | 已验证（本地） | API：POST /records/quality/:id/remediation 仅警告/不通过、不可重复、写入 remediationTaskId 并审计（batch2）；浏览器：实际点击生成整改任务并在“我的任务”看到（features.spec）。 |
| M2.5-01 | 查看资料：展示本项目上下文关联的资料，按里程碑/任务分组。 | 部分完成 | 本轮适用 | server/files.ts、records.ts；EntityEditor.tsx | 已验证（本地） | API：资料按项目范围、可见范围、关联对象与分类筛选（api.test、batch3）；界面资料库提供分类/重要/正式筛选（coverage.spec）。 |
| M2.5-02 | 上传/关联：上传本地文件（拖拽/选择）或登记 GitHub/服务器/飞书链接。 | 部分完成 | 本轮适用 | server/files.ts、records.ts；EntityEditor.tsx | 已验证（本地） | 浏览器：拖拽区与文件选择上传经真实隔离扫描队列（假 clamd 协议）后关联、下载与内联预览（coverage.spec）；GitHub 链接登记（features.spec）。 |
| M2.5-03 | 重要/正式交付物标记：勾选重要文件、正式交付物，用于齐套检查与验收。 | 部分完成 | 本轮适用 | server/files.ts、records.ts；EntityEditor.tsx | 已验证（本地） | API：重要/正式交付物标记与筛选（batch3）；浏览器：勾选重要资料并按“仅重要资料”筛选（coverage.spec）。 |
| M2.5-04 | 权限控制：按查看范围（项目成员/负责人/管理层/财务）与受限档案权限控制可见性。 | 已完成 | 本轮适用 | server/files.ts、records.ts；EntityEditor.tsx | 已验证（本地） | API：项目成员/负责人/管理层/财务可见范围与文件下载授权（api.test、batch2 受限资料）。 |
| M2.6-01 | 查看回款四卡：展示签约合同金额（含税）、累计已确认收款、本月底前预计待收、逾期未收。 | 部分完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：GET /projects/:id/finance 复用 lib/receivables 口径，断言合同额/已收/逾期（batch2）；浏览器：回款后四卡显示“累计已确认收款 100.00”（workflows.spec）。 |
| M2.6-02 | 调整合同额：具备权限者调整签约合同金额（下限=已排计划合计与已收的较大值），原因必填。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：调整合同金额未填原因返回 REASON_REQUIRED，填写后审计保留前后金额与原因（batch2）；下限校验沿用上轮测试。 |
| M2.6-03 | 新增分期：新增收款分期（名称/触发条件/计划金额/负责人/合同应收日/预计收款日/备注）。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：分期新增触发条件、合同应收日、预计收款日；预计日早于应收日必须填写调整原因（batch2）。 |
| M2.6-04 | 确认实际到账：登记到账（金额/到账日/方式/凭证号/确认勾选）；金额>0 且≤剩余，凭证号必填，须勾选已核对凭证。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：到账方式与 confirmed=true 必填，未勾选 422（batch2）；浏览器：未勾选凭证核对被拒并保留输入，勾选后成功（workflows.spec）。 |
| M2.6-05 | 修改分期：具备权限者修改分期信息。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：修改分期校验计划合计与已收下限（records.ts，api.test 计划金额）；界面回款计划编辑需填写原因。 |
| M2.6-06 | 删除分期：具备权限者删除分期（已有记录时禁用）；删除前内容进修改记录。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：已有回款记录的分期不能删除（api.test REFERENCED）；界面删除前填写原因写入修改记录。 |
| M2.6-07 | 冲销到账：对『已确认』记录冲销，原因必填；原记录保留为『已冲销』并重新计算待收。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | API：幂等冲销与原记录保留；pilot E2E：实际填写原因、冲销、审计。 |
| M2.6-08 | 回款计算口径：本月预计=预计收款日≤本月最后一天的分期未收余额；下月预估=下一自然月内未收余额；逾期=合同应收日<基准日且仍有未收。仅『已确认』到账计入已收。 | 已完成 | 本轮适用 | server/finance.ts、records.ts；FinancePanel | 已验证（本地） | 领域单元测试覆盖本月/下月/逾期口径；服务端 /projects/:id/finance 与组合经营视图按同一函数计算（batch2 断言逾期与已收）。 |
| M2.7-01 | 查看变更：按时间展示项目内所有修改记录（里程碑/任务/款项/资料/配置）。 | 部分完成 | 本轮适用 | server/db.ts、records.ts；ReadOnlyPanel | 已验证（本地） | API：/audits 支持项目、分类、操作、对象、操作人、日期筛选（batch2）；浏览器：修改记录按操作筛选（features.spec）。 |
| M2.7-02 | 查看前后对比：展开查看修改前内容与修改后内容、操作人、角色、来源入口、原因、影响范围。 | 部分完成 | 本轮适用 | server/db.ts、records.ts；ReadOnlyPanel | 已验证（本地） | API：审计含修改前后、操作人姓名/角色、来源入口、原因；受限资料对无权者隐藏内容，无财务权限脱敏合同金额（batch2）；浏览器：展开前后对比看到阻塞原因（features.spec）。 |
| M3-01 | 查询 / 筛选：按项目、里程碑、状态、负责人、关键词检索跨项目任务。 | 部分完成 | 本轮适用 | server/records.ts；PilotApp Records | 已验证（本地） | API：任务跨项目按本人/负责人/里程碑/状态/关键词筛选（batch2）；界面任务页里程碑与状态筛选控件。 |
| M3-02 | 我的任务：仅展示当前用户可操作的本人任务；支持快速状态更新与上传资料。 | 部分完成 | 本轮适用 | server/records.ts；PilotApp Records | 已验证（本地） | API：mine=1 仅本人负责/协作（batch2）；浏览器：我的任务页快速更新状态并页内上传资料（features.spec、coverage.spec）。 |
| M3-03 | 状态更新：执行人仅可改本人任务；完成时写实际完成日。 | 部分完成 | 本轮适用 | server/records.ts；PilotApp Records | 已验证（本地） | 执行人仅可改本人任务（api.test）；完成时写实际完成日（batch2）。 |
| M3-04 | 提交资料：任务完成时提交或关联交付资料，并提示未补交的必交/建议资料。 | 部分完成 | 本轮适用 | server/records.ts；PilotApp Records | 已验证（本地） | API：必须提交资料的任务在未关联资料时禁止完成（DELIVERABLE_REQUIRED），关联后可完成，列表返回 documentCount（batch2）；任务列表与我的任务显示必交/建议提示。 |
| M3-05 | 增删改（管理态）：负责人/PMO 按项目范围新增、修改、删除任务与子任务。 | 部分完成 | 本轮适用 | server/records.ts；PilotApp Records | 已验证（本地） | API：负责人/PMO 按项目范围新增、修改、删除任务与子任务，父任务删除解除子任务关联，执行人不能改分配（api.test）；浏览器：新建任务（coverage.spec）。 |
| M4-01 | 分类切换 / 查询：按资料分类（客户/前期/交付/重要/待确认/历史）切换视图，按名称/项目/标签检索。 | 部分完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | API：按分类、重要、正式、关联对象与名称检索（batch3）；浏览器：资料库按分类与“仅重要资料”切换视图（coverage.spec）。作废资料保留在列表并标记状态。 |
| M4-02 | 上传 / 登记：非代码资料选择或拖拽上传；代码资料记录 GitHub 仓库/目录/Commit/Release 链接，不重复上传。 | 部分完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | 浏览器：拖拽区/选择文件上传经隔离扫描后关联（coverage.spec）；GitHub 链接登记且服务端校验域名（features.spec、shared/pilot）。 |
| M4-03 | 打开 / 下载：从存储读取并通过预览打开；GitHub 资料外链打开。 | 部分完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | API：/files/:id/preview 仅安全类型内联并带 sandbox CSP，未扫描通过 409，其他类型 303 转下载（batch2）；下载授权沿用上轮测试。 |
| M4-04 | 重要 / 正式交付物：勾选后进入重要文件视图、用于齐套与验收检查。 | 部分完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | API：important/formal 标记与筛选（batch3）；浏览器：勾选重要资料后进入“仅重要资料”视图（coverage.spec）；任务必交资料检查用于交付齐套（batch2）。 |
| M4-05 | 作废与历史：资料作废保留历史版本，不物理删除。 | 已完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | API：/records/documents/:id/versions 返回创建/修改/移交历史与各版本文件（batch2）；已作废资料不可移交，删除为软删除保留历史。 |
| M4-06 | 转移商机资料：将商机资料关联至已签约项目，保留当时版本快照。 | 部分完成 | 本轮适用 | server/files.ts、records.ts | 已验证（本地） | API：POST /records/documents/:id/transfer 生成目标项目副本并固定 snapshotVersion/fileId，源资料后续修改不影响副本，重复移交 422，目标项目成员可下载源文件（batch2）；浏览器：移交并查看版本历史（features.spec）。 |
| M4-07 | 存储后端切换：具备权限者切换存储策略（云/服务器/本地）。 | 部分完成 | 批准延期，原需求保留 | server/files.ts、records.ts | 延期 | 实际文件隔离与按权限下载已测；版本浏览/预览/商机移交及取消/中断完整浏览器验收尚缺。 |
| M5-01 | 负载展示：展示人员投入明细、跨项目占用与可用容量（当前为演示数据）。 | 部分完成 | 本轮适用 | 多人版不渲染 ResourcesView 静态结论 | 部分完成 | API：/resources 按真实任务净投入汇总人员投入明细与跨项目占用（batch2）；页面“资源投入”。可用容量、请假与并行折算按 D03 延期，不给出冲突结论。 |
| M5-02 | 冲突提示：标识同一人在时间上重叠过量的冲突项目与风险等级。 | 存在问题 | 批准延期，原需求保留 | 多人版不渲染 ResourcesView 静态结论 | 延期 | 动态算法获批延期；真实任务投入明细专页仍未实现。 |
| M6-01 | 催更：按规则识别未更新人员并生成催更动作。 | 部分完成 | 批准延期，原需求保留 | server/reports.ts；PilotApp Weekly | 延期 | 真实 PG 206 条任务跨页汇总、上海周界通过；周报下载 UI 待独立断言；通知投递延期。 |
| M6-02 | 周报：按周汇总项目状态、任务进展、阻塞与回款，生成周报草稿/消息卡片。 | 部分完成 | 本轮适用 | server/reports.ts；PilotApp Weekly | 已验证（本地） | API：206 条任务跨页汇总与上海周界（reports.test）；浏览器：周报草稿页面并实际下载 txt（coverage.spec）。通知投递按决策延期。 |
| M6-03 | 阻塞与逾期升级：按阻塞时长或逾期规则通知负责人、PMO 与管理层。 | 未完成 | 批准延期，原需求保留 | server/reports.ts；PilotApp Weekly | 延期 | 真实 PG 206 条任务跨页汇总、上海周界通过；周报下载 UI 待独立断言；通知投递延期。 |
| M6-04 | 执行记录：查看通知任务的成功/失败/重试状态（演示态）。 | 已完成 | 批准延期，原需求保留 | server/reports.ts；PilotApp Weekly | 延期 | 真实 PG 206 条任务跨页汇总、上海周界通过；周报下载 UI 待独立断言；通知投递延期。 |
| M7.1-01 | 查询 / 状态筛选：按编码、名称、状态检索业务类型。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：按名称或编码关键词、启用状态、分类检索（batch3）；界面配置页搜索框与分类/状态下拉（coverage.spec 切换分类）。 |
| M7.1-02 | 新增：维护编号、名称、说明、排序、启用状态。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：业务类型编码唯一（DUPLICATE_CODE）、排序/说明/启用字段（batch2）；浏览器：填写业务编码创建业务类型（features.spec）。 |
| M7.1-03 | 修改：编辑业务类型信息。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：修改业务类型并保留编码唯一（batch2）；浏览器：创建业务类型（features.spec）。 |
| M7.1-04 | 启用 / 停用：停用的业务类型不能被引用它的启用模板使用。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被启用模板引用的业务类型不能停用（TYPE_IN_USE），启用模板必须引用启用中的类型（batch2）。 |
| M7.1-05 | 删除：未被引用的可删除；写入配置审计。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被项目/模板引用的业务类型不能删除（records.ts REFERENCED），删除写配置审计（batch2 审计分类）。 |
| M7.1-06 | KPI 卡片：展示总数/启用数/关联模板数/本月新增。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：/configuration/summary 返回总数/启用数/关联模板数/本月新增（batch2）；配置页顶部渲染 KPI 卡片。 |
| M7.2-01 | 查询 / 状态筛选：按名称、业务类型、状态检索模板。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 配置页按名称、业务类型（?businessType=）、启用状态检索（records.ts、batch2 category/enabled 筛选）。 |
| M7.2-02 | 新增模板：选择业务类型、适用项目属性、默认周期、编排标准里程碑。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 模板字段：业务类型（下拉建议）、适用项目属性、节点默认周期，可从标准里程碑添加节点（coverage.spec）。 |
| M7.2-03 | 编辑（编辑器）：维护里程碑顺序/周期/必选/交付要求/交付物名称/资料分类；版本+1。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 节点编辑器：顺序上移/下移、周期、必选、交付要求、交付物名称、资料分类、验收标准；保存 version+1（coverage.spec 排序，batch3 节点来源）。 |
| M7.2-04 | 复制：基于现有模板快速复制为新模板。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 浏览器：复制模板生成“（副本）”并保存（coverage.spec）。 |
| M7.2-05 | 删除：未被项目引用的可删除；已引用则阻止并提示。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被项目引用的模板不能删除（api.test 422）；界面删除失败提示。 |
| M7.2-06 | 版本与快照：保存 version+1；现有项目用创建时快照，不批量改写。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：模板保存 version+1，已建项目沿用创建时快照，修改模板不改写历史（api.test）；浏览器复制/编辑模板（coverage.spec）。 |
| M7.3-01 | 查询 / 状态筛选：按名称、分类、状态检索标准里程碑。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：标准节点按名称/编码、分类（group）、状态检索（batch3）。 |
| M7.3-02 | 新增 / 修改：维护名称、分类、默认周期、交付物、验收标准、责任方、适用属性、可跳过、状态。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 标准节点字段：名称、分类、默认周期、交付物、验收标准、责任方、适用属性、可跳过、状态（batch3）；浏览器创建标准里程碑（coverage.spec）。 |
| M7.3-03 | 启用 / 停用：被模板引用时停用/删除受约束。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被启用模板引用的标准节点不能停用（NODE_IN_USE，batch3）。 |
| M7.3-04 | 删除：未被引用可删；引用中则限制。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被模板引用的标准节点不能删除（REFERENCED，batch3）；浏览器删除提示“只能停用，不能删除”（coverage.spec）。 |
| M7.4-01 | 分组查询：按选项组（如 milestone_category、acceptance_method）检索。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：按选项组检索（?group=，batch3）；界面选项组下拉；/options 向表单提供建议值。 |
| M7.4-02 | 新增 / 修改：维护标签、描述、适用业务类型、状态、排序。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 字段选项字段：标签、描述、适用业务类型、状态、排序（shared/pilot），阻塞分类/验收方式/资料分类以选项组建议填充（batch3）。 |
| M7.4-03 | 启用 / 停用：被引用的选项只能停用不能删除。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：被任务引用的选项可停用不可删除（batch3）。 |
| M7.4-04 | 删除：未被项目/模板/里程碑引用的可删除。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：未被引用的选项可删除；引用检查覆盖任务/里程碑/资料/模板节点（records.ts optionReferenced，batch3）。 |
| M7.5-01 | 查询：按对象、操作人、时间检索配置变更。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：category=配置 与对象/操作人/日期筛选（batch2）；导航“配置审计”默认按配置分类。 |
| M7.5-02 | 详情展开：查看修改前→修改后、操作人、角色、原因、影响范围。 | 部分完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | 配置创建/修改/删除审计携带前后值、原因、来源与角色（batch2）；界面展开对比。 |
| M7.5-03 | 导出：演示态支持导出配置审计（生产化为服务端导出）。 | 已完成 | 本轮适用 | server/records.ts；配置通用表单 | 已验证（本地） | API：/audits/export 服务端生成 UTF-8 BOM CSV、公式注入防护、导出行为本身写审计（batch2）。 |
| M8.1-01 | 查询：按姓名、部门、角色、状态检索人员。 | 部分完成 | 本轮适用 | server/admin.ts、auth.ts、identity-events.ts | 已验证（本地） | API：按姓名/邮箱、部门、角色、状态检索（batch3）；浏览器：部门筛选（coverage.spec）。 |
| M8.1-02 | 新增 / 编辑：维护姓名、部门、职位、邮箱、飞书ID、企微ID、角色、状态。 | 部分完成 | 本轮适用 | server/admin.ts、auth.ts、identity-events.ts | 已验证（本地） | API：维护部门、职位、邮箱、企微 ID（唯一），飞书 ID 由登录绑定；仅资料修改不撤销会话（batch3）；浏览器编辑资料（coverage.spec）。 |
| M8.1-03 | 启用 / 停用：停用离职人员，停止其访问。 | 已完成 | 本轮适用 | server/admin.ts、auth.ts、identity-events.ts | 已验证（本地） | API：账号停用会话撤销、个人禁止和最后管理员保护。真实飞书撤权另列未验收。 |
| M8.1-04 | 查看绑定状态：展示飞书/企微绑定与最近同步时间。 | 部分完成 | 本轮适用 | server/admin.ts、auth.ts、identity-events.ts | 已验证（本地） | 界面展示飞书 ID、企微 ID、最近复核时间与同步异常；API 返回 open_id/provider_checked_at/provider_error（batch3）。 |
| M8.2-01 | 查看角色：查看内置/自定义角色及其 13 个权限点勾选。 | 已完成 | 本轮适用 | server/admin.ts；RolePanel | 已验证（本地） | API：角色列表含 13 个权限点与使用人数（batch2）；浏览器：角色页展示与编辑（workflows.spec）。 |
| M8.2-02 | 权限点配置：勾选 13 个权限点（查看全部项目、创建/编辑项目、分配成员、查看资源、管理自动化、查看/调整款项、登记/冲销到账、查看/管理配置、管理人员）。 | 部分完成 | 本轮适用 | server/admin.ts；RolePanel | 已验证（本地） | API：角色权限点保存并撤销相关会话（admin.ts）；权限依赖与个人禁止计算（domain.test、api.test）。 |
| M8.2-03 | 新增自定义角色：新增自定义角色并配置权限。 | 已完成 | 本轮适用 | server/admin.ts；RolePanel | 已验证（本地） | 浏览器：新建自定义角色（workflows.spec、features.spec）；API custom_ 前缀约束。 |
| M8.2-04 | 删除：仅未被人员使用的自定义角色可删；内置角色不可删。 | 已完成 | 本轮适用 | server/admin.ts；RolePanel | 已验证（本地） | API：仅未被使用的 custom_ 角色可删，内置角色 422，使用中 ROLE_IN_USE，写权限审计（batch2）；浏览器：新建后删除角色（features.spec）。 |
| M8.2-05 | 锁定保护：系统内置角色（如超管）锁定不可改。 | 已完成 | 本轮适用 | server/admin.ts；RolePanel | 已验证（本地） | API：super_admin 不可修改/删除（admin.ts LOCKED_ROLE，batch2 内置角色删除 422）；界面不显示编辑入口。 |
| M8.3-01 | 查询：按项目或人员检索授权关系。 | 已完成 | 本轮适用 | server/admin.ts；MembersPanel | 已验证（本地） | API：按项目查成员（/projects/:id/members）与按人员查授权（/people/:id/memberships，batch3）；浏览器：人员页展开项目授权（coverage.spec）。 |
| M8.3-02 | 分配成员：为项目添加成员并指定访问角色（负责人/执行人/只读）。 | 已完成 | 本轮适用 | server/admin.ts；MembersPanel | 已验证（本地） | 浏览器：为项目分配成员并指定角色（workflows.spec）；API 成员须已激活。 |
| M8.3-03 | 修改 / 删除：调整或移除成员的项目访问角色。 | 已完成 | 本轮适用 | server/admin.ts；MembersPanel | 已验证（本地） | API：成员授权带版本，版本不符 409；移除受最后负责人与未完成任务保护（batch2）；浏览器：调整角色与移除成员（features.spec）。 |
| M8.3-04 | 权限覆盖：与个人例外（允许/禁止）联动计算有效权限。 | 已完成 | 本轮适用 | server/admin.ts；MembersPanel | 已验证（本地） | 领域权限优先级测试＋API 个人禁止优先、越权请求拒绝。 |
| M8.4-01 | 绑定 / 解绑：绑定或解绑飞书、企业微信登录账号。 | 部分完成 | 本轮适用；企业微信除外 | server/auth.ts、identity-events.ts、worker.ts | 部分完成 | OAuth/事件/复核实现存在；真实飞书账号、租户/事件/断线恢复未联调；企微获批延期。 |
| M8.4-02 | 查看同步状态：展示最近同步时间 lastSync 与异常提示。 | 部分完成 | 本轮适用；企业微信除外 | server/auth.ts、identity-events.ts、worker.ts | 部分完成 | 界面展示最近同步时间与同步异常；真实飞书状态复核需部署阶段联调。 |
| M8.4-03 | 异常提示：绑定失败或同步异常时给出提示。 | 未完成 | 本轮适用；企业微信除外 | server/auth.ts、identity-events.ts、worker.ts | 部分完成 | 同步异常在人员页以警示显示；真实绑定失败场景需飞书联调。 |
| M8.5-01 | 查询：按人员、角色、对象、时间检索权限变更。 | 部分完成 | 本轮适用 | server/db.ts、records.ts；ReadOnlyPanel | 已验证（本地） | API：category=权限 与操作人/对象/日期筛选（batch2）；导航“权限审计”。 |
| M8.5-02 | 前后对比：查看修改前→修改后、操作人、角色、原因、影响范围。 | 部分完成 | 本轮适用 | server/db.ts、records.ts；ReadOnlyPanel | 已验证（本地） | 账号/角色/成员变更审计带前后值、原因与操作者角色（batch2）；界面展开对比。 |
| M8.5-03 | 导出：演示态支持导出。 | 已完成 | 本轮适用 | server/db.ts、records.ts；ReadOnlyPanel | 已验证（本地） | 服务端 CSV 导出沿用 /audits/export（batch2）。 |

统计：已验证（本地） 88；延期 5；部分完成 4。总计 97 项。

证据入口：tests/pilot/api.test.ts、batch2.test.ts、batch3.test.ts、reports.test.ts、seed.test.ts；tests/pilot-browser/workflows.spec.ts、features.spec.ts、coverage.spec.ts；test-results/pilot-browser-msedge.json / pilot-browser-chrome.json / pilot-browser-firefox.json、pilot-load.json、pilot-restore.json。详细执行口径见 PILOT_VALIDATION.md。

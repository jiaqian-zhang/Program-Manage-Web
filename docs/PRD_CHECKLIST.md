# PRD 逐项验收矩阵（2026-09-18）

业务基线：工作区根目录《项目管理系统功能模块PRD.docx》v1.0（2026-09-18），共 97 条功能操作。代码交接补充为 docs/PRD.md v1.0.0（2026-09-17）。

**统计口径**：“已完成”仅限本地交互原型中有实际测试证据的整项；“部分完成”包含功能实现存在但只验证了部分操作/边界的条目，不是全项通过。“未完成”指具体缺失流程；“存在问题”指已定位的结果偏差。所有状态均不代表生产系统已上线。
验收统计：部分完成 51 项；已完成 43 项；存在问题 1 项；未完成 2 项。

完整运行命令与限制见 [验证报告](VALIDATION_REPORT.md)。测试用例全名见 tests/e2e/ 和 tests/*.test.ts；浏览器测试均使用独立临时上下文。

| 编号 | PRD 要求 | 代码映射 | 状态 | 证据 / 尚缺内容 |
| --- | --- | --- | --- | --- |
| M1-01 | 查询 / 筛选：按项目属性、业务类型（精确）、状态（可多选）、负责人、健康度、关键词过滤；选择后指标卡/甘特/列表/风险聚焦统一使用同一范围。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成 | 已实现状态多选和统一过滤；E2E 验证多状态与关键词，属性/负责人/健康度的所有组合未穷举。 |
| M1-02 | 交付态势展示：展示组合实际进度大数、进度偏差、健康度三色块（正常/预警/严重）。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成 | 页面已运行；尚未对组合进度和健康度全部统计值逐项断言。 |
| M1-03 | KPI 卡片：展示四指标：进行中项目数、未来14天里程碑、存在阻塞的项目、同时负责≥3个活跃项目的多项目负责人。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成 | 页面已运行；四张 KPI 的全部边界（日期窗口/多项目负责人）未独立验证。 |
| M1-04 | 多项目甘特：展示跨项目时间安排与今天红线；点击进入单项目工作台。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成 | 甘特已实际渲染；未为每条甘特跳转和日期坐标建立断言。 |
| M1-05 | 经营模式切换：切换到『经营』模式时，对有权限者渲染回款视图（仅客户项目纳入，多币种分别汇总不直接相加）。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 部分完成 | 回款入口和权限隔离已运行，金额计算单测通过；跨币种组合视图切换仍需专项浏览器断言。 |
| M1-06 | 新建项目入口：具备创建权限者显示『添加』按钮，进入项目创建与主档编辑。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 已完成 | E2E：create project…；disabled account…：新建入口、权限限制和模板生成实际通过。 |
| M1-07 | 权限控制：先按项目授权范围过滤，再执行业务条件过滤；无财务查看权限不展示回款视图。 | PortfolioScopeFilters / PortfolioView / MultiProjectGantt | 已完成 | E2E：disabled account…、executor document scope…；单测：effectivePermissionsFor；验证本地原型范围与财务入口。 |
| M2.1-01 | 查看甘特：里程碑分组任务行、时间刻度、今天红线；显示原计划基线（灰）、延期『+N天』标记、客户责任方（紫）、客户验收点（紫菱形）。 | SingleProjectGantt / saveMilestone / deleteMilestone | 部分完成 | 项目甘特实际页面快照保留今天线、延期标记、客户责任和验收图例；未完成全部视觉坐标校验。 |
| M2.1-02 | 展开/收起：按里程碑展开或收起其下任务行。 | SingleProjectGantt / saveMilestone / deleteMilestone | 已完成 | E2E project-flows：按指定里程碑收起/展开任务，对应任务编辑入口消失/恢复，其余组保持独立。 |
| M2.1-03 | 管理态增删：具备项目管理权限时可新增/删除里程碑与任务（删除里程碑连带其下任务，保留历史）。 | SingleProjectGantt / saveMilestone / deleteMilestone | 已完成 | E2E：create project…：新增里程碑及其任务、级联删除、刷新不复活、修改记录保留。 |
| M2.2-01 | 查看交付路线：时间线展示各里程碑阶段、权重；权重合计≠100% 时报警。 | ProjectView / completeMilestone | 已完成 | E2E project-flows：新增权重 7% 的阶段后交付路线显示合计 107% 和调整至 100% 的警告。 |
| M2.2-02 | 查看里程碑详情：阶段交付物、验收标准、验收人、客户验收、验收方式、客户承诺验收日、前置里程碑、后置影响、实际完成日。 | ProjectView / completeMilestone | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.2-03 | 确认验收/评审通过：具备权限者可将里程碑置为『已完成』并写实际完成日。 | ProjectView / completeMilestone | 已完成 | E2E project-flows：真实点击确认评审，写入已完成、100% 和实际完成日期；刷新后保留，审计记录存在。 |
| M2.2-04 | 新增/修改/删除里程碑：管理态维护里程碑信息；删除连带任务并保留历史。 | ProjectView / completeMilestone | 部分完成 | 新增、修改名称/验收标准/后置影响、确认完成和级联删除实际通过；前置依赖和全部字段组合尚未覆盖。 |
| M2.3-01 | 查看任务：按里程碑展示任务列表，含负责/协作、计划/完成、净投入、责任方、状态、阻塞原因与依赖。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.3-02 | 新增/修改任务：维护任务名称、所属里程碑、负责人、协作者、日期、净投入、状态、交付要求、阻塞、依赖。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 部分完成 | 创建/编辑、多人协作、净投入、阻塞/依赖和完成均通过真实浏览器测试；子任务生命周期与每个负责人组合仍未全验。 |
| M2.3-03 | 提交资料：任务完成时提交/关联交付资料。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 已完成 | E2E project-flows：任务完成后上传真实文件，刷新验证 taskId/projectId/associationType/storageKey 对应任务。 |
| M2.3-04 | 修改/删除任务：管理态可改可删；删除记录进修改记录。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 已完成 | E2E project-flows：任务修改备注并保留两名协作者；删除刷新不复活，并检查删除审计。 |
| M2.3-05 | 状态更新：完成时写实际完成日；阻塞时须登记阻塞分类与原因。 | TaskTable / TaskDialog / saveTask / updateTaskStatus | 已完成 | E2E project-flows：阻塞缺原因时阻止保存；填写原因和分类后保存；快速完成生成实际日期并刷新保留。 |
| M2.4-01 | 查看检查项：系统按业务类型带出固定『交付验证』检查模板。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 已完成 | E2E：project tabs and editors…、create project…：已有/新建项目的固定业务检查项实际生成并显示。 |
| M2.4-02 | 录入检测结果：执行人/负责人填写实际值、检测结论（通过/警告/不通过/无法检测）、证据（截图/文件/链接/文字）。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成 | 实际文件字节保存、刷新、打开通过；链接/文字/全部四种结论的组合尚未全覆盖。 |
| M2.4-03 | 复核：负责人提交复核结论（已确认通过/有条件通过/需整改）并记录复核人。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 部分完成 | 复核入口和提交权限已有；复核四状态流转仍缺独立浏览器断言。 |
| M2.4-04 | 生成整改任务：对异常检查项一键生成关联整改任务，保留与原检查项关联。 | DependenciesPanel / saveManualQualityCheck / reviewQualityCheck | 已完成 | E2E：quality evidence…：不通过检查生成任务，检查项 remediationTaskId 对应实际任务。 |
| M2.5-01 | 查看资料：展示本项目上下文关联的资料，按里程碑/任务分组。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.5-02 | 上传/关联：上传本地文件（拖拽/选择）或登记 GitHub/服务器/飞书链接。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成 | 真实本地上传、替换取消、下载已通过；M2.5 外链与 M4 非代码必须上传存在文档冲突，按 M4 执行，待产品确认。 |
| M2.5-03 | 重要/正式交付物标记：勾选重要文件、正式交付物，用于齐套检查与验收。 | ProjectDocumentsPanel / ProjectDocumentDialog | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.5-04 | 权限控制：按查看范围（项目成员/负责人/管理层/财务）与受限档案权限控制可见性。 | ProjectDocumentsPanel / ProjectDocumentDialog | 已完成 | 单测：document scopes…；E2E：executor document scope…：两入口一致，执行人看不到负责人资料；四种 scope 的纯函数边界通过。 |
| M2.6-01 | 查看回款四卡：展示签约合同金额（含税）、累计已确认收款、本月底前预计待收、逾期未收。 | ProjectFinancePanel / lib/receivables.ts | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.6-02 | 调整合同额：具备权限者调整签约合同金额（下限=已排计划合计与已收的较大值），原因必填。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E lifecycle：低于下限和未填原因均阻止提交；有效合同金额保存、刷新持久化。 |
| M2.6-03 | 新增分期：新增收款分期（名称/触发条件/计划金额/负责人/合同应收日/预计收款日/备注）。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E lifecycle：表单创建分期，金额精确为 20.35，备注、触发条件、负责人、日期进入实际记录。 |
| M2.6-04 | 确认实际到账：登记到账（金额/到账日/方式/凭证号/确认勾选）；金额>0 且≤剩余，凭证号必填，须勾选已核对凭证。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E：payment validation…：未确认凭证不入账、勾选后 0.10 元写入；金额/日期/链接关键边界另有单测。 |
| M2.6-05 | 修改分期：具备权限者修改分期信息。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E lifecycle：修改计划金额为 30.45，填写原因，实际持久化记录更新。 |
| M2.6-06 | 删除分期：具备权限者删除分期（已有记录时禁用）；删除前内容进修改记录。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E lifecycle：未收分期可删并留痕；有实际到账的分期删除按钮禁用，刷新保留账款链。 |
| M2.6-07 | 冲销到账：对『已确认』记录冲销，原因必填；原记录保留为『已冲销』并重新计算待收。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | E2E：payment validation…：冲销后保留原金额、记录与原因，刷新仍是已冲销。 |
| M2.6-08 | 回款计算口径：本月预计=预计收款日≤本月最后一天的分期未收余额；下月预估=下一自然月内未收余额；逾期=合同应收日<基准日且仍有未收。仅『已确认』到账计入已收。 | ProjectFinancePanel / lib/receivables.ts | 已完成 | 15 项单元/领域集成测试中的回款场景：确认/冲销、跨项目、两位小数、月底、下月和跨年边界。 |
| M2.7-01 | 查看变更：按时间展示项目内所有修改记录（里程碑/任务/款项/资料/配置）。 | AuditTrail / recordChange | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M2.7-02 | 查看前后对比：展开查看修改前内容与修改后内容、操作人、角色、来源入口、原因、影响范围。 | AuditTrail / recordChange | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M3-01 | 查询 / 筛选：按项目、里程碑、状态、负责人、关键词检索跨项目任务。 | TasksView / TaskTable | 部分完成 | 跨项目、里程碑、状态、负责人、关键词控件已补；浏览器已测跨项目和无匹配关键词，其他组合待扩展。 |
| M3-02 | 我的任务：仅展示当前用户可操作的本人任务；支持快速状态更新与上传资料。 | TasksView / TaskTable | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M3-03 | 状态更新：执行人仅可改本人任务；完成时写实际完成日。 | TasksView / TaskTable | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M3-04 | 提交资料：任务完成时提交或关联交付资料，并提示未补交的必交/建议资料。 | TasksView / TaskTable | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M3-05 | 增删改（管理态）：负责人/PMO 按项目范围新增、修改、删除任务与子任务。 | TasksView / TaskTable | 部分完成 | 项目内任务创建/删除通过；跨项目列表仍复用状态/资料操作，完整 CRUD 需进入项目工作台，子任务生命周期未全验。 |
| M4-01 | 分类切换 / 查询：按资料分类（客户/前期/交付/重要/待确认/历史）切换视图，按名称/项目/标签检索。 | DocumentCenterView / saveProjectDocument | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M4-02 | 上传 / 登记：非代码资料选择或拖拽上传；代码资料记录 GitHub 仓库/目录/Commit/Release 链接，不重复上传。 | DocumentCenterView / saveProjectDocument | 部分完成 | 浏览器已验证上传文件；GitHub URL 有单测，拖拽上传与仓库/Commit/Release 各入口尚未全验。 |
| M4-03 | 打开 / 下载：从存储读取并通过预览打开；GitHub 资料外链打开。 | DocumentCenterView / saveProjectDocument | 部分完成 | 文件下载与证据 blob 预览已实际验证；GitHub 外链跳转和文件缺失的各 UI 场景未全验。 |
| M4-04 | 重要 / 正式交付物：勾选后进入重要文件视图、用于齐套与验收检查。 | DocumentCenterView / saveProjectDocument | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M4-05 | 作废与历史：资料作废保留历史版本，不物理删除。 | DocumentCenterView / saveProjectDocument | 已完成 | E2E：document upload…：资料作废后原记录仍存在，历史分类可查看；取消替换后旧文件可下载且字节相同。 |
| M4-06 | 转移商机资料：将商机资料关联至已签约项目，保留当时版本快照。 | DocumentCenterView / saveProjectDocument | 部分完成 | 流转逻辑存在，未以完整签署合同和首付款准入场景运行验收。 |
| M4-07 | 存储后端切换：具备权限者切换存储策略（云/服务器/本地）。 | DocumentCenterView / saveProjectDocument | 部分完成 | 本地策略标记切换和审计已有；所有文件仍使用 IndexedDB，无真实云/服务器适配器。 |
| M5-01 | 负载展示：展示人员投入明细、跨项目占用与可用容量（当前为演示数据）。 | ResourcesView（静态演示） | 部分完成 | 资源页已运行，数据仍是明确的演示数据；没有由任务净投入实时计算的正式容量服务。 |
| M5-02 | 冲突提示：标识同一人在时间上重叠过量的冲突项目与风险等级。 | ResourcesView（静态演示） | 存在问题 | 冲突建议仍为硬编码演示数据，不随任务修改计算；PRD 未给出正式容量、工作日和冲突阈值，需先确认计算口径。 |
| M6-01 | 催更：按规则识别未更新人员并生成催更动作。 | AutomationView + components/automation-console.tsx | 部分完成 | 已新增按本周未更新任务生成本地催更动作；尚无持续运行的调度和真实消息投递。 |
| M6-02 | 周报：按周汇总项目状态、任务进展、阻塞与回款，生成周报草稿/消息卡片。 | AutomationView + components/automation-console.tsx | 部分完成 | 新增基于授权项目、任务完成日期、风险和分币种回款的周报草稿；下载/复制和模拟投递可用，真实周报服务未接入。 |
| M6-03 | 阻塞与逾期升级：按阻塞时长或逾期规则通知负责人、PMO 与管理层。 | AutomationView + components/automation-console.tsx | 未完成 | 已提供风险名单与模拟执行记录，但没有基于阻塞时长的后台调度、真实通知和升级链；缺应用凭证、接收人映射和规则决策。 |
| M6-04 | 执行记录：查看通知任务的成功/失败/重试状态（演示态）。 | AutomationView + components/automation-console.tsx | 已完成 | E2E：automation builds…：本地模拟失败、重试成功、attempt/retryOf 关联和刷新持久化。仅验收演示态。 |
| M7.1-01 | 查询 / 状态筛选：按编码、名称、状态检索业务类型。 | BusinessTypesView / saveBusinessType | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.1-02 | 新增：维护编号、名称、说明、排序、启用状态。 | BusinessTypesView / saveBusinessType | 已完成 | E2E：business type CRUD…：新增编码/名称/说明，保存到真实浏览器本地状态。 |
| M7.1-03 | 修改：编辑业务类型信息。 | BusinessTypesView / saveBusinessType | 已完成 | E2E：business type CRUD…：编辑名称和原因，记录更新并可继续删除。 |
| M7.1-04 | 启用 / 停用：停用的业务类型不能被引用它的启用模板使用。 | BusinessTypesView / saveBusinessType | 部分完成 | 未引用业务类型停用经过 E2E；被启用模板引用时的限制分支仍待专项回归。 |
| M7.1-05 | 删除：未被引用的可删除；写入配置审计。 | BusinessTypesView / saveBusinessType | 已完成 | E2E：business type CRUD…：未引用业务类型删除、刷新后不复活、审计存在。 |
| M7.1-06 | KPI 卡片：展示总数/启用数/关联模板数/本月新增。 | BusinessTypesView / saveBusinessType | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.2-01 | 查询 / 状态筛选：按名称、业务类型、状态检索模板。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.2-02 | 新增模板：选择业务类型、适用项目属性、默认周期、编排标准里程碑。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.2-03 | 编辑（编辑器）：维护里程碑顺序/周期/必选/交付要求/交付物名称/资料分类；版本+1。 | ProjectTemplatesView / buildMilestonesFromConfig | 部分完成 | 模板名称编辑、版本和快照已测试；节点顺序、必选、周期、交付要求、资料分类的组合尚未全部验证。 |
| M7.2-04 | 复制：基于现有模板快速复制为新模板。 | ProjectTemplatesView / buildMilestonesFromConfig | 已完成 | E2E：template edits…：复制生成独立模板，副本可删除。 |
| M7.2-05 | 删除：未被项目引用的可删除；已引用则阻止并提示。 | ProjectTemplatesView / buildMilestonesFromConfig | 已完成 | E2E：template edits…：未引用副本可删除，已被项目引用的原模板保留。 |
| M7.2-06 | 版本与快照：保存 version+1；现有项目用创建时快照，不批量改写。 | ProjectTemplatesView / buildMilestonesFromConfig | 已完成 | E2E：template edits…：版本精确 +1，milestonePlans 在变更前后保持相等。 |
| M7.3-01 | 查询 / 状态筛选：按名称、分类、状态检索标准里程碑。 | StandardMilestonesViewV2 / saveStandardNode | 已完成 | E2E lifecycle：名称查询、分类和停用状态筛选；启用后从停用列表退出。 |
| M7.3-02 | 新增 / 修改：维护名称、分类、默认周期、交付物、验收标准、责任方、适用属性、可跳过、状态。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成 | 标准节点创建/名称修改、交付物、验收标准、周期、可选标记、启用停用均经过浏览器验证；责任方/适用属性/模板关联组合仍待专项回归。 |
| M7.3-03 | 启用 / 停用：被模板引用时停用/删除受约束。 | StandardMilestonesViewV2 / saveStandardNode | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.3-04 | 删除：未被引用可删；引用中则限制。 | StandardMilestonesViewV2 / saveStandardNode | 已完成 | E2E lifecycle：模板引用的节点删除被拒绝；新建未引用节点可删，刷新不复活。 |
| M7.4-01 | 分组查询：按选项组（如 milestone_category、acceptance_method）检索。 | FieldOptionsView / saveFieldOption | 已完成 | E2E lifecycle：从里程碑分类切换验收方式组，按名称检索刚创建的选项。 |
| M7.4-02 | 新增 / 修改：维护标签、描述、适用业务类型、状态、排序。 | FieldOptionsView / saveFieldOption | 部分完成 | 验收方式组的创建、名称修改、用途说明、排序和状态实际验证；里程碑分类适用业务范围的编辑组合未全验。 |
| M7.4-03 | 启用 / 停用：被引用的选项只能停用不能删除。 | FieldOptionsView / saveFieldOption | 已完成 | E2E lifecycle：被标准节点引用的分类不可删、可停用；既有项目里程碑快照保持不变。 |
| M7.4-04 | 删除：未被项目/模板/里程碑引用的可删除。 | FieldOptionsView / saveFieldOption | 已完成 | E2E lifecycle：未引用字段选项创建、修改后删除，刷新确认移除；被引用分类保留。 |
| M7.5-01 | 查询：按对象、操作人、时间检索配置变更。 | ConfigAuditViewV2 / recordConfigChange | 部分完成 | 搜索和 CSV 下载已测，增加日期区间；短日期历史记录按当前年份解释，多年历史需正式 ISO 时间迁移。 |
| M7.5-02 | 详情展开：查看修改前→修改后、操作人、角色、原因、影响范围。 | ConfigAuditViewV2 / recordConfigChange | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M7.5-03 | 导出：演示态支持导出配置审计（生产化为服务端导出）。 | ConfigAuditViewV2 / recordConfigChange | 已完成 | E2E：business type CRUD…：筛选后实际触发配置 CSV 下载；CSV 单测验证转义、中文与公式防护。 |
| M8.1-01 | 查询：按姓名、部门、角色、状态检索人员。 | PeopleView + components/staff-editor.tsx / saveStaffMember | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M8.1-02 | 新增 / 编辑：维护姓名、部门、职位、邮箱、飞书ID、企微ID、角色、状态。 | PeopleView + components/staff-editor.tsx / saveStaffMember | 部分完成 | 新增/编辑/停用表单实际通过；飞书/企微 ID 可维护且有重复绑定校验，但不是 OAuth 账号绑定。 |
| M8.1-03 | 启用 / 停用：停用离职人员，停止其访问。 | PeopleView + components/staff-editor.tsx / saveStaffMember | 已完成 | E2E：person creation…、disabled account…、last administrator…：停用持久化、停止访问、最后管理员保护。 |
| M8.1-04 | 查看绑定状态：展示飞书/企微绑定与最近同步时间。 | PeopleView + components/staff-editor.tsx / saveStaffMember | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M8.2-01 | 查看角色：查看内置/自定义角色及其 13 个权限点勾选。 | RolesView / effectivePermissionsFor | 已完成 | E2E：custom role…：实际角色页面和新增角色的 13 个权限控件，内置锁定按钮检查。 |
| M8.2-02 | 权限点配置：勾选 13 个权限点（查看全部项目、创建/编辑项目、分配成员、查看资源、管理自动化、查看/调整款项、登记/冲销到账、查看/管理配置、管理人员）。 | RolesView / effectivePermissionsFor | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M8.2-03 | 新增自定义角色：新增自定义角色并配置权限。 | RolesView / effectivePermissionsFor | 已完成 | E2E：custom role…：自定义角色创建、权限选择、实际存储确认。 |
| M8.2-04 | 删除：仅未被人员使用的自定义角色可删；内置角色不可删。 | RolesView / effectivePermissionsFor | 已完成 | E2E：custom role…：未使用自定义角色可删除，刷新后内置超级管理员角色仍保留。 |
| M8.2-05 | 锁定保护：系统内置角色（如超管）锁定不可改。 | RolesView / effectivePermissionsFor | 已完成 | E2E：custom role…：内置超级管理员“安全锁定”按钮禁用；最后管理员停用边界通过。 |
| M8.3-01 | 查询：按项目或人员检索授权关系。 | ProjectAccessView / updateProjectMember | 已完成 | E2E lifecycle：项目编号检索后只保留一个项目，人员姓名检索后只保留目标成员。 |
| M8.3-02 | 分配成员：为项目添加成员并指定访问角色（负责人/执行人/只读）。 | ProjectAccessView / updateProjectMember | 已完成 | E2E lifecycle：从真实表单添加在职成员，存储中新增对应项目的执行人关系。 |
| M8.3-03 | 修改 / 删除：调整或移除成员的项目访问角色。 | ProjectAccessView / updateProjectMember | 已完成 | E2E lifecycle：执行人改只读后移除，产生三次权限审计；最后一名项目负责人无法移除。 |
| M8.3-04 | 权限覆盖：与个人例外（允许/禁止）联动计算有效权限。 | ProjectAccessView / updateProjectMember | 已完成 | 单测：permission prerequisites…：角色/个人允许合并、个人禁止优先、前置权限撤回联动、停用账号无权限。 |
| M8.4-01 | 绑定 / 解绑：绑定或解绑飞书、企业微信登录账号。 | BindingsView / updateWecomBinding | 部分完成 | 当前为本地身份映射与演示绑定，没有飞书或企微真实登录/授权接口。 |
| M8.4-02 | 查看同步状态：展示最近同步时间 lastSync 与异常提示。 | BindingsView / updateWecomBinding | 部分完成 | 同步仍是本地时间戳模拟；不能作为真实目录同步成功证据。 |
| M8.4-03 | 异常提示：绑定失败或同步异常时给出提示。 | BindingsView / updateWecomBinding | 未完成 | 没有真实认证/同步服务，无法实际产生并验证绑定失败、同步失败与恢复流程；当前提示不等同于外部接口异常处理。 |
| M8.5-01 | 查询：按人员、角色、对象、时间检索权限变更。 | PermissionAuditView | 部分完成 | 搜索与导出可用，增加日期区间和前后值/角色检索；全部筛选组合未穷举。 |
| M8.5-02 | 前后对比：查看修改前→修改后、操作人、角色、原因、影响范围。 | PermissionAuditView | 部分完成 | 所在页面通过导航/渲染检查，实现和入口存在；尚未对该条全部字段、操作与异常路径建立运行证据，不能判定整项完成。 |
| M8.5-03 | 导出：演示态支持导出。 | PermissionAuditView | 已完成 | E2E：audit export…：真实权限 CSV 下载且读取内容；不是只显示成功提示。 |

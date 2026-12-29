# 多人 API 契约与调用说明

前缀 `/api/v1`；同域 Cookie 会话，写请求带 `Origin` 与从 `/auth/session` 获取的 `X-CSRF-Token`。浏览器不提供操作者、操作时间或权限结论。接口错误返回 code、message、fieldErrors 和 requestId；401 未登录、403 无权限/CSRF、409 版本或幂等冲突、422 输入/业务校验、503 服务故障。输入以 shared/pilot.ts 为准，`GET /contracts` 返回从 Zod 生成的输入 JSON Schema；尚未生成完整 OpenAPI 规范。

| 方法和路径 | 用途／重要约束 |
|---|---|
| GET /auth/start、GET /auth/callback | OAuth state / S256 PKCE；服务端交换令牌，首次待审批 |
| GET /auth/session | 当前身份、有效权限、CSRF；不延长空闲时间 |
| POST /auth/activity、POST /auth/logout | 用户交互续期／注销；仍检查 CSRF |
| GET /records/:kind | kind 为 projects、milestones、tasks、quality、documents、receivables、configuration；cursor/limit，默认 50、最大 200，返回 items/nextCursor |
| GET /records/:kind/:id | 按当前账号权限读取；财务字段脱敏、服务端返回可编辑能力 |
| POST /records/:kind | `{projectId?, data}`；严格输入，不接受伪造审计字段 |
| PUT /records/:kind/:id | `{version, data}`；409 保留草稿，用户刷新后决定重提，禁止自动覆盖 |
| DELETE /records/:kind/:id | `{version}`；软删除、关系处理和审计同事务；项目只取消、不删历史 |
| GET /portfolio | 与项目列表共用 nature/businessType/ownerId/health/statuses/q 授权及过滤条件；金融结果分币种 |
| GET /payments | 项目范围分页记录；需财务查看权限 |
| POST /payments | projectId、receivableId、amount（十进制字符串）、receivedAt（YYYY-MM-DD）、referenceNo；`Idempotency-Key` 16—100 字符 |
| POST /payments/:id/reverse | `{version, reason}`＋Idempotency-Key；保留原款项、冲销原因，禁止重复冲销 |
| GET /people、GET /people/options | 管理员人员列表／授权人员选择项；不暴露应用密钥和飞书令牌 |
| PUT /people/:id | version、approvalStatus、localDisabled、role、grants、revokes；修改撤销会话，保护最后管理员 |
| GET /roles、PUT /roles/:key | 角色配置；自定义 key 使用 custom_ 前缀，带版本；角色删除尚缺 |
| GET /projects/:id/members、PUT 同路径 | 查看／分配项目成员；写操作同时检查全局分配权限和项目管理范围 |
| DELETE /projects/:id/members/:personId | 移除未承担工作成员，保护最后负责人；成员关系版本冲突机制尚缺 |
| POST /projects/:id/files | multipart 单文件流式上传，100 MB；返回 202 和 pending_scan；需轮询状态 |
| GET /files/:id、GET /files/:id/download | 元数据/状态与授权附件下载；只有 available 可下载 |
| POST /files/:id/retry | 仅上传人可重试 scan_failed；病毒拒绝不伪装通过 |
| GET /projects/:id/weekly?date=YYYY-MM-DD | 上海自然周全量统计、当前风险、授权财务；仅草稿，不发送 |
| GET /audits | 分页元信息；先按现有项目范围授权，再检查审计可见条件；完整差异/导出尚缺 |
| GET /operations | 管理员读取 worker 心跳/错误、身份事件积压、文件状态统计 |

2026-09-20 第二轮新增或变更的接口：

| 方法和路径 | 用途／重要约束 |
|---|---|
| PUT /records/:kind/:id、DELETE 同路径 | 请求体可带 `reason`（≤2000 字）写入审计；项目 `contractAmount` 变化时 `reason` 必填（422 REASON_REQUIRED）。服务端派生字段（实际完成时间、检测/复核人、模板快照、移交来源）忽略客户端值 |
| GET /records/tasks | 新增 `mine=1`（本人负责或协作）、`ownerId`、`milestoneId`、`statuses` 筛选；返回 `projectName` 与 `documentCount`；`deliverableRequirement=必须提交` 的任务在未关联资料时不能置为已完成（422 DELIVERABLE_REQUIRED） |
| GET /records/documents、GET /records/configuration | 资料支持 `category`、`associationId`；配置支持 `category`、`businessType`、`enabled` |
| POST /records/quality/:id/remediation | `{version, milestoneId, due?, reason?}`；仅警告/不通过且未关联整改任务的检查项，创建整改任务并回写 `remediationTaskId`，两条审计 |
| POST /records/documents/:id/transfer | `{version, targetProjectId, reason?}`；需源资料读权限与目标项目管理权限；生成带 `sourceDocumentId/sourceProjectId/snapshotVersion` 的副本，源文件不复制、不删除；重复移交 422 |
| GET /records/documents/:id/versions | 按审计返回创建/修改/移交历史及各版本文件、操作人、原因 |
| GET /configuration/summary | 各配置分类总数、启用数、本月新增；业务类型附关联模板数 |
| GET /audits | 返回 `before_data/after_data/reason/source/actor_name/actor_role/category`；支持 `category/action/objectId/actorId/from/to`（上海日期）；受限资料条目仅返回元信息（`restricted`），无财务权限不返回财务分类且脱敏合同金额 |
| GET /audits/export | 同筛选，服务端生成 UTF-8 BOM CSV（≤10000 行，公式注入防护），导出动作本身写审计 |
| DELETE /roles/:key | `{version, reason?}`；仅 `custom_` 且无人使用的角色可删；GET /roles 附 `members` 使用人数 |
| PUT /projects/:id/members | 可带 `version`（现有成员）做乐观并发，返回带版本的成员行；DELETE 成员可带 `version`；负责未完成任务的成员不能移除 |
| POST /payments | 新增 `method`（银行转账/支票/现金/其他）与 `confirmed: true`（凭证核对勾选，服务端强制）；GET /payments 附 `method`、`actor_name` |
| GET /projects/:id/finance?date= | 客户项目回款四卡：合同额、累计已确认、本月底前待收、下月预估、逾期金额/期数、回款进度、下一期；内部项目返回 `customer:false` |
| GET /portfolio | `finance` 改为分币种的客户项目合同/已收/本月待收/下月预估/逾期；新增健康度三色计数 |
| GET /portfolio/timeline?from&to | 时间窗口内授权项目及里程碑（含客户验收标记），分页 |
| GET /resources?from&to | 需 `view_resources`；按人员汇总未完成任务净投入与明细，`conflictAnalysis: 'deferred'` |
| GET /files/:id/preview | 仅 png/jpeg/gif/webp/pdf/纯文本内联预览（sandbox CSP），其余 303 转下载；未扫描通过 409。文件访问权限覆盖移交副本所在项目 |
| GET /files/:id | 新增 `mime`、`previewable` |

2026-09-20 第三轮新增或变更的接口：

| 方法和路径 | 用途／重要约束 |
|---|---|
| GET /people | 查询参数 `q`（姓名/邮箱）、`department`、`role`、`status`（pending/active/disabled）；返回 `open_id`、`department`、`title`、`email`、`wecom_id`、`provider_checked_at`、`provider_error` |
| PUT /people/:id | 新增 `department`、`title`、`email`、`wecomId`（企微 ID 唯一）；仅资料变化时不撤销会话并记 `account_profile` 审计，授权变化才撤销会话（响应 `sessionsRevoked`） |
| GET /people/:id/memberships | 需 `manage_accounts` 或 `assign_members`；按人员列出项目授权关系 |
| GET /options | 已登录即可读；返回启用的业务类型与字段选项组（blocker_category、acceptance_method、document_category、milestone_category）供表单建议 |
| GET /records/configuration | `q` 同时匹配编码；新增 `group` 筛选；标准节点新增 `duration/deliverable/acceptanceCriteria/responsibility/skippable` 字段；模板节点新增 `documentCategory`、`sourceId` |
| PUT/DELETE /records/configuration/:id | 标准节点被启用模板引用不能停用（NODE_IN_USE）、被引用不能删除；字段选项被任务/里程碑/资料/模板节点引用不能删除；业务类型被项目/模板引用不能删除；模板被项目引用不能删除（REFERENCED） |
| GET /records/documents | 新增 `important=true`、`formal=true` 筛选 |
| GET /portfolio/timeline | 里程碑附 `baseline_due` |

项目列表的 statuses 是逗号分隔状态值；金额仅传字符串，不对多币种直接相加。时间戳由服务端生成 UTC，业务日历日期保持字符串。父任务删除解除子任务父关联；里程碑删除连带任务、资料上移。上传后的文件 ID 只有扫描通过且当前调用者可用时才允许成为交付证据。

字段与完整 PRD 的差距在 PILOT_PRD_CHECKLIST.md 和 PILOT_VALIDATION.md 明确记录。本接口说明描述当前实际实现，不能替代全部业务验收。

2026-09-20 本地账号登录接口：

| 方法和路径 | 用途／重要约束 |
|---|---|
| GET /auth/providers | 公开；返回 `{feishu, local}` 表示可用的登录方式 |
| POST /auth/login | 公开；`{login, password}`；成功设置会话 Cookie 并返回 `mustChangePassword`；失败统一 401；连续 5 次失败锁定 15 分钟（423）；按 IP+登录名限流 |
| POST /auth/password | 本地账号修改密码 `{currentPassword, newPassword}`（≥10 位含字母数字）；成功后撤销其他会话；飞书账号 422 |
| POST /people | 需 `manage_accounts`；创建本地账号 `{login, name, role?, password?, department?, title?, email?, wecomId?}`；返回一次性 `temporaryPassword`，账号标记首次登录必须改密 |
| POST /people/:id/password | 需 `manage_accounts`；`{version, reason?}`；仅本地账号；生成新的临时密码、撤销会话、解除锁定 |
| GET /auth/session | 新增 `provider`（feishu/local）与 `mustChangePassword` |


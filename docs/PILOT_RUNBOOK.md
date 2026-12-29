# 多人试用运行与运维手册

2026-09-19。按用户最新要求，本次只完善代码和本地验证，未连接 SSH、发布镜像、修改线上数据库或部署服务。

## 环境与入口

Node 24（本机 24.18.0）、pnpm 11.19.0。原型使用 `pnpm run dev / build`；多人版使用 `pnpm run dev:api` 和 `pnpm run dev:pilot / build:pilot`。多人版静态站点必须与 API 同源；Vite 本地代理 /api/v1 至 127.0.0.1:3001。生产仅 HTTPS。原型继续保留，不能把原型浏览器数据视为共享业务数据库。

复制 docs/pilot.env.example 为不进入源码管理的 .env（本地）或独立安全路径的 .env.pilot（部署）。填写 DATABASE_URL、APP_ORIGIN、飞书租户/应用、文件路径和扫描地址。不要将密钥写入 VITE_*、public 或镜像。数据库应用账号为非超级用户；POSTGRES_PASSWORD 与 PILOT_DB_PASSWORD 应不同。URL 中的数据库密码需要百分号编码；建议用高熵 URL 安全字符。

```text
pnpm install --frozen-lockfile
pnpm run db:migrate
pnpm run dev:api
pnpm run dev:pilot
```

数据库迁移脚本 server/migrations 按编号执行（当前 001–005；004 增加审计分类/原因/来源、成员版本、到账方式；005 增加人员部门/职位/邮箱/企微 ID），保存 SHA256；禁止更改已执行脚本，新增迁移编号。生产启动不会自动播种或自动授予管理员。

## 登录方式（2026-09-20 起：本地账号优先，飞书暂关闭）

环境变量 `LOCAL_LOGIN_ENABLED=true` 开启本地账号登录；`FEISHU_APP_ID/SECRET/TENANT_KEY` 三项齐全时飞书登录自动出现在登录页，两者可并存。当前服务器只启用本地账号，飞书三项留空、`identity-worker` 未启动（compose profile `feishu`）。

- 首位管理员：`pnpm run admin:bootstrap-local <login> [姓名]`（容器内：`docker compose … run --rm migrate node server/cli.ts bootstrap-local-admin <login> <姓名>`），只在没有有效管理员时可用；临时密码只打印一次，首次登录必须修改。
- 其他账号：管理员在「人员审批」→「新建本地账号」创建，临时密码只显示一次；「重置密码」生成新的临时密码并撤销该人员会话。
- 密码规则：至少 10 位且含字母和数字，scrypt 哈希存储；连续 5 次失败锁定 15 分钟；登录接口按 IP+登录名限流 30 次/分钟；用户可在页头「修改密码」，修改后其他设备的会话失效。
- 本地账号与飞书账号在人员页分别标记；飞书状态复核只处理飞书租户账号。

## 身份、审批及撤权

飞书回调为 APP_ORIGIN/api/v1/auth/callback。应用配置与用户可见范围需在真实联调阶段确认。首次登录保存租户＋应用＋open_id，处于待审批状态。操作员核验身份后运行 `pnpm run admin:bootstrap <open_id>`；成功后数据库关闭初始化入口，留下审计。不得使用演示人物或按姓名猜测管理员身份。

管理员在人员审批页维护部门/职位/邮箱/企微 ID、分配角色、批准账号（仅修改资料不撤销会话）；在项目成员页分配负责人、执行人或只读成员。个人禁止覆盖角色允许。修改账号/角色权限会撤销相关会话；项目范围在下一次请求重新检查。自定义角色仅在无人使用时可删除；成员授权带版本号，界面可调整角色或移除成员，负责未完成任务的成员须先移交。审批、本地停用与飞书状态独立，恢复飞书状态不自动批准账号，也不解除本地停用。

身份消费者运行 `pnpm run worker:identity`。事件先入 PostgreSQL 再确认；撤权消费者与文件扫描分离。状态复核每 15 分钟运行，故障记录在 identity-reconcile 状态中。真实飞书 OAuth、离职/冻结、重连及 60 秒指标尚未联调；本地测试只验证已收到事件后的处理逻辑。

## 文件

运行 `pnpm run worker:files`；ClamAV 必须可访问且病毒库有效。文件状态为 pending_scan / scanning / available / rejected / scan_failed，只有 available 可关联和下载。扫描失败提供重试入口。文件流式上传，100 MB 上限、100 GB 总配额，磁盘剩余不足 20% 拒绝上传。旧 blob 不覆盖，历史不自动物理清理。下载逐次授权，NGINX 不公开文件卷。2026-09-20 起提供安全类型内联预览（图片/PDF/纯文本，其余转附件下载）、按审计的版本历史，以及固定版本的商机资料移交；文件访问按所有引用该文件的资料/检查项逐项目授权。

## 演示数据

演示导入仅在 PILOT_DATA_MODE=demo 且空业务库运行：`pnpm run demo:seed <已批准管理员内部ID>`。复用交接演示结构，客户匿名化、项目加演示标记，不复制虚拟管理员、付款或浏览器用户数据。交接演示中的月/日使用演示项目年份转换；真实历史数据不据此补造年份。该导入不是历史业务迁移工具。

## Linux 部署（2026-09-20 已部署到 pm.greatsellai.com）

服务器：腾讯云广州 `ins-floylouc`，Ubuntu 26.04，4 vCPU / 3.7 GB / 69 GB，公网 `123.207.238.141`，域名 `pm.greatsellai.com`。SSH：`ssh -i ~/.ssh/pm_greatsellai.pem ubuntu@123.207.238.141`（私钥来自交接目录，本机权限已限制为当前用户只读）。

服务器布局：

| 路径 | 内容 |
|---|---|
| `/srv/gsai-pilot/app` | 源码（不含 node_modules/构建产物/密钥），`.env.pilot` 软链到 `../pilot.env` |
| `/srv/gsai-pilot/pilot.env` | 环境文件（0600）：域名、数据库口令（服务器上随机生成）、飞书配置、端口 |
| `/srv/gsai-pilot/tls` | 由 certbot 复制的 `fullchain.pem`/`privkey.pem`（Let's Encrypt，到期 2026-12-19，续期钩子自动复制并 reload nginx） |
| `/srv/gsai-pilot/acme` | ACME webroot，由栈内 nginx 的 80 端口提供，`certbot renew` 已改为 webroot 方式 |
| `/srv/gsai-pilot/backup` | `gsai-pilot-backup.timer` 每 6 小时的 `pg_dump` 与文件卷归档，保留 14 天（异机 restic 尚未配置） |
| Docker 卷 `gsai-pilot_database` / `gsai-pilot_files` / `gsai-pilot_virus-definitions` | 数据库、文件、病毒库 |

常用命令（在 `/srv/gsai-pilot/app` 执行，`C="docker compose --env-file /srv/gsai-pilot/pilot.env -f compose.pilot.yaml"`）：

```text
$C ps                                   # 状态
$C build --pull                         # 重新构建（源码更新后）
$C --profile maintenance run --rm migrate
$C up -d api file-worker clamav web     # 启动/更新核心服务
$C --profile feishu up -d identity-worker   # 填好 FEISHU_* 后再启动身份事件消费者
$C logs --tail 100 api
sudo systemctl start gsai-pilot-backup.service && ls /srv/gsai-pilot/backup
```

已知边界：容器镜像使用腾讯镜像加速与 npm 镜像构建；`web` 容器对外映射 80/443（443→容器 8443）；栈内 `api`、`database`、`clamav` 不对外开放。发布新版本先运行备份，再 build → migrate → up。

## Linux 部署准备（原始说明）

安全环境文件、TLS fullchain.pem/privkey.pem、应用可见范围准备后，在 Linux 使用 compose.pilot.yaml。先备份，再运行 maintenance profile 的 migrate，再启动服务。数据库和文件卷根据 PILOT_STACK_NAME 隔离；web 默认仅绑定 127.0.0.1:8443，公网入口须按实际网络配置。

```text
docker compose --env-file /secure/pilot.env -f compose.pilot.yaml config
docker compose --env-file /secure/pilot.env -f compose.pilot.yaml build --pull
docker compose --env-file /secure/pilot.env -f compose.pilot.yaml --profile maintenance run --rm migrate
docker compose --env-file /secure/pilot.env -f compose.pilot.yaml up -d --wait
pnpm run test:smoke
```

PILOT_ENV_FILE 指向同一安全配置文件；SMOKE_ORIGIN 指向实际 HTTPS 入口。固定镜像摘要见 Dockerfile.pilot/Compose。完整 Linux 构建、TLS、ClamAV、容器重建以及 worker 就绪尚未验收；Compose config 通过不等同于部署通过。

## 备份、恢复及回滚

scripts/pilot-backup.sh 是待 Linux 联调的 pg_dump＋restic 加密异机备份入口。要求数据库工具主版本匹配、RESTIC_REPOSITORY/RESTIC_PASSWORD_FILE 和独立 BACKUP_STAGING；由运维设置每 30 分钟调度、备份失败/超过 1 小时告警。保留 168 个小时点与 30 个日点。密码文件权限 0600，不进入容器镜像。

恢复必须到新数据库和新文件目录：停止目标写入、还原 dump、还原文件、校验哈希/扫描状态/关联/账号权限，运行冒烟和人工验收，再切换入口。不要覆盖运行中的真实卷。本机 test:restore 已用真实 pg_dump/pg_restore 验证独立库和文件恢复，但不是异机灾备；RPO≤1h/RTO≤4h 尚未测量。

升级采用增量兼容迁移，保存旧应用镜像和恢复点。回滚需要匹配的数据库与文件快照；严禁只降级镜像后假设数据库兼容。系统支持空库迁移，但审核人员/配置迁移到独立真实环境的正式切换工具尚未完成。身份撤权、异机恢复和剩余业务验收前，仅可使用演示数据。

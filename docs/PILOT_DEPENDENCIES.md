# 多人试用新增依赖评估

锁定依据：package.json / pnpm-lock.yaml；本轮已安装和实际类型/构建/运行检查。复用既有 React 19、Vite、Tailwind、Base UI、Decimal、Playwright 及权限/金额/甘特组件，不引入另一套 UI 框架。

| 包 | 锁定版本 | 许可证 | 官方链接 | 兼容/维护/性能与引入成本 |
|---|---|---|---|---|
| fastify | 5.12.5 | MIT | [官方](https://github.com/fastify/fastify) | 官方生态成熟，Node 24 与 v5 兼容；路由/注入测试复用。需要维护 HTTP 生命周期。 |
| @fastify/cookie | 11.1.2 | MIT | [官方](https://github.com/fastify/fastify-cookie) | 同生态会话 Cookie 解析；签名不代替服务端会话。 |
| @fastify/multipart | 10.1.1 | MIT | [官方](https://github.com/fastify/fastify-multipart) | 流式处理减少大文件内存；限制为 100 MB；必须持续检查截断/断开。 |
| @fastify/rate-limit | 11.2.0 | MIT | [官方](https://github.com/fastify/fastify-rate-limit) | OAuth 入口限流；单 API 进程内计数，未来多副本需共享限流。 |
| drizzle-orm | 0.45.2 | Apache-2.0 | [官方](https://github.com/drizzle-team/drizzle-orm) | TypeScript/pg 兼容；用于 schema/查询基础，关键事务显式 SQL，维护成本集中在版本化迁移。 |
| pg | 8.23.0 | MIT | [官方](https://github.com/brianc/node-postgres) | 成熟 PostgreSQL 驱动；连接池最多 15；SQL DATE 保持字符串，金额不转浮点。 |
| zod | 4.6.5 | MIT | [官方](https://github.com/colinhacks/zod) | 前后端 DTO 与严格校验共用；复用 JSON Schema 生成，避免重复接口定义。 |
| @tanstack/react-query | 5.103.1 | MIT | [官方](https://github.com/TanStack/query) | React 19 数据缓存/刷新/失效；轮询 15 秒，不覆盖表单草稿，不保存业务到 localStorage。 |
| oauth4webapi | 3.8.8 | MIT | [官方](https://github.com/panva/oauth4webapi) | 标准授权码/PKCE/state/令牌响应处理；飞书真实 v3 互操作仍待联调。 |
| @larksuiteoapi/node-sdk | 1.74.0 | MIT | [官方](https://github.com/larksuite/node-sdk) | 飞书官方长连接事件客户端；独立身份 worker，SDK 体积只在服务端。需真实事件/重连验证。 |
| embedded-postgres | 18.4.0-beta.17 | MIT | [官方](https://github.com/leinelissen/embedded-postgres) | 仅开发测试；在 Windows 启动真实 PostgreSQL 18.4，无容器也能测事务。生产使用 18.6；测试包不能取代生产版本验收。 |

基础设施：[PostgreSQL 18.6](https://www.postgresql.org/support/versioning/)（PostgreSQL License）、[Node 24.18.0](https://nodejs.org/en/about/previous-releases)（MIT 及随附第三方声明）、[NGINX 1.30.0](https://nginx.org/en/download.html)（BSD-2-Clause）、[ClamAV 1.4.6 LTS](https://docs.clamav.net/faq/faq-eol.html)（GPL-2.0）已在容器配置锁定镜像摘要，但未完成 Linux 镜像运行验证。ClamAV 独立容器，病毒库更新、内存和扫描延迟需要目标主机实测；若分发容器应保留许可、版权及适用源码提供义务。

备份脚本复用 [restic](https://restic.net/)（BSD-2-Clause），本机未安装、未锁定版本、未实际异机运行，因此不列为已验证依赖。部署阶段须补固定版本与许可证制品。

Drizzle Kit 0.31.10 调研后移除：项目采用已审查的显式 SQL 迁移，无自动生成器运行需求，且它带入旧 esbuild 的开发依赖告警。保留 Drizzle ORM。移除后 pnpm audit --json 为 0 个已知漏洞（670 个总条目）；不表示未来无漏洞或应用已通过安全认证。许可证全量结果见 test-results/pilot-licenses.json，审计见 test-results/pilot-dependency-audit.json。

宽松许可证包可用于内部私有应用，交付制品需保留第三方许可声明。源码包本身无明确 LICENSE，不能推断可公开再发布。主版本升级应重新测 API、数据库迁移、身份和扫描协议；严禁用自动升级替代兼容验证。

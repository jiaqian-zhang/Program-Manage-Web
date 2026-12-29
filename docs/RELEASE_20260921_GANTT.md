# 甘特图及前端视觉发布记录

- 发布时间：2026-09-21，北京时间约 19:49。
- 地址：https://pm.greatsellai.com
- 前端镜像：`gsai-pilot-web:20260921-gantt1`
- 镜像 ID：`sha256:c11d5af81275f23455030dc0c88172db5a969ccdc7b280acec8d05b4a1d45556`
- 上一前端：`gsai-pilot-web:20260921c`，镜像 ID `sha256:c96060ff1ca460aed3d5a783d5c4b185063c1307cf7c48ee3deda0576497f6be`。

## 发布范围与方式

发布当前已验证的多人版前端，包括之前本地的视觉精修和本次甘特画布。重新执行 `corepack pnpm run build:pilot`，包含类型检查；将构建产物、源码快照及 SHA256 清单上传服务器独立发布目录 `/srv/gsai-pilot/releases/20260921-gantt1`。包采用明确文件列表，不包含密钥、环境文件、node_modules、测试数据库或会话。

在 Linux 服务器基于上一版 NGINX 镜像构建新版镜像，覆盖新入口并保留旧哈希静态资源，供已经打开的浏览器继续加载。此发布是本地编译前端、Linux 构建运行镜像，不声称重新执行了完整 Dockerfile 的依赖安装及后端构建。

Compose 仅将 web 的 image 固定为新版本，再用 `up -d --no-deps --no-build web` 更新。API、文件消费者、数据库和扫描容器未重建；没有执行数据库迁移、播种、清库或账号修改。后端仍为 `20260921c`。飞书关闭、本地登录开启。比对本地与服务器的 server/shared/lib：两处原始哈希差异为行尾差异，文本 diff 无变更。

服务器 app 目录同步了 app、components、hooks、public、main.tsx、index.html、package.json、pnpm-lock.yaml。同步前源码归档为发布目录内 `frontend-source.before.tgz`，原 Compose 为 `compose.before.yaml`。下次发布需显式选择新前端镜像版本，勿继续覆盖此发布标签。

## 实际验证

| 验证 | 结果 |
| --- | --- |
| 本地 `corepack pnpm run build:pilot` | 类型检查与构建通过 |
| 服务器备份服务 | Result=success，ExecMainStatus=0 |
| 上传包 `sha256sum -c SHA256SUMS` | 全部通过 |
| Linux 新前端镜像构建及静态文件存在检查 | 通过 |
| 容器 NGINX 配置检查 | 通过 |
| `SMOKE_ORIGIN=https://pm.greatsellai.com pnpm run test:smoke` | live、ready 及未登录项目请求 401 均通过 |
| 线上静态文件字节校验 | index.html、全部新 JS/CSS、登录 SVG 与本地构建 SHA256 一致 |
| 实际 Edge 153 浏览器 | 登录、项目总览、现有项目甘特加载通过 |
| 线上甘特交互 | 定位并放大超过 100%，中心误差 <4px，拖拽、复位通过 |
| 390px 窄屏 | 登录页和项目甘特无页面横向溢出 |
| 浏览器错误及业务写请求 | 0 页面异常、0 HTTP 5xx、0 records 写请求 |

线上验证脚本为 `work/verify-gantt-release.mjs`，从既有本地安全交付文件在内存读取账号，不打印或归档口令和会话。没有新增线上测试业务记录。仅保留无业务数据的登录页截图：`test-results/release-login-desktop.png`、`release-login-mobile.png`；结构化结果为 `test-results/release-20260921-gantt1.json`。本次未重跑全量集成、压力或恢复测试；之前的测试边界见甘特优化说明。既有 Lint 问题未作为本次已通过项。

## 备份与回退

发布前已触发服务器既有备份服务，生成 `pilot-20260921T114612Z.dump` 与 `files-20260921T114612Z.tgz`，位于 `/srv/gsai-pilot/backup`。这是同机发布恢复点，不是异机灾备验收。

如需回退本次前端，服务器执行：

```sh
cd /srv/gsai-pilot/app
cp /srv/gsai-pilot/releases/20260921-gantt1/compose.before.yaml compose.pilot.yaml
docker compose --env-file /srv/gsai-pilot/pilot.env -f compose.pilot.yaml up -d --no-deps --no-build web
```

数据库无需回退，因为本次未改变数据结构或业务数据。源码可从 `frontend-source.before.tgz` 恢复；恢复源码前应另存后续编辑，不能盲目覆盖未来改动。本次保存了回退制品，未在线切回旧版本进行演练。

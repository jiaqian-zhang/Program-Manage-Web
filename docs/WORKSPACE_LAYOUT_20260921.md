# 全业务模块独立布局与发布

## 用户确认的需求

2026-09-21 用户明确选择“每个模块可独立移动、缩放并调整布局”。本轮把能力扩展到当前多人版业务页面，而非仅提供甘特或整页缩放。顶部账号区域、侧边导航和视图工具保持固定，作为操作与恢复入口。

## 实现与使用

- 主要功能区、列表、业务卡片分别使用 `MovableModule`；项目、里程碑、任务、交付验证、资料、财务、配置、人员、权限、审计、资源、周报与两类甘特均接入。
- 拖动模块标题或其中的按钮区域移动所属模块；轻点按钮继续执行原业务操作。移动超过 6px 时阻止这次拖动产生的业务点击。
- 每块提供 50%–200% 独立缩放、右边缘调宽、单块还原；选中模块置于前层。移动手柄支持方向键 10px、Shift＋方向键 50px。
- 外层保留 50%–300% 整体缩放、空白平移和聚焦选中区域；嵌套甘特使用自身交互，避免同时改变两个画布。
- 输入框、下拉框、文本编辑区保留编辑行为。切到“选择文字”关闭布局拖动，便于复制文字。
- “恢复模块布局”清除当前页面布局并复位视图，不重新挂载业务表单，不丢失当前输入。
- 仅保存位置、宽度和缩放偏好，按用户 ID、视图与项目分隔存储在当前浏览器 localStorage，不调用业务写接口，不跨设备同步。格式错误回退默认布局，存储失败显示提示。

## 复用和修复

- [react-rnd 10.5.3](https://github.com/bokuweb/react-rnd)：MIT；React >=16.3，匹配 React 19；复用 react-draggable 与 re-resizable。已锁定版本与传递依赖，无手写拖拽引擎。
- [react-zoom-pan-pinch 4.2.0](https://github.com/BetterTyped/react-zoom-pan-pinch)：MIT；复用现有依赖处理整体视图及甘特缩放。
- `react-rnd` 的定位通过独立占位层适配原有文档流，避免初始模块重叠；观察实际内容高度，以适应异步数据和表单展开。
- 保留精确父级缩放值计算拖动距离；选中提示固定占位，避免按下按钮后界面移位使点击丢失。
- 根据缩放库的真实实现使用无前导点的排除类名，消除非法选择器异常；关闭滚轮弹性越界，避免快速复位后又被回弹覆盖。

## 验证证据

| 命令／场景 | 结果 |
| --- | --- |
| `corepack pnpm run build:pilot` | 最终发布制品类型检查、构建通过 |
| `corepack pnpm run build` | 通过；原型大包警告仍在 |
| `corepack pnpm run test` | 15/15 |
| `corepack pnpm exec playwright test --config work/playwright.workspace.config.ts` | 最终版本 1 个综合场景通过，10.7s；覆盖独立移动、缩放隔离、父级放大后的拖动距离、调宽、键盘、输入保留、刷新恢复、按钮拖动与点击区分、16 个本地账号可见视图、嵌套甘特、390px 及模拟触屏拖动 |
| `corepack pnpm exec playwright test --config work/playwright.gantt.config.ts` | 1 个综合场景通过，23.9s；小任务聚焦、平移、缩放、键盘、Ctrl＋滚轮、模拟双指、排期和版本不变 |
| 新组件及交互测试定向 `oxlint --threads 1` | 通过 |
| 全量 `oxlint --threads 1` | 已执行，tsgolint 因 Windows 内存分配失败退出；不能报告全量 Lint 通过 |
| `corepack pnpm audit --audit-level=high` | 未发现已知漏洞 |
| `corepack pnpm install --frozen-lockfile` | 通过 |
| `SMOKE_ORIGIN=https://pm.greatsellai.com pnpm run test:smoke` | live、ready、未登录拒绝通过 |
| `node work/verify-workspace-release.mjs` | 线上静态文件逐个哈希匹配；真实登录、独立拖动和缩放、刷新保存、18 个管理员可见视图、项目甘特与 390px 均通过；0 页面异常、0 HTTP 5xx、0 records 写请求 |

截图：`test-results/workspace-layout-desktop.png`、`workspace-layout-mobile.png`。线上证据：`test-results/release-20260921-workspace1.json`。线上验证使用隔离浏览器上下文、已有安全交付账号，不输出凭据，不创建业务记录，不截取业务资料。实体触屏设备未验证，浏览器触控是模拟验证。本轮未重新执行数据库集成、负载与灾备测试；既有全量 Lint 问题不作为通过项。

## 发布与回退

- 地址：https://pm.greatsellai.com
- 北京时间 2026-09-21 20:50 发布。
- 镜像 `gsai-pilot-web:20260921-workspace1`；ID `sha256:cbe17563d0b1aa72efb743f8a3ce2c58720df03fe2751f6fd5d01405ba2fd382`。
- 发布目录 `/srv/gsai-pilot/releases/20260921-workspace1`：源码快照、构建包、SHA256 清单、镜像构建文件、旧 Compose 和旧前端源码归档。
- 本地编译前端，在 Linux 基于上一版 web 镜像构建新镜像，保留旧哈希资源；不是全后端重新构建。只更新 web，API/数据库/文件消费者/扫描服务没有重建或迁移；本地账号仍开启，飞书仍关闭。
- 发布前备份成功：`pilot-20260921T125031Z.dump`、`files-20260921T125031Z.tgz`。这是同机备份，不声称通过异机灾备。
- 服务器同步本轮前端源码及依赖清单，供后续维护；没有删除用户文件。后续发布需选择新镜像标签。

回退前端：

```sh
cd /srv/gsai-pilot/app
cp /srv/gsai-pilot/releases/20260921-workspace1/compose.before.yaml compose.pilot.yaml
docker compose --env-file /srv/gsai-pilot/pilot.env -f compose.pilot.yaml up -d --no-deps --no-build web
```

旧前端源码在发布目录 `frontend-source.before.tgz`；恢复前先保存后续修改。本次未改变数据库，无需回退数据库。已保留回退制品，未在线执行回退演练。

## 文件变更

新增 `components/movable-module.tsx`、`components/workspace-viewport.tsx`、`tests/pilot-browser/workspace-layout.spec.ts` 和本文档；修改 `app/globals.css`、`components/gantt-viewport.tsx`、`components/pilot/{PilotApp,WorkPanels,PilotPanels,TimelinePanel}.tsx`、`package.json`、`pnpm-lock.yaml` 及原甘特测试（嵌套滚动下先滚到目标再拖动）。工作目录另保存测试配置、发布脚本与在线验证脚本。没有删除文件。

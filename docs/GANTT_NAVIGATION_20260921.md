# 甘特图视觉与平移缩放

## 完成内容

多人版单项目甘特、多项目甘特，以及复用同一单项目组件的原型视图加入可拖拽缩放画布。

- 拖动任务条或空白处平移视野，不修改任务日期、顺序、进度或权限。
- 双击任务条聚焦，或从“定位任务或节点”列表选择目标后点“居中放大”。自动聚焦最高 300%，可继续放大至 400%。
- 支持 25%–400% 缩放、Ctrl + 滚轮、双指缩放、画布键盘方向键、适合画布和复位。
- 工具栏和已选任务详情不随画布缩放，始终可读；较小任务条不强行挤入名称，可在固定详情区查看完整名称、起止日期和状态。
- 调整网格、状态颜色、任务条文字与行间距；原计划灰条移动到实际条下方；多项目日期表头与实际时间轴对齐。
- 保留里程碑展开/收起、任务与节点编辑、删除、客户验收和延期标识。编辑按钮不作为平移手势起点。
- 遵循系统“减少动画”设置；任务条用原生按钮保证键盘入口。

整个画布（包括左侧名称列）一起移动。默认缩放为 100%，可随时复位；不持久化视野变换。日期仍通过原有编辑表单修改。大量行时，受最小缩放比例限制，“适合画布”未必能一次显示所有行，可结合定位列表和平移查看。

## 开源方案评估

| 方案 | 核验版本 / 许可证 | 选择理由 |
|---|---|---|
| [react-zoom-pan-pinch](https://github.com/BetterTyped/react-zoom-pan-pinch) | 4.2.0 / MIT | 已采用并精确锁定。React 组件提供手势、变换、zoomToElement、fitToView 和键盘导航；无需重写权限和甘特业务。注册表维护时间为 2026-09-03；React/React DOM peer 范围为 `*`，本项目 React 19 的实际构建及浏览器验证通过。无额外运行时依赖。 |
| [@panzoom/panzoom](https://github.com/timmywil/panzoom) | 4.6.2 / MIT | 可行的通用 DOM 变换库，但需要额外封装 React 生命周期与目标聚焦。本项目优先使用已有 React 封装。未安装此方案。 |

业务渲染继续复用现有组件；不引入会改变排期模型的完整甘特库。新增复用组件为 `components/gantt-viewport.tsx`。库的浏览器代码引入约 15–16 kB gzip 的额外构建体积（按本次共享块前后观察），未做运行时性能基准，不宣称性能提升。

`pnpm audit --audit-level=high` 本次返回未发现已知漏洞；这不是对未来漏洞的保证。MIT 许可证保存在安装包中，锁文件纳入交付。库不增加外部数据请求或服务端依赖。

## 验证与证据

| 实际执行 | 结果 |
|---|---|
| `corepack pnpm add --save-exact react-zoom-pan-pinch@4.2.0` | 安装成功，package 与锁文件更新 |
| `corepack pnpm run typecheck` / `build:pilot` | 通过；最终修改后重新构建多人版 |
| `corepack pnpm run build` | 通过；原型仍有已有的大包体警告 |
| `corepack pnpm run test` | 15/15 通过 |
| `corepack pnpm exec playwright test --config work/playwright.gantt.config.ts` | 1 个综合浏览器场景通过，覆盖新建测试项目/里程碑/任务、一日任务精确居中、缩放、任务条拖拽、双击聚焦、复位、适合画布、键盘、Ctrl 滚轮、模拟双指手势、手机宽度、多项目定位 |
| `corepack pnpm exec playwright test tests/e2e/project-flows.spec.ts` | 2/2 原有流程通过：里程碑编辑与展开、任务编辑与交付关联 |
| `corepack pnpm audit --audit-level=high` | 未发现已知漏洞 |
| 定向 `oxlint --threads 1` | 新组件、app/page.tsx、新增浏览器测试通过；WorkPanels.tsx 仍有接手时 8 个未使用导入错误 |

初次完整 Lint 因本机内存不足中断，随后使用单线程定向检查。全仓既有 Lint 问题本轮未清理，不报告全仓通过。首次预览浏览器测试遇到过期夹具会话及测试请求缺少 Origin，已修正测试登录恢复和请求头后实际通过；没有放宽服务端校验。

测试对任务版本、开始与结束日期做前后比对，且监听业务接口，确认视野操作产生 0 次 records 写请求。中心误差断言小于 4px。桌面 1440×1000，手机视口 390×844，无横向溢出或页面脚本错误。双指手势通过 Chromium CDP 模拟，未测试实体触屏设备。

可重复测试位于 `tests/pilot-browser/gantt-navigation.spec.ts`，会随常规多人浏览器套件运行。此次针对现有本地预览使用 work 下配置，没有重启或清理用户原有测试数据库。新增“甘特交互验收”测试项目留在本机，便于用户查看。截图：`test-results/gantt-desktop.png`、`test-results/gantt-mobile.png`。

## 文件与运行

修改 `app/page.tsx`、`components/pilot/WorkPanels.tsx`、`app/globals.css`、`package.json`、`pnpm-lock.yaml`。
新增 `components/gantt-viewport.tsx`、`tests/pilot-browser/gantt-navigation.spec.ts`、本文。没有删除文件。
备份位于 `D:\oa\gantt-baseline-20260921`。

本机 `http://127.0.0.1:4175` 已使用更新后的多人版构建，刷新后可在“多项目甘特”或项目内“项目甘特与交付路线”查看。线上未部署。

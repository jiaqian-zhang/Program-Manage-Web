# 开源复用与依赖评估（2026-09-18）

优先保留原有 React、Base UI、shadcn 原语、Tailwind、回款计算与 IndexedDB 契约。未引入新的状态管理、路由或表单框架。安装版本以锁文件和本地 package.json 为准。

## 本轮引入/升级

| 方案 | 版本/许可证 | 维护与兼容 | 安全、性能与成本 | 决策 |
| --- | --- | --- | --- | --- |
| [decimal.js](https://github.com/MikeMcl/decimal.js) | 10.6.0 / MIT | 成熟稳定；内置类型、无依赖，ESM/TS 可用 | 十进制相加/相减；沿用 number 存储；金额限制至 1e12、最多两位小数；增加少量前端体积 | 运行依赖，用于款项精度 |
| [Playwright](https://github.com/microsoft/playwright) | 1.63.0 / Apache-2.0 | 活跃维护；支持 Node >=20、Windows Edge 和 Linux Chromium | 仅开发依赖；独立浏览器上下文；下载与内存成本较高，使用单 worker | 浏览器集成/E2E与截图证据 |
| [Vite](https://github.com/vitejs/vite/releases/tag/v8.0.16) | 8.0.13 → 8.0.16 / MIT | 同一主次版本的兼容补丁；不盲目升到 8.3 | 修复 Windows 开发服务器文件访问及 UNC 路径公告；本地仍只绑定回环地址 | 升级并重跑构建/测试 |
| [esbuild](https://github.com/evanw/esbuild) | 0.27.3 → 0.28.2 / MIT | 满足 Vite 8.0.16 的 ^0.27.0 或 ^0.28.0 可选 peer 范围 | 修复 Windows servedir 文件读取问题；固定为开发依赖以保证锁文件不保留旧 peer | 显式锁定修复版本 |
| [NGINX](https://nginx.org/en/download.html) | 1.27-alpine → 1.30-alpine / BSD-2-Clause | 官方稳定分支，多阶段静态运行时 | 无新增业务服务；补足 location 对安全响应头的继承覆盖问题；完整容器状态见验证报告 | 更新运行时分支 |

## 评估后未引入

| 方案 | 版本/许可证 | 决策与原因 |
| --- | --- | --- |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval) | 6.3.0 / Apache-2.0 | 与 TS/浏览器匹配，体积小、无依赖；当前原生 IndexedDB 服务可复用，替换增加数据库迁移和事务语义风险，因此不引入 |
| [Zod](https://github.com/colinhacks/zod) | 4.6.5 / MIT | 活跃维护；适合 API schema，但当前无真实 API。将 20+ 数据结构全部转换成本较高，本轮保留既有校验并增加日期/金额/本地恢复边界 |

## 安全核验

初始 `pnpm audit --json`：高 1、中 1、低 1。升级后再次审计：0 告警（563 个依赖条目）。这是执行时的注册表已知漏洞检查，不代表未来无漏洞，也不是整个应用的安全认证。公告： [Vite Windows 路径绕过](https://github.com/advisories/GHSA-fx2h-pf6j-xcff)、[Vite UNC 路径](https://github.com/advisories/GHSA-v6wh-96g9-6wx3)、[esbuild Windows 文件读取](https://github.com/evanw/esbuild/security/advisories/GHSA-g7r4-m6w7-qqqr)。

`pnpm licenses list --json` 已执行，完整结果保存在工作区 `audit-20260918/licenses.json`。下面列出直接依赖，含项目本来已有的组件。许可证兼容性结论限于这些宽松许可证可用于私有应用，分发时须保留各包版权/许可声明；项目自身没有 LICENSE，不能据此推断项目源码允许对外再发布。

## 实际安装的直接依赖

| 包 | 实际版本 | 许可证 | 用途 | 官方来源 |
| --- | --- | --- | --- | --- |
| `@base-ui/react` | 1.7.0 | MIT | 运行/组件 | [官方](https://base-ui.com) |
| `@shadcn/react` | 0.3.0 | MIT | 运行/组件 | [官方](https://ui.shadcn.com) |
| `class-variance-authority` | 0.7.1 | Apache-2.0 | 运行/组件 | [官方](https://github.com/joe-bell/cva#readme) |
| `clsx` | 2.1.1 | MIT | 运行/组件 | [官方](https://github.com/lukeed/clsx) |
| `cmdk` | 1.1.1 | MIT | 运行/组件 | [官方](https://github.com/pacocoursey/cmdk#readme) |
| `date-fns` | 4.1.0 | MIT | 运行/组件 | [官方](https://github.com/date-fns/date-fns) |
| `decimal.js` | 10.6.0 | MIT | 运行/组件 | [官方](https://github.com/MikeMcl/decimal.js) |
| `embla-carousel-react` | 8.5.2 | MIT | 运行/组件 | [官方](https://www.embla-carousel.com) |
| `input-otp` | 1.4.2 | MIT | 运行/组件 | [官方](https://input-otp.rodz.dev/) |
| `lucide-react` | 1.31.0 | ISC | 运行/组件 | [官方](https://lucide.dev) |
| `react` | 19.2.6 | MIT | 运行/组件 | [官方](https://react.dev/) |
| `react-day-picker` | 9.8.1 | MIT | 运行/组件 | [官方](https://daypicker.dev) |
| `react-dom` | 19.2.6 | MIT | 运行/组件 | [官方](https://react.dev/) |
| `react-resizable-panels` | 4.5.8 | MIT | 运行/组件 | [官方](https://react-resizable-panels.vercel.app/) |
| `recharts` | 3.8.0 | MIT | 运行/组件 | [官方](https://github.com/recharts/recharts) |
| `shadcn` | 4.18.0 | MIT | 运行/组件 | [官方](https://github.com/shadcn-ui/ui) |
| `tailwind-merge` | 3.6.0 | MIT | 运行/组件 | [官方](https://github.com/dcastil/tailwind-merge) |
| `tw-animate-css` | 1.4.0 | MIT | 运行/组件 | [官方](https://github.com/Wombosvideo/tw-animate-css#readme) |
| `@playwright/test` | 1.63.0 | Apache-2.0 | 开发/验证 | [官方](https://playwright.dev) |
| `@tailwindcss/postcss` | 4.2.1 | MIT | 开发/验证 | [官方](https://tailwindcss.com) |
| `@types/node` | 22.19.19 | MIT | 开发/验证 | [官方](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node) |
| `@types/react` | 19.2.14 | MIT | 开发/验证 | [官方](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react) |
| `@types/react-dom` | 19.2.3 | MIT | 开发/验证 | [官方](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react-dom) |
| `@vitejs/plugin-react` | 6.0.2 | MIT | 开发/验证 | [官方](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#readme) |
| `esbuild` | 0.28.2 | MIT | 开发/验证 | [官方](https://github.com/evanw/esbuild) |
| `oxfmt` | 0.61.0 | MIT | 开发/验证 | [官方](https://oxc.rs/docs/guide/usage/formatter) |
| `oxlint` | 1.76.0 | MIT | 开发/验证 | [官方](https://oxc.rs/docs/guide/usage/linter) |
| `oxlint-tsgolint` | 7.0.2001 | MIT | 开发/验证 | [官方](https://github.com/oxc-project/tsgolint#readme) |
| `tailwindcss` | 4.2.1 | MIT | 开发/验证 | [官方](https://tailwindcss.com) |
| `typescript` | 5.9.3 | Apache-2.0 | 开发/验证 | [官方](https://www.typescriptlang.org/) |
| `vite` | 8.0.16 | MIT | 开发/验证 | [官方](https://vite.dev) |

# 交接包 Manifest

| 项目 | 内容 |
| --- | --- |
| 产品 | GSAI Project Manager |
| 交接版本 | 0.1.0-handover.20260917 |
| 生成日期 | 2026-09-17（北京时间） |
| 交付形态 | 源码 + 技术 PRD + 测试 + 构建产物 + Docker 配置 |
| 数据性质 | 脱敏演示数据；浏览器本地存储原型 |

## 包含内容

- `app/`、`components/`、`hooks/`、`lib/`：应用源码。
- `tests/`：自动化测试。
- `docs/`：PRD、架构、字段规范、追溯、Open Questions、交接指南。
- `handover/`：本 Manifest。
- `public/`、`index.html`、`main.tsx`：静态入口和资源。
- `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`：依赖与命令。
- `tsconfig.json`、`vite.config.ts`、样式/组件配置：构建配置。
- `Dockerfile`、`compose.yaml`、`docker/`、Windows 启停脚本：本地容器运行。
- `dist/`：已通过交接验证的静态构建产物。
- `README.md`、`CONTRIBUTING.md`、`AGENTS.md`：使用和协作说明。

## 明确排除

- `.git/`、个人 Git 配置和提交凭据。
- `node_modules/`、包管理缓存和本地工具目录。
- `.openai/`、Sites 工作区信息和托管账号配置。
- `.env*`、token、私钥和任何真实客户数据。
- `.next/`、`.vinext/`、`.wrangler/`、日志和临时目录。
- 浏览器 localStorage/IndexedDB 中的个人会话数据。

## 验证记录

打包前必须执行：

```powershell
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run lint
```

本次交接验证结果：

- `pnpm run typecheck`：通过。
- `pnpm run test`：通过，4/4。
- `pnpm run build`：通过；输出 `dist/`。构建器提示主 JavaScript 包超过 500 kB，列为生产化拆包项，不影响当前运行。
- `pnpm run lint`：通过。
- ZIP SHA-256：见压缩包同目录的同名 `.sha256` 文件和最终交付消息。

## 使用顺序

1. 阅读 `docs/PRD.md` 的事实标识和范围。
2. 阅读 `docs/OPEN_QUESTIONS.md`，不要把未确认项直接编码。
3. 按 `docs/HANDOVER_GUIDE.md` 安装、验证和启动。
4. 以 `docs/TRACEABILITY.md` 定位需求对应代码。
5. 生产开发前先关闭阻断类 Open Questions。

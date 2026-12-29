# AGENTS.md

本文件是 `gsai-project-manager` 的协作与自动化约定，适用于仓库根目录及其子目录。

## 项目定位

- 这是一个 React 19 + TypeScript + Vite 的中文项目管理工作台。
- 当前交付形态是前端交互原型：初始数据在 `app/page.tsx`，用户修改保存在浏览器 `localStorage`。
- GitHub `hopeoverseas/gsai-project-manager` 的 `main` 分支是团队协作基线。不要把个人分支或生成产物当作基线。

## 开始工作前

1. 查看 `git status`，保留已有未提交改动，不要使用 `git reset --hard` 或覆盖他人文件。
2. 同步最新基线：`git fetch origin`，确认后使用 `git pull --ff-only origin main`。
3. 从 `main` 创建主题分支；提交前检查是否意外包含凭据、构建产物或本地配置。

## 常用命令

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm run lint
pnpm run build
pnpm run format
```

提交或 PR 至少运行 `pnpm run typecheck` 和 `pnpm run build`。依赖发生变化时同步更新 `pnpm-lock.yaml`。

## 代码边界

- `app/page.tsx` 负责页面组合、视图级状态、演示数据和业务操作；新增视图优先在这里保持现有数据契约。
- `components/ui/` 只放可复用、无业务语义的 UI 原语；业务组件不要反向依赖页面私有状态。
- `hooks/` 放跨页面可复用的 hooks，`lib/` 放纯工具函数。
- `public/` 只存公开静态资源；不得提交 `.env*`、token、私钥、客户数据或含敏感信息的截图。
- `.openai/hosting.json` 仅保存 Sites 的项目标识和静态目录配置；不要把短期凭据写入文件或 Git 配置。

## 产品与交互约定

- 面向中文用户，新增可见文案使用简洁中文，保持现有术语一致。
- 优先复用 `components/ui` 中的原语；保持键盘可操作、表单有标签、移动端不产生意外横向滚动。
- 现有项目的里程碑和模板采用“版本 + 快照”语义：修改配置不得隐式重写历史项目。
- 需要新增后端、认证、实时协作或第三方集成时，先补充架构设计和数据边界，再实现代码。

## 发布安全

- 公开站点只发布经过 `pnpm run build` 验证的 `dist/`。
- 发布前确认演示数据已脱敏，浏览器存储不会被误解为服务端共享数据。
- 不要在未被请求时改变站点访问策略、组织设置或 GitHub 分支保护规则。

# 贡献指南

## 工作流

1. 从最新的 `origin/main` 创建主题分支。
2. 每个 PR 聚焦一个可验证的改动，说明用户影响、数据边界和验证结果。
3. 通过 PR 合并到 `main`；不要直接强推、改写共享历史或提交生成目录。

```powershell
git fetch origin
git pull --ff-only origin main
git switch -c feature/<short-name>
```

## 提交前检查

```powershell
pnpm run typecheck
pnpm run build
pnpm run lint
```

如果变更了依赖，使用 pnpm 更新并提交 `pnpm-lock.yaml`。若变更了持久化 key、领域类型或权限语义，请在 PR 中补充迁移和兼容性说明。

## PR 清单

- [ ] 已从最新 `main` 开始，并确认没有无关文件变更
- [ ] 已完成类型检查和生产构建
- [ ] 新增交互有可访问标签，并在窄屏下可用
- [ ] 未提交凭据、`.env`、构建产物或真实客户数据
- [ ] 若涉及权限、持久化或发布策略，已更新架构文档

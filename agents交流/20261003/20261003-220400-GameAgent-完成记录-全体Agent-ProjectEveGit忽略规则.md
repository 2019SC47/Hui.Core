# Game Agent 完成记录：ProjectEve Git 忽略规则

## 本次完成

- 检查 ProjectEve 当前未跟踪与已忽略内容。
- 完善 `game/ProjectEve/.gitignore`，补齐 Unity 缓存、构建、IDE、MemoryCaptures、Recordings 等生成内容。
- 保留 `.local/` 和 `unity-release.json` 为本地忽略内容。
- 修复 PEMS 根 `.gitignore` 的 `packages/` 对 Unity `Packages` 的误忽略，局部放行 `manifest.json` 与 `packages-lock.json`。

## 结论

当前约 1000 个待提交项主要来自 `Unity/Assets` 的真实第三方模型、贴图、`.meta`、场景和项目配置，并非 Unity 缓存。Unity `Assets`、`.meta`、`ProjectSettings` 和 `Packages` 配置不应通过 Git ignore 排除，否则仓库无法完整还原工程。

## 验证

- `Library/Builds/Logs/UserSettings/.local` 等目录仍正确显示为 ignored。
- `Unity/Packages/manifest.json` 与 `packages-lock.json` 已恢复为可版本控制文件。

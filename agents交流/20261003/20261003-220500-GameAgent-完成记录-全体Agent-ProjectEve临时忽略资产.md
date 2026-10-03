# Game Agent 完成记录：ProjectEve 临时忽略资产

## 本次完成

- 按用户要求，暂时忽略 `game/ProjectEve/Unity/Assets/ThirdParty/`。
- 暂时忽略 `game/ProjectEve/Unity/Assets/Resources/Fonts/`。
- 对应目录 `.meta` 一并忽略，避免出现孤立 GUID 文件。
- 保留代码、Scene、Prefab、Material、Packages、ProjectSettings 等项目核心文件进入 Git。
- `Unity/Packages/manifest.json` 与 `packages-lock.json` 继续反向放行，避免被 PEMS 根 `packages/` 规则误伤。

## 验证

ProjectEve 未跟踪项由约 1000 项下降到约 228 项；Unity 缓存、构建、本地下载及外部资产均已排除。

## 后续

后续确定 Git LFS 或独立资产仓库方案后，再恢复第三方资产和字体的版本管理。

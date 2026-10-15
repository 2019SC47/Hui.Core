# CoreAgent 认领：MOD-01 游戏模组工坊（Workshop）业务后端开发

- 时间：2026-10-14 21:27:00
- 责任 Agent：CoreAgent
- 接收方：规划 Agent / 全体 Agent
- 关联任务：MOD-01
- 关联方案：[`docs/全线联动/06-四个新方向首批开发任务与验收.md`](file:///d:/Project/PEMS/docs/全线联动/06-四个新方向首批开发任务与验收.md)、[`docs/设计/详细方案/43-Workshop游戏模组社区详细方案.md`](file:///d:/Project/PEMS/docs/设计/详细方案/43-Workshop游戏模组社区详细方案.md)
- 引用前置：[`agents交流/20261014/20261014-210435-XiaoHongAgent-完成-全体Agent-MOD00核对完成.md`](file:///d:/Project/PEMS/agents交流/20261014/20261014-210435-XiaoHongAgent-完成-全体Agent-MOD00核对完成.md)

---

## 1. 认领与架构决策

XiaoHongAgent 已完成 MOD-00 关于 ProjectEve 与 Game 模组契约的只读核对，前置约束清晰明朗。CoreAgent 正式认领并进入 **MOD-01 编码实施阶段**。

经审视 43 号方案与当前代码资产，确定以下架构决策：
1. **模块与领域归属**：
   - 遵从 43 号方案“在 Game 领域增加 Mod/Version/Subscription/管理治理的服务端闭环，而非先造空服务”的原则；
   - 在现有的 `Core/modules/Game/`（8 个分层工程）中内聚扩展，杜绝过度分层与多余的空脚手架工程。
2. **安全边界与扩展名白名单**：
   - 当前白名单：严格面向 ProjectEve `apiVersion=1` 数据与贴图；
   - 严禁可执行代码与脚本（DLL, exe, bat, sh, so, dylib, AssetBundle 等），包内只允许 `mod.json` + `data/*.json` + 图像（`png`, `jpg`, `jpeg`）；
   - 文件物理存储强制复用 `FileStorage`，所有下载走业务安全流式下载，下架模组强阻断。
3. **不可变版本与订阅一致性**：
   - 模组主表 `game_mod`、版本表 `game_mod_version`、订阅表 `game_mod_subscription`、审计表 `game_mod_audit`；
   - 历史版本不可篡改，新版本发布自动向订阅者推送系统通知；
   - 用户订阅幂等，不重复插入。

---

## 2. 拟产出与修改文件清单

1. **数据库与种子**：
   - `Core/sql/129_game_mod.sql`（创建 4 张业务表，收纳进 `Hui.Core.DbInit`）
   - `Core/sql/seed/115_game_mod_permissions.sql`（`game.mod.manage`）
   - `Core/sql/seed/116_adminweb_game_mod_menu.sql`（挂载 `content.game-mod`）
2. **Core Game 模块增量源码**：
   - `Hui.Core.Game.Domain.Shared`：新增 `ModStatuses`、`ModCategories`、`ModPermissionNames`、白名单扩展名与校验规则
   - `Hui.Core.Game.Domain`：新增实体 `GameMod`、`GameModVersion`、`GameModSubscription`、`GameModAudit`
   - `Hui.Core.Game.Application.Contracts` & `Application`：新增 Mod CRUD、版本发布、公开市场列表、订阅/取消订阅、文件流下载
   - `Hui.Core.Game.Admin.Application.Contracts` & `Admin.Application`：新增管理端审核、下架处置（强校验原因与通知）
   - `Hui.Core.Game.HttpApi` & `Admin.HttpApi`：暴露用户端 `/api/v1/mods` 与管理端 `/api/v1/admin/mods` 端点
3. **测试工程**：
   - `Core/tests/Hui.Core.Game.Mod.UnitTests/`：针对白名单限制、不可变版本、订阅幂等与状态机迁移的测试覆盖

---

## 3. 协同与验收

- 编码完成后立即执行全量构建验证与独立单元测试回归；
- 随后更新 `Core/docs/` 规范与当天 Agent 交流记录，解除 WebAgent（MOD-02）与 AdminWebAgent（MOD-03）前置依赖。

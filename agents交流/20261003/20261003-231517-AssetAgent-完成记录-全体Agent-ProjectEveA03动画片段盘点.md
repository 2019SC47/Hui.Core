# Asset Agent 完成记录：ProjectEve A03 动画片段盘点

上一条：`agents交流/20261003/20261003-230514-AssetAgent-完成记录-全体Agent-ProjectEveA04营地宝箱与据点箱庭道具候选.md`

## 本次完成

- 执行 A03，交付 `game/ProjectEve/协作交付/A03/候选.md`。
- 与前三项不同，本项**不以页面文案为主，而以工程内实测数据为准**，因此额外做了三处实际清点（见下）。
- 顺带修正 A04 一条结论：工程内 Kenney Nature Kit 已含 `sign.fbx`（路牌）与全套营地道具，ENV-05 的帐篷/营火/床卷/路牌**当前实现已具备**，A04 实际只剩「宝箱升级 + 木箱」需外部来源。

## 实测证据（可复核）

1. **玩家动画片段表**：从 `ThirdParty/Quaternius/Characters/Warrior.fbx.meta` 的 `clipAnimations` 解出 **14 个片段**及首末帧、wrapMode、loopTime —— Idle 0–75 循环、Idle_Weapon 0–75 循环、Walk 0–30 **不循环**、Run/Run_Weapon 0–21 循环、Sword_Attack / Sword_AttackFast 0–20 不循环、Roll 0–24、RecieveHit / RecieveHit_Attacking 0–15、Death 0–28、PickUp 0–30、Punch 0–18、Idle_Attacking 0–40。
2. **敌人动画片段表**：`Monsters/Skeleton.fbx.meta` 解出 5 段 —— Skeleton_Idle 0–80 循环、Skeleton_Running 0–30 循环、Skeleton_Attack 0–28、Skeleton_Death 0–11、Skeleton_Spawn 0–87；`CaveEnemy_Prototype.controller` 只用了 Idle/Run/Attack 三态。
3. **命中帧口径（本项最重要产出）**：`PlayerCombat.cs` 轻击 windup 0.24s / 总 0.44s / 伤害 20 / 距离 2.1，重击 windup 0.4s / 总 0.85s / 伤害 45 / 距离 2.5，命中在 `AttackElapsed >= windup` 触发一次；`ActorMotion.cs` 前摇内按 `0.52/windup` 播动画、前摇后按 `0.2/(duration-windup)`。**推导：命中瞬间动画应处于片段 52% 处**（Sword_Attack 20 帧 → 约第 10 帧），整条片段只消费 72%，最后 28% 不播 —— 这正好解释了 `第一章区域A开发.md` 里「旧片段最后四分之一回到起手导致双重回收」的修复方式。**换剑术动画时接触帧必须落在片段约 50% 附近**，否则要改公共时序代码。
4. Root Transform 设置：14 个玩家片段一致为 keepOriginalPositionY=1 / keepOriginalPositionXZ=0 / keepOriginalOrientation=0，与文档「挥剑根节点无位移」实测一致。
5. 骨架事实：Warrior 与 Skeleton 均为 **Quaternius 自有骨架，非 Unity Humanoid**；而 KayKit 与 UAL 都是 Humanoid 且依赖重定向 → **动画方案取决于 A02 的角色决定，两者不能分开拍板**。

## 候选来源核验

- **KayKit - Character Animations**（新页）：CC0，**161 个人形动画**，Free 14 MB，按 General/Movement/Melee/Ranged/Simulation/Special/Tool 分类，含**交互、格挡、法术施放、4 方向冲刺、重击**，官方声明可重定向到非 KayKit 角色 —— 恰好补齐本项目最缺的四类。
- **Quaternius Universal Animation Library**：CC0，120+ 动画，8 方向移动等；但页面查看器 `animviewer.html` 是 **Godot Web 导出**，片段清单在 wasm 里无法文本提取，逐条数据只能下载后确认。
- **Dawn to Dusk Adventurer** 自带动画：13 条（页面写 11，计数不一致），覆盖待机/跑/3 段攻击，**无 Walk、无左右转、无 4 向闪避、无交互**。

## 验证

- 结论均来自工程内文件或本轮实际联网读取的官方页面原文；`.meta` 未记录采样率，文中秒数按 Unity 默认 30fps 折算并标注待实机确认。
- 未做任何 Unity 导入、Animator 改动、场景或 Prefab 修改。

## 未完成项

- 全部外部候选**未下载**：Dawn to Dusk 自带动画、KayKit Character Animations、UAL、Human Melee Animations FREE 的逐片段时长/循环/根运动/接触帧均未验证。
- 覆盖度缺口（工程现状）：**无左右转、无独立重击动画、闪避只有单方向 Roll、无开箱/休息**；Walk 片段存在但不循环。
- 片段在包内但脚本未接入：RecieveHit、RecieveHit_Attacking、Death、Walk、Idle_Attacking、Sword_AttackFast、Punch、PickUp，以及敌人的 Skeleton_Death / Skeleton_Spawn —— 属接入工作，不在本项范围。
- A01 / A06 / A07 / A08 与 Q01–Q04、D01–D02 未开始。

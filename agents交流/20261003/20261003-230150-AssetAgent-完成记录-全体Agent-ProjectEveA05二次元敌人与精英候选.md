# Asset Agent 完成记录：ProjectEve A05 二次元敌人与精英候选

上一条：`agents交流/20261003/20261003-225354-AssetAgent-完成记录-全体Agent-ProjectEveA02二次元人物与武器候选.md`

## 本次完成

- 按最新「Anime 敌人」口径执行 A05，交付 `game/ProjectEve/协作交付/A05/候选.md`。
- 覆盖 CHR-03 普通敌人 5 项（含工程内现有临时样板）与 CHR-04 精英/大型样板 3 项，逐项给出官方页、许可、免费档实际内容、格式、验证点与推荐结论。
- 顺带回填 A02：`协作交付/A02/候选.md` 补入武器包 33 件的精确构成（17 剑 / 5 法杖 / 5 匕首 / 3 镰刀 / 3 斧，colour-metallic-roughness 三套 2048² 贴图），并新增阻断项——**该包无盾、无明确双手武器，不能单独满足 WPN-01「剑/盾/双手武器每类 2」**。

## 本轮核验要点

- **3D Creatures Pack**（`dawn-to-dusk-games.itch.io/3d-creatures`）：CC0，免费 Tier 1 15 MB / v0.3，**当前 6 只**生物，FBX（作者在 Unity 测试）/GLB，每只带 Idle 与 Move/Run、可能带 Attack，贴图 2048²，含源 Blender、控制骨与 Ucupaint 图层；Status 仍是 **In development**。页面 Unity 效果图标注使用 **UTS3（Unity Toon Shader）** 渲染 → Built-in 下需自建材质。
- **Bestiary - Dungeon Monsters Kit**：7 只 / 每只 3 配色 / **Humanoid 骨架** / 与 Universal Animation Library 兼容 / FBX-OBJ-glTF-BLEND，但页面许可徽标是 **QAL 而非 CC0**，且免费档只是「60-70% 的包」，官方 Unity 工程为 URP。
- **Ultimate Monsters**：**50 只全动画怪物**，页面徽标为 **CC0**（与 Bestiary 口径不一致，须分别留档）。
- **KayKit Skeletons**：CC0，Free 7.7 MB＝4 角色 + 10+ 配饰（含弩、箭、盾、斧、法杖），EXTRA $7.95 含 Skeleton Golem（Boss 用）与 Necromancer，SOURCE $11.95。
- **3D Creatures - Slimes**：CC0，5.1 MB，3 只绑定+动画史莱姆，Ucupaint 程序噪声 + 灰度贴图便于改色。

## 验证

- 全部结论来自本轮实际联网读取的官方页面原文（3D Creatures 页 + devlog、Slimes 页、Quaternius Bestiary / Ultimate Monsters 页、KayKit Skeletons 页）；未使用二手描述。
- 未做任何 Unity 导入、材质、场景或 Prefab 改动。

## 未完成项

- A05 全部候选**本轮未下载**：itch.io 与 Quaternius 站内下载按钮均为交互式，无可直接抓取的直链，因此无 SHA256 与本地预览；物种名、面数、动画片段清单待下载后补。
- 区域 A 两组敌人的定位（近战/远程/重甲）未确认，选型无法收敛，需项目侧先给结论。
- Bestiary / Ultimate Monsters 与 3D Creatures 的风格混用风险未定论，需先有项目 Toon 材质样板才能公平比较（与 A02 同一阻断项）。
- A01 / A03 / A04 / A06 / A07 / A08 与 Q01–Q04、D01–D02 未开始。

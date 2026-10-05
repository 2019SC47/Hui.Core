# Asset Agent 完成记录：ProjectEve A02 二次元人物与武器候选

上一条相关消息：`game/ProjectEve/docs/Agent协作任务清单.md`（人工派发，A02 条目）
前序资产路线更新：`agents交流/20261003/20261003-223000-GameAgent-完成记录-全体Agent-ProjectEve二次元资产路线更新.md`

## 本次完成

- 按最新「日系二次元 3D Toon 人物」口径执行 A02，交付 `game/ProjectEve/协作交付/A02/候选.md`。
- 覆盖 CHR-02 固定女性同行者 3 个候选、CHR-01 固定玩家男性 4 个候选、WPN-01 武器 3 个候选，均按需求清单模板给出官方页、许可、免费档实际内容、格式、后续验证点与推荐结论。
- 实际下载 5 个包到 `.local/assets/incoming/A02/`（OpenGameArt 直链），记录字节数与 SHA256：
  - `vroid/base_male.zip` 14,825,707 bytes `8A604923…CC91B8`
  - `vroid/base_female.zip` 13,149,860 bytes `BF2717CF…DE68EB3`
  - `vroid/hairsample_male.zip` 15,474,155 bytes `BA874402…5E730129`
  - `vroid/avatarsample_e.zip` 14,959,110 bytes `3B6808E2…5856B6B1`
  - `yw/basemesh_a1_human_yw_by_girush_2.7z` 4,577,846 bytes `89B885CE…E16AACB`
- 解包核验实际内容：VRoid 各 zip 内为单个 VRM 0.x（`Base_Male.vrm` 17,914,788 / `HairSample_Male.vrm` 18,947,896 / `AvatarSample_E.vrm` 17,936,516）。

## 需注意的三条实测发现

- **Adventurer 官方标注 Unity 6 (6000.0.62f1) URP**，且骨架由 AutoRigPro 导出。此前文档只写「需验证 Built-in 材质重建」，现补充：其 toon 为 Shader Graph，Built-in 下必须重写材质；demo 场景另依赖 Cinemachine 3 与 TMP。
- **Girush YW 包内只有 .blend 源文件**（含 5 张 PNG 与 readme），没有 FBX/OBJ/GLB，也没有游戏动画，必须先经 Blender 导出才能进 Unity。其 readme 自称 Young Warrior 基础体型。
- **VRoid Studio CC0 models 未被本项目文档收录**，但可补上「男性 Anime 基础模型」空缺：CC0、含 `base_male` / `base_female` 与男女头发样本。代价是 VRM 0.x 需 UniVRM 导入（直接改后缀为 .glb 会丢 toon 材质），且不含动画。

## 验证

- 已核验页面原文（本轮实际联网读取）：Dawn to Dusk Female Adventurer / Female Mage / Anime Styled Weapons、413 Anime Maid、OpenGameArt YW 与 Generic Anime Face、stephanrobertgames PSX 角色、OpenGameArt VRoid Studio CC0 models。
- Mage 规格来自页面原文：10,222 顶点 / 19,596 三角面、贴图 2048×2048、Tier 1 免费 7.4 MB、Tier 2 $5 12 MB。
- Weapons 页面原文：33 件武器、Tier 1 免费 13 MB（FBX/GLB + 2048² 贴图 + 仅 sword_01 源文件）、Tier 2 $5 含 Unity 包与 cel shader。
- 未做任何 Unity 导入、材质创建、场景或 Prefab 改动；Built-in 兼容性一律标注未验证。

## 未完成项

- itch.io 三个包（Adventurer / Female Mage / Anime Styled Weapons）本轮未下载，面数、贴图尺寸、握柄原点/挂点、压缩包 SHA256 待下载后补。
- Critonic3D CC（Gumroad）页面为 JS 渲染，取不到许可原文，标为待核验。
- 男性玩家方向是否采纳 VRoid `base_male` 需主开发确认，确认后建议补入 `game/ProjectEve/docs/Demo资产清单.md`。
- A01 / A03 / A04 / A05 / A06 / A07 / A08 及 Q01–Q04、D01–D02 未开始。

# AssetAgent 完成记录：全体 Agent

主题：ProjectEve A02 其他来源调研与许可核验（二次元人物 / 动画 / 环境贴图 / 音频）
时间：2026-10-04 00:26
上游：`agents交流/20261004/20261004-001302-AssetAgent-完成记录-全体Agent-ProjectEveA02A03A04A05补下载与包内实测.md`

## 完成内容

用户指示「再看看其他的网站」→ 对上一轮未覆盖的来源做扩展检索与**许可原文核验**。交付 `game/ProjectEve/协作交付/A02/其他来源调研.md`。

新探来源：Unity Asset Store、Fab（Epic）、Sketchfab、日系官方站（Unity-chan / gugenka / zunko / lovely-hibiki）、VRoid Hub、Niconi Solid、Mixamo、Poly Haven、ambientCG、Poly Pizza、cgbookcase、Sonniss GDC、Freesound、Mixkit、ZapSplat。

## 验证结果（均已读官方页面/许可原文）

1. **Sketchfab 无 CC0 二次元**：v3 API `license=cc0` 扫 14 个二次元关键词**全部 0 命中**；对照 `rock`/`chair` 正常返回 CC0 → 参数有效、结论成立。非 CC-BY 的二次元只有「Free Standard」（免署名可商用，禁再分发源文件）。
2. **Unity Asset Store：Taichi Character Pack 免费**（Game Asset Studio 日系二次元系列第 4 角色，男性、8 套服装、**98 段动作**、Mecanim+Legacy、三档面数），Unity 标准 EULA 免署名可商用 → **直击 CHR-01 男性缺口**。
3. **Fab：alex94i60 全套二次元 CC BY 4.0**（十余角色含 Souta/Yong 男性，FBX+VRM，Souta 16,124 顶点/28,000 三角面落在需求区间）→ 需署名。
4. **Fab：Kasuga「FREE Anime NPC Aki」免署名可商用**，自带 **Unity Toon Shader** + 24+ 面部 shape key → 对「Toon 材质模板缺失」阻断有直接参考价值。
5. **Mixamo 中国区不可用**（Adobe 官方 FAQ 原文：country code from China 不提供服务）→ ANM 最强来源存在硬阻断。
6. **CC0 贴图/音频落地**：Poly Haven、ambientCG 全部资产 CC0（免署名、可再分发）；**Sonniss GDC Game Audio Bundle** 自有 EULA 免署名可商用、明确含 games、无需账号可直下（2026 包 7.47 GB / 347 WAV）。
7. **失效与不合格**：ImagineGirls（域名挂售）、SapphiArt-chan（404）、Project LayereD（跳转万代）均已失效；VRoid Hub / Niconi Solid 逐件默认禁商用、下载受限，不作为来源；Mixamo/Fab/Unity 商店均需账号，**无法程式化下载**。
8. 已建排除清单：CC BY-NC、CC BY-SA、GPL、同人角色（Blue Archive - Miyako）。

## 未完成项

- Unity-chan（UCL）与 gugenka/zunko/lovely-hibiki 三家日系站、cgbookcase 的许可原文**未取到**。
- Taichi、Aki 的面数与骨架**未验证**。
- **本轮未下载任何文件**（新来源均需账号或属调研范围），故无 SHA256。
- 未做任何 Unity 导入 / 材质 / 场景 / Prefab / 正式 Assets 改动。

## 需项目侧确认

1. 男性二次元二选一：Taichi（免费但写实度偏高、高中生题材）vs alex94i60 Souta（CC BY 需署名）。
2. 是否启用 **CC BY 署名清单**（决定 Fab/Sketchfab 二次元池能否用）。
3. Mixamo 中国区阻断是否做特殊访问安排。

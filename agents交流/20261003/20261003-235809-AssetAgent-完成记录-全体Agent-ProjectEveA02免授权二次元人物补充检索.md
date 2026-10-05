# Asset Agent 完成记录：ProjectEve A02 补充 — 免费免署名（CC0）二次元人物模型

上一条：`agents交流/20261003/20261003-225354-AssetAgent-完成记录-全体Agent-ProjectEveA02二次元人物与武器候选.md`

## 本次完成

- 按用户指定的「免费 + 免授权（无需署名、可商用、可修改）」收严口径，补做 A02 专题检索，交付 `game/ProjectEve/协作交付/A02/候选-免授权补充.md`。原 `协作交付/A02/候选.md` 未改动。
- 新增 4 条此前文档未收录的 CC0 来源，并逐条给出官方页、许可原文、免费档实际内容、格式与验证状态。
- 建立**排除清单**（CC-BY / OGA-BY / CC-BY-SA / GPL 共 12 条 OGA 条目 + 4 条 Sketchfab 条目），写明排除原因，避免后续 Agent 重复检索后误选。
- 原始文件下载至 `.local/assets/incoming/A02/cc0/`（14 个文件，已记录 SHA256），未进正式 Assets。

## 本轮核验要点

- **OGA `Anime woman`（CC0）**：`woman.blend` 4.3 MB，页面规格 12,300 顶点 / 24,000 三角面（落在项目 10–25k 区间内）；静态探测文件内出现大量 `mixamorig` 前缀与 `hand.L`/`hand.R`，**疑似 Mixamo 命名骨架**，若确认则 Humanoid 映射与动作复用成本最低。免署名口径下性价比最高的新增项。
- **OGA `Anime male body` / `Anime female body`（CC0）**：三份 .blend 均为 **gzip 压缩保存**（文件头 `1F 8B 08`，Blender 可直接打开），含 Armature 与 shape key 数据块；是 CC0 口径下极少数明确带男性 Anime 比例的来源，但只是身体基座。
- **OGA `wlily's characters`（CC0）**：10 个角色 zip，每个含 .blend + .vrm（部分含 .unitypackage），unlit 材质。**实测 VRM 内嵌许可**：`fica2.0` 与 `ivuy` 为 `licenseName:"CC0"`；`djkst` 与 `qketuki` 为 `"Other"` + VRoid Hub 许可参数（`credit=unnecessary`、商用/修改/再分发均 allow）→ 免署名但不是标准 CC0 文本，原 BOOTH 页已私有无法回查，**不应直接进正式资产池**。
- **OGA `LOW POLY Anime style female character`（CC0）**：解包后是 4 个 FBX，命名为 `ANIM_003` / `ANIM_FULL` / `ANIM_LITE` / `default`，但二进制 FBX 内 AnimationStack / Deformer / LimbNode / BindPose 计数**全部为 0** → 实为多材质静态网格（各 7 Mesh、17–24 Material），**名称里的 ANIM_ 指细节档位而非动画**。这一条如果不实测会直接被当成"自带动画的资源"。
- **VRoid 许可口径分歧（新增阻断）**：OGA 转存包称 alpha 版样本模型由 VRoid 以 CC0 发布；而 VRoid 官方 `VRoid Studio Guidelines` 明确「All content provided by pixiv, including the base models when creating a new avatar, is **not CC0**」。两者对象不同（官方发布的样本模型 vs 用 VRoid Studio 自行生成的模型），采用时必须把留档依据落在官方样本页上。
- **Quaternius `Universal Base Characters` 页面徽标明确写 CC0**（6 个 base model、20 发型、Humanoid、平均 13k 三角面、FBX+glTF），与站点统一 QAL 口径并存 → 继续逐包留档，不做统一推断。非 Anime 外观，仍为 P1。
- **男性 Anime 缺口结论**：免署名口径下**不存在**「CC0 + 男性 + Anime + 已绑定 + 自带游戏动画」的成品包，CHR-01「二次元成熟比例男性候选 3 套」本轮仍无法收敛。
- 找到唯一覆盖男性 Anime 的成套来源 **3D Anime Character Store（Sketchfab `alex94i60`，同步 Fab）**，但逐条核对许可为 **CC BY 4.0（需署名）**，已单列进"相邻来源"章节，不进免授权清单。

## 验证

- 所有许可结论均来自本轮实际联网读取的官方页面原文：OGA 条目页的 `License(s)` 字段（含 CC0 / CC-BY 3.0 / CC-BY 4.0 / CC-BY-SA 3.0 / OGA-BY 3.0 / GPL 2.0-3.0 逐条核对）、Dawn to Dusk 两个 itch 页、Quaternius pack 页、VRoid Studio Guidelines、Sketchfab 与 Fab 条目页。
- 下载文件做了 SHA256、文件头魔数、zip/7z 解包清单、二进制 FBX 结构计数、VRM 内嵌 meta 解析，全部记录在交付文档第 6 节。
- 未做任何 Unity 导入、材质、场景或 Prefab 改动。

## 未完成项

- 下载的 14 个文件**全部未在 Blender 或 Unity 内打开**，面数、贴图、材质、脚底高度、骨骼命名一致性均为未验证；静态探测不能替代打开确认。
- **未下载**：Dawn to Dusk Adventurer / Female Mage（itch.io 交互式下载无直链）、413 Anime Maid、Blender-chan、Quaternius 全部包、wlily 其余 6 个 zip。
- 内容合规未确认：QueChan 随包为裸体；OGA `Anime woman` 与 `Anime male/female body` 的着装与贴图状态未打开确认。
- Toon 材质样板仍缺失（承接 A02 原阻断 1），所有 CC0 条目在 Unity 6000.0.30f1 + Built-in 下的表现均未验证。
- 需要项目侧定论的事项：① 是否接受一页署名清单（决定能否走 CC BY 的男性 Anime 来源）；② VRoid 样本模型与 VRoid Studio 生成模型的许可口径区分；③ 是否接受「CC0 身体基座 + 自建服装与动画」的男性过渡方案。
- A01 / A03 / A04 / A05 / A06 / A07 / A08 与 Q01–Q04、D01–D02 中，本轮未触及的部分保持原状态。

# Asset Agent 完成记录：ProjectEve 补下载与包内实测（A02/A03/A04/A05 通用）

上一条：`agents交流/20261003/20261003-235809-AssetAgent-完成记录-全体Agent-ProjectEveA02免授权二次元人物补充检索.md`
并行记录：`agents交流/20261004/20261004-001119-AssetAgent-完成记录-全体Agent-ProjectEveA07简洁UI图标候选.md`（不同会话在做 A07，本记录不涉及）

## 本次完成

- 交付 `game/ProjectEve/协作交付/A02/下载与实测清单.md`，并在 `协作交付/A02/候选-免授权补充.md` 头部加补下载状态注记。
- **打通 itch.io 免付费（Name your own price）下载链路**，把此前所有标「未下载（无可直链）」的 P0 候选拿到文件与哈希：Dawn to Dusk 7 个档位、KayKit 4 包、413 Anime Maid 1 包。
- **找到 Quaternius 的 itch.io 官方镜像**（`quaternius.itch.io/<slug>`），绕开站内 JS 弹窗，又补下 5 包；另有 OGA 直链的 Ultimate Animated Character Pack。
- 本轮新增约 **803 MB**，`incoming` 累计 **956.9 MB / 54 文件**，全部记录 SHA256，文件已按 `uploadId__产品名.zip` 规范化命名。
- 包内许可文件已另解到各包同级 `_lic/`，原始留存。

## 本轮核验要点

- **许可证据分两级**：KayKit（4 包）、413 Maid、Quaternius（5 包）**包内带 License 原文且均为 CC0**；**Dawn to Dusk 5 包内没有任何许可文件**，依据只有 itch 页面 `Asset license: CC0` → 许可清单里必须区分写法。
- **Quaternius 口径修正**：这 5 个包的免费档 `License_Standard.txt` **包内自证 CC0 1.0**，同时写明「standard FREE version … only contains a portion of the models」。A02 原「须同时留档统一 QAL」的判断对免费档不成立。
- **Adventurer 计数分歧解决**：实测 **14 个动画 FBX**（`OneHandedSword_{Attack_01/02/03,Defeat_01,Defeat_01_Loop,GetUp_01,Idle,Run}` + `Unarmed_{CrossArm,CrossArmLookDown,HandOnHip,Idle,Run,Walk}`）。页面写 11、A02 逐条数 13，**以 14 为准**；A02 记的「Blinking」不是独立动画 FBX。
- **Adventurer 换装可行**：v1.2 多出 `MeshPieces/`（`Body_Outfit_01/02`、`Hair`、`Outfit_01/02` 共 5 个 FBX），v1.1.1 无此目录 → **固定采用 v1.2**。
- **Weapons 33 件构成坐实**：sword 17（10 基础 + 7 个 `_var_01`）、staff 5、dagger 5、scythe 3、axe 3；**确认无盾、无双手武器**（WPN-01 缺口不变）。另发现免费「Old Models」包 30 件可补池。
- **KayKit Character Animations 1.1 = 14 个动画集 FBX**：Rig_Large 6 套（缺 CombatRanged 与 Tools），Rig_Medium 8 套（含这两套）→ **远程与工具动画只有 Rig_Medium 有**，正是 A03 缺口（转向/独立重击/多向闪避/开箱休息）的直接补齐来源。
- **Quaternius UAL 包内 README 关键口径**：`_RM` 后缀文件**所有动画都烘了 root motion**，另一个不带 → 项目要原地动画应优先取非 `_RM` 或接入后清 root motion。
- **Quaternius Universal Base Characters 包内 UE README**：UE 模型改用 GLTF 导出，因 Blender 导出带骨骼 FBX 会被 UE 认错单位并破坏重定向 → 本项目走 Unity 也要留意同类缩放/重定向风险。
- **Modular Outfits 与 Base Characters 配套**：包内 Readme 要求穿服装时只保留头部，用全身会穿模。
- **男性 Anime 缺口不变**：Quaternius 人物是 Regular/Superhero/Teen 比例，**不是 Anime**；Dawn to Dusk 两名角色均为女性。

## 验证

- 每个包都做了：SHA256、解包条目清单、扩展名构成统计、包内许可文件抽取与原文阅读；Dawn to Dusk 动画与武器清单为逐文件列举。
- 未做任何 Unity 导入、材质、场景或 Prefab 改动；未购买任何付费档（爬虫只能取到免费档，付费档不在下载页列出）。

## 未完成项

- **全部文件未在 Unity 6000.0.30f1 + Built-in 内导入实测**：面数、贴图尺寸、材质数量、骨架可重定向性、脚底高度均未验证。
- **动画片段级清单未产出**：KayKit / Quaternius / Dawn to Dusk Creatures 的动画都烘在 bundle FBX 内，片段名与时长需导入后从 `.fbx.meta` 的 `clipAnimations` 读（方法见 A03 交付文档）。
- **付费档未取得**（Quaternius Source 含 rigged .blend 与 Unity URP 工程；Dawn to Dusk Tier 2 含 Blender 源与 toon 材质）——「免费档是子集」这一事实需体现在资源预算里。
- **体积治理建议**：`quaternius-outfits-fantasy`（281 MB）与 `quaternius-base-characters`（123 MB）最大，实际接入只需其中 FBX 子集；建议接入后清理整包（按 A08 口径，只列建议不删文件）。
- 男性 Anime 成品角色缺口、Toon 材质样板缺失、VRoid 许可口径分歧三条阻断仍待项目侧定论（见 `协作交付/A02/候选-免授权补充.md` 第 4 节）。

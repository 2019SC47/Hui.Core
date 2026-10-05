# Asset Agent 完成记录：ProjectEve A07 简洁 UI 图标候选

上一条：`agents交流/20261003/20261003-233431-AssetAgent-完成记录-全体Agent-ProjectEveA06音效与循环环境音候选.md`
（A02/A05/A04/A03/A06 五条记录在 `agents交流/20261003/`，本条因跨零点落在 `20261004/`。）

## 本次完成

- 执行 A07（对应 UI-01 简洁图标 / UI-02 装备图标），交付 `game/ProjectEve/协作交付/A07/候选.md`。
- 下载 **9 个压缩包**（7 个 Kenney + 2 个 game-icons.net）并全部做字节级核验：PNG 尺寸/色彩类型分布、全量文件名清点、包内 license 原文。
- 核验了工程现状：UGUI 侧**当前零图标资源**，并取出配色令牌作为着色目标。未做任何 Unity 导入、未改任何 UI 脚本。

## 实测证据（可复核）

1. **工程现状（本项的前提）**：`Unity/Assets/Scripts/Demo/` 全目录只有三处 `Image`/`Texture2D` 用法 —— 纯色面板（`CaveDemoUI.Panel`）、按钮底色（`MenuButtonAppearance`）、1px 分隔线（`CompanionStudy:49`）。**UI-01 的「当前文字与细线布局已实现」属实，图标确实为零**。
2. **配色令牌（本轮新取，可直接作为图标着色目标）**：文字激活 `#E6C98A`＝`(0.9,0.79,0.54)`、常态 `#E0E6DE`＝`(0.88,0.9,0.87)`、禁用 `#5C696B`、细线金 `#B39452`＝`(0.7,0.58,0.32,0.6)`。**由此得出硬要求：图标必须单色 + 透明底，才能用 `Image.color` 着色；预着色多色图标会产生第二套配色。**
3. **game-icons.net（唯一能覆盖需求项的来源）**：页面 4180 图标 / CC BY 3.0 / 8 种下载变体。已下载白+透明 SVG 包（4,175,382 B）与 PNG 包（29,721,365 B）。实测 SVG 结构为 `<svg viewBox="0 0 512 512"><path fill="#fff" d="…"/></svg>` → **单路径 + 单一 fill + 无背景 = 纯单色剪影**（`shield.svg` 仅 187 B）；PNG 实测 **512×512 / 位深 8 / 色彩类型 3（调色板）/ 3–8 KB 个**。
   - 关键词按文件名全量计数：sword **43**、shield **51**、flame|fire **47**、chest|treasure **9**、scroll|quest|book **22**、gear|cog **12**、hearts **54**、dagger 9、axe 14、bow 26。ice/frost 名义 91 但**含子串误命中**（police / dice / justice / choice / triceratops 都含 "ice"），已实测存在 `ice-shield`/`ice-spear`/`frostfire`/`snowflake-2`，可用数需按名筛。
   - **宝箱三态齐备**：`chest`（普通）/ `locked-chest`（锁）/ `open-treasure-chest`（开启），可直接支撑开箱交互。
   - **包内 license.txt 与页面口径不一致**：原文为「CC 3.0 BY **or CC0 if mentioned below**，**每个子目录对应一位贡献者**」，其中 `Viscious Speed`、`Zeromancer` 两位标 CC0 → **不是统一许可，署名须按作者逐位登记**。
4. **Kenney Game Icons（105 概念）实为系统与手柄图标**：全量 105 个文件名核验 —— arrow/audio/buttonA~Y/gamepad/joystick/save/gear/wrench/pause/star/trophy/target/locked/trashcan/power/menu/zoom。**覆盖 存档 ✓、设置 ✓、目标 ✓、返回 ✓、任务 △；剑 ✗、盾 ✗、火 ✗、冰 ✗、宝箱 ✗（无 chest，仅 basket/cart）**。尺寸实测 50×50×210 与 100×100×210（1x/2x），**1x 的 50px 低于 UI-01 的 64px 下限**。
5. **Kenney UI Pack (RPG Expansion) 不含任何物品/装备图标（需修正文档）**：85 个文件全量核验 = arrow/bar/button/cursor/iconCheck|Circle|Cross/panel；**唯一武器相关物是 3 个 `cursorSword_*` 鼠标指针**。尺寸实测 9×18 ～ 190×49，**没有一个落在 64–256px 图标区间**。→ `Demo资产清单.md` 第 9 节把它写成「用途：**装备**、菜单和 RPG 风格基础 UI 元素」，**「装备」不成立**。
6. **Kenney UI Pack Adventure 是唯一提供 64–256px 图标的 UI 包**：260 PNG，尺寸含 **64×64 / 128×128 / 256×256**，另有 minimap 箭头与 toon 罗盘、9 态 checkbox、`progress_*_border`（做生命/体力条很贴）。
7. **Kenney Input Prompts**：页面 Tile size **64×64**、Files 1500×、CC0；实测 2377 PNG（64×64×1211、128×128×1124），按主机平台分目录（Switch/Switch 2/Wii/WiiU/Playdate/PlayStation Series …），每平台含 `Default/Double/Fonts/Vector`。**与 UI-01 的 12 图标无关**，是输入提示资源，含 `Fonts/*_map.txt` 键位映射。
8. **Kenney Fantasy UI Borders（顺带核验 UI-03）**：282 PNG，**48×48×128 与 96×96×128** + 分割条（`96×10/14/18/22`、`192×20/28/36/44`、`150×3`），目录分 Border/Divider/Divider Fade/Panel/Transparent border/Transparent center → **与 UI-03「细线边饰 1套 + 左侧菜单 + 白金色层级」高度对应**。包内 License.txt 注明样例图用了 `Aoboshi One` 字体（OFL），**本包不含字体，不用其样例图即无义务**。
9. **7 个包全部含 `Vector/`（SVG）**，所以都具备可着色/无损缩放能力。

## 本项核心结论

**UI-01 列举的 8 项中有 5 项（剑、盾、火、冰、宝箱）Kenney Game Icons 完全没有。** 按 `Demo资产清单.md` 第 9 节自己的规则——「**只有 Kenney 找不到对应图标时再使用** game-icons.net」——该条件已成立，**game-icons.net 由「备选」转为「必选」**；且 8 项中至少 5 项、乃至 10 项里 6 项只能由它提供，**为满足「同一笔触」，建议 12 个图标整体取自 game-icons.net，不使用 Kenney Game Icons**。

## 排除 / 未采信

- 未把 Kenney UI Pack (RPG Expansion)、Kenney Game Icons 列为 UI-01 图标来源：前者无物品图标，后者缺 5 项且 1x 尺寸不足。
- VFX / 美术资源无关包未纳入。

## 验证

- 全部尺寸/格式/文件名结论来自本轮对 9 个实际压缩包的字节级解析与全量文件名清点，中间产物留在 `.local/assets/incoming/A07/` 下（`_lists.txt`、`_uipack_files.txt`、`_fname.txt`、`_dims_fixed.txt`、`_lic.txt`、`_gistruct.txt` 等）供复核。
- **未做听检/未在 Unity 实测**：图标未导入、未渲染、**未验证实心剪影在 16–24px 小尺寸下的可辨识度**（文档已如实标注）。
- 未做任何 Unity 导入、未改任何 UI 脚本、未改文档。

## 未完成项

- **UI-01 的「共 12」与列举的 8 项不一致**：差出的 4 项未列，按 HUD 现状推测为生命/体力/目标/返回，**未擅自决定，需项目确认后才能判达标**。
- **许可升级需拍板**：Kenney 全为 CC0 免署名，game-icons.net 为 CC BY 3.0 **必须按作者逐位署名**；因至少 6 项只有后者可覆盖，引入 CC BY 3.0 实际不可避免，需确认并把作者写入 Credits（并入 D01）。
- **「细线」风格口径需拍板**：game-icons.net 是实心剪影而非 1px 细线描边；若坚持细线需另找 stroke 型图标集（如 Lucide/Feather），**本轮未检索**。
- **UI-02（装备图标）本轮判为不具备交付条件**：7 个包无成套装备图标；且「与实际武器对应」要求 A02 武器清单先定，「同套底光」是美术口径决定，检索 Agent 不替项目定。可先落「底盘 + 剪影」合成规则。
- **`Demo资产清单.md` 需修正一处**：第 9 节 Kenney UI RPG Expansion 的「装备」用途表述。
- **未验证 / 未下载**：stroke 型图标集；game-icons.net 其余 6 种变体；Kenney UI Pack 五套色系与 `Font/`/`Sounds/`；Board Game Icons / Emotes / Sci-Fi UI / Input Prompts Pixel 系列；input-prompts 的 `Fonts/*_map.txt` 内容。
- **A01 / A08 与 Q01–Q04、D01–D02 未开始**；D01 署名清单待 A01–A08 收敛后整理（本轮新增需署名项：game-icons.net 的 lorc / delapouite / skoll / sbed / carl-olsen / darkzaitzev 等，按作者逐位）。

## 技术备注（可复用）

- 本机 PowerShell 对 `[byte]` 执行 `-shl` 会**按字节截断**：`$b[16] -shl 24` 在 b[16] 为 byte 时结果丢失，导致 PNG 宽高被读成 `& 0xFF`（1024×512 → 0×0、918×515 → 150×3）。必须写成 `[int]$b[16] -shl 24`。`_dims.txt` 为修正前错误结果，已废弃留痕。
- Kenney 官网下载按钮是 JS 弹窗，但**直链存在于页面源码里**，正则为 `//kenney\.nl/media/pages/assets/[^"'\s<>]*\.zip` → 可拿到 `https://kenney.nl/media/pages/assets/<slug>/<hash>/<file>.zip`，无需交互。
- game-icons.net 全量包直链格式为 `/archives/<前景>/<背景>/game-icons.net.<svg|png>.zip`，共 8 种；白+透明是 `ffffff/transparent`。
- `tar.exe -tf`（列清单）远快于 `-xf`（解压）；对 1500+ 文件的包先列清单即可拿到文件名/目录结构，只有需要测量字节的文件才单独 `-xf` 提取。对 4752 条目的 input-prompts 直接 `-xf` 会卡到十几分钟。

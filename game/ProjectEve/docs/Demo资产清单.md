# ProjectEve 资产候选清单

核查日期：2026-10-03。

本文件用于记录 ProjectEve 当前阶段可用的免费或低成本游戏资产候选。优先满足 `游戏资产需求清单.md` 中的 P0 项，并优先选择 CC0、明确允许商业游戏使用、可直接取得原始模型/纹理/音频的资源。

当前工程：Unity 6000.0.30f1，Built-in Render Pipeline，固定斜俯视 2.5D，成熟比例的风格化幻想方向。

第三方资产当前临时加入 `.gitignore`，不提交 Git。原始下载包和许可保存到 `.local/assets/`，只有项目自制代码、场景、材质和配置正常提交。

## 1. 当前推荐组合

最新视觉方向进一步收敛为：**Hades / Hades II 启发的固定斜俯视动作 RPG + 日系角色设计 + 风格化幻想箱庭**。不再把“找到一整套更精细 Anime 3D 模型”当成主要解法，而是优先保证固定镜头下的发型、服装色块、武器、动作轮廓和 VFX 辨识度，再通过统一材质、色调、灯光和雾把 Kenney、KayKit、Quaternius、Dawn to Dusk 与自制资产收敛到同一画面语言。

现有资产继续作为制作原料，不因方向调整整体推翻。角色近景精度让位于剧情立绘；环境重点转向房间构图、道路宽度、战斗边界、遮挡控制和信息层级。具体规则见 `Hades方向参考与资产研究方案.md`。

第一阶段推荐组合：

- 女性同行者与二次元人物样板：Dawn to Dusk Games 的 Anime Female Adventurer / Female Mage。
- 玩家人物：继续寻找成熟比例的男性 Anime Toon 候选；Base Rigged Stylized Humanoid Character (YW) 与 Quaternius Universal Base Characters 作为当前备选。
- 人形动画：优先使用角色自带动画；缺失动作再补 Quaternius Universal Animation Library 2 或 Human Melee Animations FREE。
- 普通敌人：Dawn to Dusk 3D Creatures 优先；Quaternius Bestiary – Dungeon Monsters 作为风格兼容备选。
- 精英与 Boss：Dawn to Dusk Creatures 中先挑大型轮廓样板，不足时补 Quaternius Ultimate Monsters。
- 武器：Dawn to Dusk 3D Anime Styled Weapons Pack 优先；Quaternius Fantasy Props MegaKit 继续负责营地、箱子和探索道具。
- 洞穴：继续使用 Kenney Modular Cave Kit。
- 遗迹与室内箱庭：KayKit Dungeon Pack。
- 自然环境：现有 Kenney Nature Kit，后续补 Poly Haven / ambientCG 材质，但统一做风格化处理。
- VFX：Kenney Particle Pack 起步，后续针对 Toon 风格重做剑迹、火焰、冰霜和受击效果。
- 战斗音效：Sonniss GDC 免费包 + Kenney Impact Sounds + OpenGameArt CC0 剑术音效。
- UI：Kenney UI RPG Expansion + Game Icons + Input Prompts。

当前最值得优先验证的五项：

1. Dawn to Dusk 3D Anime Female Adventurer。
2. Dawn to Dusk 3D Anime Female Mage。
3. Dawn to Dusk 3D Creatures。
4. Dawn to Dusk 3D Anime Styled Weapons Pack。
5. KayKit Dungeon Pack。

Quaternius 不再作为人物最终视觉的第一优先级，保留为成熟 Humanoid 工作流、动画和怪物资产的备选。

## 2. 已接入资产

| 类别 | 资产 | 当前用途 | 许可状态 | 结论 |
|---|---|---|---|---|
| 洞穴 | Kenney Modular Cave Kit 1.0 | 山洞样板 | 包内许可已核对，CC0 | 保留，可继续用于序章 |
| 自然环境 | Kenney Nature Kit | 第一章自然区域样板 | 官方 CC0 | 保留，可继续用于区域 A |
| 玩家临时模型 | Quaternius RPG Characters 2020 / Warrior | M2 玩家样板 | 取得包内 License.txt，CC0 | 仅临时使用，计划替换 |
| 敌人临时模型 | Quaternius Animated Monsters 2018 / Skeleton | M2 普通敌人 | 取得包内 License.txt，CC0 | 仅临时使用，计划替换 |
| 武器临时模型 | Quaternius Warrior Sword | M2 旧铁剑 | 随 Character 包核验 | 仅临时使用 |
| 字体 | Noto Sans CJK SC | 中文 UI | SIL OFL 1.1 | 保留 |

这些资产目前用于样板验证，不代表最终美术方向。

## 3. 人物资产

### P0 日系二次元人物候选

#### Dawn to Dusk Games — 3D Anime Female Adventurer

官方页面：`https://dawn-to-dusk-games.itch.io/3d-anime-female-adventurer`

许可：CC0 1.0，可商业使用，无需署名或额外授权。

已核实：

- 免费下载，页面采用 Name your own price。
- 当前可取得 Model、Textures 和 Unity Custom Package，1.2 版本约 28 MB。
- 页面标记为 Anime 3D，并明确 Made with Unity。
- 自带动画、Blend Shape 和 Toon Shader 示例，适合作为女性同行者与项目 Toon 角色管线的第一验证对象。

本项目结论：**P0 强烈推荐**。角色身份和正式外貌仍由剧情决定，此资产先用于验证头身比例、脸部光照、头发高光、描边和动画表现。

#### Dawn to Dusk Games — 3D Anime Female Mage

官方页面：`https://dawn-to-dusk-games.itch.io/3d-anime-female-mage-character`

许可：CC0 1.0。

已核实：

- 免费 Tier 1 提供 FBX、GLB 和贴图，约 7.4 MB。
- 模型约 10,222 顶点、19,596 三角面，贴图 2048×2048。
- 带 Rig、动画和 Blend Shape。
- 作者明确说明 Rigify 导出的 FBX / GLB 骨架层级较特殊，必须实际验证 Unity Humanoid 重定向。

本项目结论：**P0 风格候选**。视觉比通用欧美低模人物更接近日系幻想角色，可作为女性同行者、法系 NPC 或 Toon 材质参考。

#### 413 Games — Anime Maid Character

官方页面：`https://413games.itch.io/maid-character`

许可：CC0 1.0；作者另有许可日志明确说明商业、非商业项目均可使用且无需署名。

已核实：

- 约 4.3 MB。
- 完整 Rig，包含 Shape Keys。
- Anime / Cute 方向明显。

本项目结论：**美术与技术参考**。女仆题材不直接决定同行者服装，但非常适合验证二次元脸型、眼睛、头发和表情形变。

#### Girush — Base Rigged Stylized Humanoid Character (YW)

官方页面：`https://opengameart.org/content/base-rigged-stylized-humanoid-character-yw`

许可：CC0 / Public Domain。

已核实：

- 约 4.6 MB。
- Rigged、Textured，页面明确标记 anime-inspired proportions。
- 可修改、重纹理和用于商业项目，无需署名。

本项目结论：**玩家男性方向的 P0/P1 过渡候选**。优先评估脸部和头身比例，再决定是否值得继续加工。

#### 其他二次元参考资产

- Anime Character Low Poly / PSX：`https://stephrobertgames.itch.io/anime-character-low-poly-psx`，CC0，已 Rig、支持 Mixamo，约 1.1 MB；风格过于复古低模，仅作参考。
- Generic Anime Face：`https://opengameart.org/content/generic-anime-face`，CC0，带 Shape Keys；只用于研究二次元脸部拓扑和表情，不作为完整角色。


### CHR-01 玩家：Quaternius Universal Base Characters

官方页面：`https://quaternius.com/packs/universalbasecharacters.html`

推荐级别：P1 备选。Anime Toon 路线验证失败或男性角色缺少更合适候选时再优先考虑。

已核实特点：

- 提供男性和女性基础人物。
- 包含 Regular 等不同身体比例。
- Humanoid 骨架。
- 有多种头发。
- Regular 比例更接近当前希望的成熟比例，而不是强 Q 版。
- 可与 Quaternius 通用动画和服装体系组合。

本项目使用方式：

- 玩家固定为一套外观，不开放捏脸。
- 只把模块化能力当制作工具，不做运行时换装系统。
- 优先测试 Regular 男性角色。
- 验证 T/A Pose、脚底高度、手部武器挂点、Animator 重定向和镜头下脸部辨识度。

注意：Quaternius 当前具体 Pack 页面与统一许可页存在许可表述差异，实际下载必须同时保留页面信息和包内许可。

### CHR-02 女性同行者：Base Characters + Modular Character Outfits – Fantasy

官方页面：`https://quaternius.com/packs/modularcharacteroutfitsfantasy.html`

推荐级别：P1 备选。模块化能力强，但当前最终人物视觉优先走更明显的日系 Anime Toon 方向。

已核实特点：

- 幻想服装模块可与 Universal Base Characters 搭配。
- 支持 Humanoid 工作流。
- 适合固定组合出一套长期同行角色外观。

本项目使用方式：

- 只制作一个固定女性形象。
- 不开放玩家换装。
- 第一阶段先选清晰轮廓、不过度厚重的服装。
- 正式发型、颜色、身份和武器仍按剧情方案决定，不由资产包反向决定设定。

### CHR-03 普通敌人：Quaternius Bestiary – Dungeon Monsters

官方页面：`https://quaternius.com/packs/bestiarydungeonmonsterskit.html`

推荐级别：P1 备选。若 Dawn to Dusk Creatures 数量或动作不足，再补本包。

优势：

- 适合风格化幻想世界。
- 有多种敌人轮廓。
- 部分为 Humanoid，便于共享通用动作。
- 比当前 Skeleton 更适合建立“近战、远程、重型”三种基础敌人角色。

接入时先挑 2 个近战和 1 个远程，不整包导入。

### CHR-04 精英与 Boss：Quaternius Ultimate Monsters

官方页面：`https://quaternius.com/packs/ultimatemonsters.html`

推荐级别：推荐。

用途：

- 先从大型轮廓清楚的怪物里选择一个精英和一个大型 Boss 样板。
- 不直接作为正式章节 Boss 设定。
- 必须检查攻击预警、受击、死亡动作是否完整。

### 人物备选：KayKit Adventurers / Skeletons

官方页面：

- `https://kaylousberg.itch.io/kaykit-adventurers`
- `https://kaylousberg.itch.io/kaykit-skeletons`

许可：CC0，可商业使用，无需署名。

结论：授权最简单，接入成本低，但整体偏卡通。适合原型和备用敌人，不作为当前正式人物首选。

## 4. 动画资产

### ANM-01～04：Quaternius Universal Animation Library 2

官方页面：`https://quaternius.com/packs/universalanimationlibrary.html`

推荐级别：强烈推荐。

重点验证：

- Idle / Walk / Run。
- 普攻连段。
- 重攻击。
- 四方向闪避或可映射闪避动作。
- Hit / Death。
- 盾牌动作。
- 施法动作。

接入要求：

- 统一 Humanoid 重定向。
- 优先使用原地动画，避免 Root Motion 与当前 CharacterController 冲突。
- 攻击判定继续由项目代码控制，根据动作有效帧调整命中时机。
- 不因为动画包存在大量动作就全部加入 Animator。

### 备选：Human Melee Animations FREE

Unity Asset Store 搜索名：`Human Melee Animations FREE`。

推荐级别：推荐用于对比。

用途：

- 与 UAL 的剑术动作对比手感。
- 若重击、翻滚、持剑姿态明显更好，可只引入缺失动作。

许可：Unity Asset Store EULA，不是 CC0。必须保留取得记录，不能把原始资产重新打包分发。

### Mixamo

官方页面：`https://www.mixamo.com/`

结论：只作为补动作来源，不作为核心依赖。

原因：

- 需要 Adobe 账号。
- 可用于商业游戏，但下载和账号可用性受地区与账号状态影响。
- 若通用动画库已经覆盖需求，没有必要额外增加动画来源。

## 5. 环境资产

### ENV-01 洞穴：Kenney Modular Cave Kit

官方页面：`https://kenney.nl/assets/modular-cave-kit`

状态：已接入。

结论：继续保留。序章重点应放在地图轮廓、光照、前景遮挡和场景组织，不需要为了换资产重做一次山洞。

### ENV-02 自然环境：Kenney Nature Kit

状态：已接入。

适合：

- 树木。
- 岩石。
- 草和植物。
- 帐篷与部分营地道具。

结论：第一章区域 A 可以继续使用。若后续正式画面过于低模，再逐步替换，不急于整套推翻。

### ENV-03 地表材质：Poly Haven

官方页面：`https://polyhaven.com/`

许可：全部 CC0。

推荐用途：

- 岩石。
- 旧石墙。
- 泥土。
- 山路。
- 旧木材。

接入原则：

- 只选择 1K / 2K 材质。
- 在 Built-in Standard Shader 下自己建立 Material。
- 不直接追求照片级真实，需统一色相、饱和度和粗糙度，使其适配风格化模型。

### ENV-03 材质备选：ambientCG

官方页面：`https://ambientcg.com/`

许可：CC0。

用途与 Poly Haven 相同。优先作为补缺，而不是同时维护两套重复材质库。

### ENV-05/06 遗迹与箱庭：KayKit Dungeon Pack

官方页面：`https://kaylousberg.itch.io/kaykit-dungeon-pack`

推荐级别：强烈推荐。

许可：CC0，可商用，无需署名。

主要价值：

- 模块化墙体、地板和楼梯。
- 门、宝箱、桶、家具。
- 陷阱和室内探索道具。
- 非常适合序章后半遗迹、第一章地下区域和解谜空间。

先建立独立样板场景验证比例、碰撞、镜头遮挡，再决定是否进入正式地图。

### ENV-06 据点建筑备选：KayKit Medieval Hexagon

官方页面：`https://kaylousberg.itch.io/kaykit-medieval-hexagon`

许可：CC0。

结论：适合作为据点和建筑布局样板，但视觉偏低模，不直接锁定正式据点画风。

## 6. 武器、营地和探索道具

### WPN-01：Dawn to Dusk 3D Anime Styled Weapons Pack

官方页面：`https://dawn-to-dusk-games.itch.io/3d-anime-styled-weapons-pack`

许可：CC0 1.0。

推荐级别：P0。

已核实：

- 免费 Tier 1 提供模型和贴图，约 13 MB。
- 作者使用 Unity 6000.3.10f1 做过测试，但本项目仍需在 6000.0.30f1 + Built-in 下实际验收。
- 当前免费层以剑类为主；后续法杖等资产需按实际发布内容再确认。

用途：优先替换旧铁剑并建立统一的 Anime 武器材质。不要因为同作者提供 Unity 包就直接搬入全部 Shader，Built-in 项目先使用原始模型与贴图重建材质。


### WPN-01 / ENV-05：Quaternius Fantasy Props MegaKit

官方页面：`https://quaternius.com/packs/fantasypropsmegakit.html`

推荐级别：强烈推荐。

主要用途：

- 剑、盾、双手武器。
- 箱子和容器。
- 营地家具。
- 市场与据点道具。
- 药剂和探索物件。

优势是风格统一，可以减少从多个小包拼凑导致的材质差异。

接入时只挑第一章实际用到的资产，不整包进入 `Assets`。

### WPN-02 法杖和法器

优先先从 Fantasy Props MegaKit 内筛选。

若缺少合适法杖，再单独搜索，不为了法器提前引入一套新的美术体系。

## 7. VFX

### VFX-01：Kenney Particle Pack

官方页面：`https://kenney.nl/assets/particle-pack`

许可：CC0。

适合：

- 命中火花。
- 尘土。
- 简单烟雾。
- 基础元素效果纹理。

结论：可作为底层素材，但最终剑迹、火焰和冰霜效果仍应由 Unity 粒子系统重新组合。

### VFX-02：Asset Store 免费 Cartoon FX

候选：

- Cartoon FX Remaster Free。
- Simple FX – Cartoon Particles。

结论：作为效果质量参考和补缺使用。

必须单独验证：

- Unity 6。
- Built-in Render Pipeline。
- Shader 是否无需额外插件。
- Asset Store EULA 的再分发限制。

## 8. 音效与音乐

### AUD-01：Sonniss GDC Game Audio Bundle

官方页面：`https://gdc.sonniss.com/`

推荐级别：强烈推荐。

特点：高质量、大体量、可用于商业项目，适合从中挑选少量需要的音效。

建议筛选：

- 剑刃挥动。
- 武器撞击。
- 石块碰撞。
- 脚步。
- 怪物声音。
- 洞穴、树林环境声。

不要把整个大包导入 Unity。

### AUD-01：Kenney Impact Sounds

官方页面：`https://kenney.nl/assets/impact-sounds`

许可：CC0。

适合当前 Demo 先替换：命中、掉落、箱子、简单物品碰撞。

### AUD-01：OpenGameArt CC0 剑术音效

优先关键词：

- Fantasy Weapons and Apparel SFX Library。
- 20 Sword SFX。

接入前逐个确认条目的许可确实为 CC0。

### AUD-02 环境音

优先从 Sonniss 和 OpenGameArt 筛选：

- Cave ambience。
- Forest ambience。
- Campfire。
- Wind。
- Water。

必须选择可循环或容易无缝剪辑的素材。

### AUD-03 音乐

当前只做原型音乐，不决定正式 OST。

可从 OpenGameArt 的 CC0 Fantasy Music Collection 中筛选：

- 菜单。
- 探索。
- 战斗。
- Boss。

正式剧情音乐以后再统一规划。

## 9. UI 资产

### UI-01：Kenney UI RPG Expansion

官方页面：`https://kenney.nl/assets/ui-pack-rpg-expansion`

许可：CC0。

用途：装备、菜单和 RPG 风格基础 UI 元素。

### UI-01：Kenney Game Icons

用途：剑、盾、元素、宝箱、任务、设置等基础图标。

结论：优先使用同一套 Kenney 图标，避免 UI 图标风格混杂。

### UI-01：Kenney Input Prompts

推荐级别：强烈推荐。

用途：

- 键盘鼠标提示。
- Xbox / PlayStation / Steam Deck 等手柄提示。
- 后续输入设备切换显示。

即使当前只做 Windows 键鼠，也值得早期统一输入提示资源。

### UI 备选：Game-icons.net

官方页面：`https://game-icons.net/`

许可：CC BY 3.0。

优点：图标量大。

限制：必须署名。只有 Kenney 找不到对应图标时再使用，并统一登记到 Credits。

## 10. 暂不优先的资产

### Quaternius Stylized Nature MegaKit

质量比当前自然样板更完整，但 Unity Source 偏 URP，当前项目为 Built-in。

暂不优先的原因：

- 当前最大短板不是自然植被数量。
- 免费版与完整 Source 版内容存在差别。
- 为此切换渲染管线没有收益。

如果以后整体美术升级，再重新评估。

### 大型付费洞穴包

现有 Kenney Cave 已经能支撑序章。免费资产与关卡布局没有充分发挥前，不购买大型洞穴包。

## 11. 授权规则

### Dawn to Dusk Games

本轮核实的 Anime Female Adventurer、Female Mage、3D Creatures、Slimes 和 Anime Styled Weapons 页面均明确标注 Creative Commons Zero v1.0 Universal。

使用规则：

- 可用于商业游戏，无需署名或额外授权。
- 仍保留 itch.io 页面、下载日期、原始压缩包与 SHA256，防止后续页面或版本变化。
- 免费 Tier 与付费 Tier 内容必须分开登记，不能把付费 Source / Unity Package 当成免费内容。
- Unity 示例中的 Toon Shader 只作为实现参考；当前 Built-in 工程优先导入模型、纹理和动画后自行建立兼容材质。

### 413 Games / OpenGameArt CC0

Anime Maid Character、Base Rigged Stylized Humanoid Character (YW)、Generic Anime Face 等本轮候选均有明确 CC0 页面。实际接入仍保留原始页面和包内许可，不因为“CC0”就省略来源登记。


### Kenney

优先级最高。官方资产通常明确为 CC0，可商用，无需署名。

每次实际取得仍保留对应资产页和包内说明。

### KayKit

当前筛选的免费包页面明确标注 CC0，可商业使用，无需署名。

接入时保留 itch.io 页面信息和包内许可。

### Poly Haven / ambientCG

均以 CC0 为主要许可策略，适合材质和环境补充。

不因为 CC0 就直接整库下载，只取项目实际使用内容。

### Quaternius

需要特别处理。

具体 Pack 页面仍可能标注 CC0，但 Quaternius 于 2026-08-28 发布统一 QAL v1.0。QAL 允许个人、教育和商业游戏使用，不要求署名，但限制将资产本身作为资产包重新分发。

实际下载时必须同时保留：

1. 下载日期。
2. 对应 Pack 页面。
3. 当时统一许可页。
4. 压缩包中的 License / Readme。
5. 原始压缩包 SHA256。

若页面和包内许可冲突，暂停公开分发原始素材，先确认许可。

### Unity Asset Store

按 Asset Store EULA 使用。

可以随游戏构建发布，但不能把原始资源单独作为资产包重新分发。不要把 Asset Store 资源错误记录为 CC0。

### OpenGameArt / Game-icons.net

每个条目单独确认许可。

CC0 可直接使用；CC BY 必须登记作者和署名文本。禁止只凭网站名称推断全部内容许可相同。

## 12. Built-in Render Pipeline 接入规则

人物视觉新增 Anime Toon 约束：

- 优先验证角色脸部的分段阴影、眼睛高光、头发高光与轮廓线。
- 第三方 Shader Graph / URP Toon Shader 不直接作为 Built-in 依赖；必要时重写为 Built-in Shader 或使用兼容实现。
- 角色材质统一后再比较模型本身，避免不同 Shader 造成错误的风格判断。
- 斜俯视镜头下仍需保留眼睛、发型和服装大轮廓辨识度，不能只在近距离预览好看。

当前不因为第三方资产切换到 URP。

处理原则：

- 优先拿原始 FBX / GLTF / Texture。
- 自己创建 Built-in Standard 或项目专用材质。
- 不直接搬第三方 URP Unity 工程。
- PBR 纹理按需要映射 Albedo、Normal、Metallic、Smoothness。
- 统一整体颜色、明暗和饱和度，不允许照片级材质直接混入低多边形模型。

若未来确实决定升级 URP，再单独出迁移方案。

## 13. 接入顺序

### P0 第一批

1. Dawn to Dusk 3D Anime Female Adventurer：验证女性同行者与 Toon 角色管线。
2. Dawn to Dusk 3D Anime Female Mage：对比脸型、服装、Blend Shape 与法系表现。
3. Dawn to Dusk 3D Creatures：建立同画风普通敌人样板。
4. Dawn to Dusk 3D Anime Styled Weapons Pack：替换旧剑并验证 Anime 武器材质。
5. Base Rigged Stylized Humanoid Character (YW)：评估男性玩家 Anime 化基础模型。
6. KayKit Dungeon Pack：继续负责遗迹与箱庭关卡结构。
7. 角色自带动画优先；缺动作再测试 Universal Animation Library 2 / Human Melee Animations FREE。
8. Sonniss / Kenney / OpenGameArt 战斗音效。
9. Kenney UI RPG / Game Icons / Input Prompts。

目标：优先验证“Anime 人物 + Anime 敌人/武器 + 风格化环境”的整体画面是否成立，而不是继续在旧低模人物上投入大量打磨。

### P1 第二批

- Quaternius Universal Base Characters + Fantasy Outfits，作为玩家/同行者成熟 Humanoid 备选。
- Quaternius Bestiary / Ultimate Monsters，补充敌人和大型 Boss 样板。
- 413 Games Anime Maid，用于脸部、头发和 Shape Key 技术参考。
- Dawn to Dusk Slimes，作为轻型怪物和元素敌人候选。
- Poly Haven / ambientCG 地表材质。
- 火焰、冰霜和精英 VFX。
- 环境音与原型音乐。
### P2 后续

- 正式据点建筑。
- 正式章节 Boss 专用模型。
- 完整装备图标。
- 正式 OST。
- 章节宣传图、加载图和美术边饰。

## 14. 实际下载与登记要求

所有新资产统一走：

```text
.local/assets/incoming/<需求编号>/
```

确认许可和内容后再进入 Unity `Assets/ThirdParty/`。

每个实际接入包至少记录：

- 名称。
- 作者。
- 官方页面。
- 下载日期。
- 许可类型。
- 是否需要署名。
- 原始压缩包 SHA256。
- 实际导入文件清单。
- Unity 6 / Built-in 验证结果。
- 已知问题。

第三方资产仍按当前约定临时 Git 忽略。项目自己的 Material、Prefab、Animator Controller 和脚本不属于第三方原始资产，应正常提交。

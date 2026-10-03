# M2.1 资产接入与 UI 验收

2026-10-03。先做山洞样板，临时角色与敌人不作为正式世界观或美术定稿。

## 已接入

| 来源 | 本次使用 | 许可与实际文件 |
|---|---|---|
| [Kenney Modular Cave Kit 1.0](https://kenney.nl/assets/modular-cave-kit) | 岩壁、地面细节、石柱与碎石，冷灰材质配暖色火把 | 官方原包 License.txt 为 CC0；保留 FBX 与纹理，不导入重复 OBJ/GLB |
| [Quaternius RPG Characters](https://opengameart.org/content/lowpoly-rpg-characters) | Warrior 临时玩家、手部铁剑、地面拾取铁剑、角色动画 | 作者在 OpenGameArt 发布的 2020 原包，包内 License.txt 为 CC0 |
| [Quaternius Animated Monsters](https://opengameart.org/content/lowpoly-animated-monsters) | Skeleton 临时敌人及待机、奔跑、攻击动作 | 作者发布的 2018 原包，包内 License.txt 为 CC0 |
| [Noto Sans CJK](https://github.com/notofonts/noto-cjk) | 简体中文 OTF 字体随游戏打包 | SIL Open Font License 1.1，随字体保留 LICENSE.txt |

本次选用的 Quaternius 老包已核对包内 CC0，而非从当前 QAL 页推断所有产品均为 CC0。其他新包仍需单独核查。三个下载压缩包的完整性检查全部通过；只将本批需要的模型与纹理放入 Unity/Assets/ThirdParty，原包放在忽略的 .local/assets。

项目自己的材质与 Animator Controller 放在 Assets/Materials/Demo。CaveVisualBuilder 只在编辑器生成场景，不在运行时重建关卡。生成器会覆盖 01_CaveDemo；手工关卡应另存。

## 界面与存档

- Canvas + UGUI Text 替代 OnGUI，使用真实中文字体文件，CanvasScaler 按 1280×720 等比缩放。此次使用简单动态字体文本，暂不增加 TMP 字体图集维护。
- 布局参考刺客信条的左侧纵向菜单、克制留白、细线与白金点缀，不使用其标志或原始界面资产。
- 主菜单提供新游戏、加载游戏、设置和退出。无有效存档时加载禁用；空名不能开始，名称上限 16 字；开始新游戏前显示覆盖存档提示。
- 暂停菜单提供继续、保存、加载、设置、返回主菜单和退出。设置支持主音量。鼠标和键盘导航使用 EventSystem。
- 左上生命/体力，右上目标，下方交互与消息；玩家没有武器时不能攻击。
- 一个本地山洞存档，保存名字、生命、位置、武器和敌人是否击败。苏醒、拾剑、击败敌人、出洞自动保存，也可暂停手动保存；返回主菜单和退出保存当前有效进度。加载后体力恢复为满值，未击败敌人重新开始该场战斗。
- 存档位于 `%USERPROFILE%/AppData/LocalLow/ProjectEve/Project Eve Demo/cave-checkpoint.json`。采用临时文件与替换写入，校验版本、名字、生命与坐标；损坏存档不作为有效加载入口。
- 自动检查使用独立 qa-checkpoint.json，不覆盖用户的正式存档。

## 验证

- Unity 6000.0.30f1 编译、场景生成与 Windows 构建成功。
- 4 个生命相关 Edit Mode 测试通过。
- Play Mode 完成新游戏、名称校验、拾剑、闪避体力与无敌、两种攻击实际伤害、敌人击败、出洞、保存加载、暂停、设置返回与继续检查。
- Windows Player 在 1280×720、1920×1080、960×540 渲染并留存主菜单、名称输入、HUD、暂停与设置五个状态。中文可见，缩放无截断，运行日志没有异常。截图由 Player 离屏渲染同一摄像机与 Canvas 生成，未代替人工点击、中文输入法和战斗手感验收。

试玩入口：Unity/Builds/Windows/ProjectEve.exe。截图：Unity/Builds/Screenshots/<分辨率>/。构建与日志均为本地忽略文件。

## 下一步

环境还是山洞样板：继续拆出拾剑、遭遇和出口空间，优化洞外轮廓、镜头边界与前景遮挡；补受击、死亡、剑击音效与粒子，再进入 M3 同行者和营地。当前环境音仍为生成的占位风声/水滴，未接入 Kenney 音效包。联机、多个存档槽和正式角色美术尚未实现。

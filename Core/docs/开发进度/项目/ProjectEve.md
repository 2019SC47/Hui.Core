# ProjectEve

2026-10-03：完成 M2 山洞单人 Demo，依据 `game/ProjectEve/docs/基础方案.md`，保留待定设定。

- [x] Unity Hub、Editor 6000.0.30f1 安装，工程实际编译通过。
- [x] 修复 M1 移动语法问题，完成 M2 名称输入、冷开场、旧铁剑、战斗、敌人和出洞终点。
- [x] 生成可打开的 Unity 场景与 Windows 可执行版。
- [x] 4 个 Edit Mode 测试、Play Mode 流程检查和 Windows 启动检查通过。
- [x] 更新操作说明与项目进度，新增本批完成记录。

入口：`game/ProjectEve/Unity/Assets/Scenes/01_CaveDemo.unity`。
构建：`game/ProjectEve/Unity/Builds/Windows/ProjectEve.exe`，为本地忽略输出。
详细记录：`game/ProjectEve/docs/开发进度.md`。

M3 的同行 NPC、谜题、精英和 Boss，M4 的正式资产、存档及完整人工操作/视觉验收尚未完成。本批不扩展 Core API 或联机协议。

2026-10-03 用户试玩反馈：文字/HUD 显示和视觉效果尚未通过验收。已整理 game/ProjectEve/docs/Demo优化方案.md，先做 M2.1 的 P0 可读性、山洞镜头与战斗反馈，再继续 M3。本轮仅修改方案及进度，尚未实施修复。

2026-10-03：已整理 Demo资产清单，覆盖洞穴、角色、敌人、武器、动画与音效，列出免费组合及付费候选。尚未导入，Unity 6 实际兼容与包内许可待验证。

M2.1 已完成样板接入：免费洞穴、人物、骷髅、铁剑与基础动画；左侧主菜单、暂停/设置、中文 HUD 与单槽本地存档。Unity 编译、4 个测试、保存加载和完整战斗流程通过；Windows 三种分辨率画面可读，详见 game/ProjectEve/docs/资产接入与UI验收.md。人工点击、输入法、手感及完整 M3/M4 继续推进。


M2.2 完成：名字按钮启用和颜色同步，默认 WASD 朝向、加减速、动画混合及攻击输入缓冲；显示/声音/操作设置、全屏/分辨率试用确认与超时回退、设置持久化。4 个测试、新增输入/UI/设置流程、Windows 三种分辨率和全屏实际切换检查通过。详见 game/ProjectEve/docs/M2.2操作与设置验收.md；人工手感、输入法及跨显示器独占模式验收继续推进。

2026-10-03：Git 暂时忽略 ProjectEve 外部第三方模型/贴图及中文字体资产，降低首次提交文件数；核心工程、场景、脚本、材质、Packages 与 ProjectSettings 仍纳入版本控制。后续资产策略确定后再恢复并考虑 Git LFS。

2026-10-03 M2.3：完成挥剑回弹采样与持剑收招调整、自然模型接入和第一章区域 A 独立开发样板（探索/宝箱/4敌人/营火奖励/保存恢复）。通用 Mod v1 接入清单、依赖、加载顺序、数据覆盖、人物贴图和状态页面，提供默认禁用示例。新增游戏资产需求清单、Agent协作任务清单与 Mod 接入规范，供人工派发，不启动其他 Agent。

8 项 Edit Mode 测试、Play Mode 章节与旧存档迁移、Windows Mod 参数/贴图/奖励读档、场景截图和4:3显示回退检查通过。详细记录：game/ProjectEve/docs/第一章区域A开发.md。序章 M3、正式人物、第一章后续区域/Boss/流派、资源包和脚本 Mod 尚未完成；保持另一任务设置的外部资产临时忽略规则。


2026-10-03：资产视觉方向进一步收敛为日系二次元 3D Toon 人物 + 风格化幻想环境。Dawn to Dusk Anime Female Adventurer / Mage、3D Creatures、Anime Styled Weapons 调整为 P0；Quaternius 人物与服装改为备选 Humanoid 工作流。同步更新 Demo资产清单、游戏资产需求清单和地图与人物建模升级评估；本轮未下载或导入新资产。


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


# Demo 资产候选清单

核查日期：2026-10-03。仅完成官方页面检索与选型建议，未购买、下载或导入；Unity 6000.0.30f1 的实际兼容性尚未验证。价格、下载档位和许可可能变化，以取得资产时的页面及包内文件为准。

## 推荐组合

先用风格化低多边形做山洞样板：Kenney 洞穴 + Quaternius 角色/怪物/武器 + Kenney 音效。统一岩石色调、角色比例和灯光。选型方向不固化玩家、同行者或敌人的正式设计。

| 类别 | 官方资产 | 已核实信息 | 本项目用途与接入检查 |
|---|---|---|---|
| 洞穴，首选 | [Kenney Modular Cave Kit](https://kenney.nl/assets/modular-cave-kit) | 免费，40 个文件，CC0，模块化 3D | 替换方块岩壁与通道；检查是否包含足够的地面/洞口模块，按样板补足轮廓、碰撞和遮挡处理。不能只换模型后保留直线走廊。 |
| 玩家临时外观 | [Quaternius RPG Character Pack](https://quaternius.com/packs/rpgcharacters.html) | 6 个角色，页面标注带动画，FBX/OBJ/Blend/glTF，旧页标注 CC0 | 选一个轮廓清楚的固定人形替换蓝胶囊；确认骨骼映射、实际动作清单和手部武器挂点。其职业装扮不决定玩家的永久职业。 |
| 同行者候选，M3 | [Quaternius Ultimate Modular Women Pack](https://quaternius.com/packs/ultimatemodularwomen.html) | 10 个角色、24 个动画，提供 Humanoid rig 版本，旧页标注 CC0 | 只选择一个固定外观作为临时同行者；不开放玩家捏脸或服装编辑。正式身份、外貌和武器仍待定。 |
| 普通敌人 | [Quaternius Animated Monster Pack](https://quaternius.com/packs/animatedmonster.html) | 4 个怪物，各有动画，FBX/OBJ/Blend，旧页标注 CC0 | 先选一种适合近战教学的怪物；非人形不能直接套人类动作，检查原包攻击/受击/死亡动作和命中时刻。物种选择只用于原型。 |
| 剑、箱子及道具 | [Quaternius Ultimate RPG Pack](https://quaternius.com/packs/ultimaterpg.html) | 106 个模型，FBX/OBJ/Blend，旧页标注 CC0 | 挑一把剑、少量容器/道具替换细长方块；统一缩放、握持方向和材质，不整包堆进场景。 |
| 石块与洞外植被 | [Quaternius Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) | 150 个模型，FBX/OBJ/Blend，旧页标注 CC0 | 小石块、洞外树木和草地候选；先在洞口样板中确认与洞穴模型的形状、色调一致。 |
| 人类动作补充 | [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | 通用人形、支持 Unity 重定向；整个产品有 120+ 动作，但免费档只覆盖一部分 | 下载前检查免费档是否包含所需剑击、翻滚、受击和死亡；不能把整个库的动作数量当成免费数量。仍需 Animator、重定向及攻击判定同步。 |
| 撞击反馈音效 | [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds) | 免费，130 个文件，CC0 | 先试听挑选命中、落地与物品碰撞；具体剑刃挥动、脚步和洞穴环境声仍需另选。 |

## 有预算时的洞穴候选

[Stylized Caves — KumaBeer](https://assetstore.unity.com/packages/3d/environments/dungeons/stylized-caves-118196)：核查时页面显示 US$45，税费另计；版本 3.0，标注 Unity 2022.3.5f1 下兼容 Built-in 与 URP，不兼容 HDRP，使用 Unity Asset Store EULA。

它可作为手绘洞穴方向的候选。当前项目使用 Built-in，但页面没有证明 Unity 6 中的 Shader、材质与场景全部可用，购买前需看预览并确认版本支持。此处仅列候选，未购买；不建议在未完成一个免费样板前同时购买多套环境。

## 动画备用来源

[Mixamo](https://www.mixamo.com/)：Adobe 的 [官方 FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) 说明角色和动作可免费用于包括商业游戏的项目，需要 Adobe ID，并列有账号类型及中国地区账号限制。因此不把它作为本项目必需的下载渠道。只在账号可用且所选角色重定向正常时，用它补缺失的人类动作。

## 许可核查结论

Kenney 的上述两个单品页明确标注 CC0，官方 [支持说明](https://kenney.nl/support) 说明资产可商用且无需署名。

Quaternius 的上述旧单品页仍标 CC0，但 [当前统一许可页](https://quaternius.com/license.html) 已改为 QAL v1.0，更新日期为 2026-08-28：允许个人与商业项目使用，不要求署名，但禁止将资产本身作为资产包再分发。页面与实际下载包需逐项核对，不能统一记录为“CC0 已确认”。保留取得时的页面、包内许可及版本；若仍矛盾，先不把原始素材放进可公开分发的仓库。

以上是页面信息的记录，不代表已完成每个下载档位或文件的许可验收。

## 下一批实际接入顺序

1. 核实并取得一个洞穴包、一个玩家模型、一种敌人、一把剑与少量命中音效；先不引入其余大包。
2. 在独立样板场景导入。验证格式、材质、比例、碰撞与骨骼，截图确认风格能搭配。
3. 玩家和敌人保留现有移动、生命与战斗规则，只替换显示模型并接 Animator；按动作的有效帧同步伤害。
4. 洞穴补轮廓、前景遮挡、主通路光线和少量环境道具，再迁入山洞 Demo。
5. 独立 Windows Player 检查字体/HUD、角色动作、材质丢失、攻击反馈及完整流程；资产替换不能绕过 P0 显示修复。

原包与许可按来源分别保存；第三方原始素材与项目自己修改的材质、Prefab、动画控制器分开组织。只有实际取得并验证后才登记为“已接入”。

## 2026-10-03 实际接入

已取得并接入 Kenney Modular Cave Kit 1.0、作者在 OpenGameArt 发布的 Quaternius RPG Characters 2020 与 Animated Monsters 2018 原包，以及 Noto Sans CJK 中文字体。两份 Quaternius 原包 License.txt 均确认 CC0，三个压缩包完整性通过。其余候选仍未接入，未购买付费资产；详见资产接入与UI验收.md。

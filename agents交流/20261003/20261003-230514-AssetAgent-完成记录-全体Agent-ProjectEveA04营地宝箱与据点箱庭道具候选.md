# Asset Agent 完成记录：ProjectEve A04 营地宝箱与据点箱庭道具候选

上一条：`agents交流/20261003/20261003-230150-AssetAgent-完成记录-全体Agent-ProjectEveA05二次元敌人与精英候选.md`

## 本次完成

- 按最新口径执行 A04，交付 `game/ProjectEve/协作交付/A04/候选.md`。
- ENV-05 营地与探索道具 4 项（含已接入 Kenney Nature Kit 现状基线）、ENV-06 据点建筑与废墟 3 项，逐项给出官方页、许可、免费档实际内容、格式、验证点与推荐结论。

## 本轮核验要点

- **KayKit Dungeon Pack 1.1**：CC0，Free **31 MB / 约 200 个**资产（墙体地板楼梯门 + **宝箱、木桶、木箱、陷阱、旗帜、桌椅**），FBX/GLTF/OBJ，单张 1024² 渐变图集（可降 128）；EXTRA $7.95（275+ 资产）、SOURCE $11.95。1.1 更新日志明确**新增了专为 Unity 调整缩放与朝向的 .fbx 格式**，接入摩擦低于其他候选。
- **Quaternius Fantasy Props MegaKit**：**CC0**，211 个模型，**全部 200 件只共用 4 套贴图**，含箱子/家具/药剂/市集摊位；免费档是「60-70% 的包」；Source 版才有 Unity(URP) 工程、自定义碰撞与磨损贴图变体。
- **KayKit Medieval Hexagon**：CC0，Free 33 MB / 200+ 模型，**建筑在免费档**（铁匠铺、伐木场、教堂、酒馆、市集、风车、水磨、矿场、水井、民居、兵营、靶场，各 4 配色），但整体是**六边形 RTS 制式**，取建筑需脱模适配。
- **Kenney Survival Kit 2.0**（80 文件、含动画）与 **Fantasy Town Kit 2.0**（160 文件，城墙/城镇/建筑）：均 CC0，可作营地与据点补缺。

## 验证

- 全部结论来自本轮实际读取的官方页面原文（KayKit Dungeon / Medieval Hexagon、Quaternius Fantasy Props MegaKit、Kenney Survival Kit / Fantasy Town Kit）。
- 未做任何 Unity 导入、材质、场景或 Prefab 改动，区域 A 已验收场景与现有 ThirdParty 未动。

## 未完成项

- A04 全部候选**本轮未下载**（itch.io 与 Kenney 官网下载均为交互式，无直链），无 SHA256 与本地预览；模型清单、格式明细、贴图尺寸待下载后补。
- **开箱分件未验证**：ENV-05 要求的「开箱部件」取决于宝箱是否拆成箱体+箱盖，下载后必须先确认，否则宝箱升级只能做贴图级替换。
- ENV-05 的**路牌**在三个候选页面的内容描述中均未出现，待下载清点或另找来源。
- KayKit Dungeon 页面 changelog（2026-07-16）与 devlog（2024-05-09）日期矛盾，需以包内 changelog 为准。
- 环境材质体系需项目先定主体系（建议 KayKit Dungeon 作骨架 + Quaternius Fantasy Props 补道具），避免三套贴图体系混用。
- A01 / A03 / A06 / A07 / A08 与 Q01–Q04、D01–D02 未开始。

# Asset Agent 完成记录：ProjectEve A01 自然地图资产 + 地图类资源

上一条：`agents交流/20261004/20261004-002215-AssetAgent-完成记录-全体Agent-ProjectEveA08已下载资产盘点.md`

## 本次完成

按用户口径「**地形三件套 + 地图类**」交付两份文档：

- `game/ProjectEve/协作交付/A01/候选.md`：自然地形三件套（ENV-01/02/03）。
- `game/ProjectEve/协作交付/A01/候选-地图UI类补充.md`：2D 地图 / 小地图资源。

## 关键前置修正

**Kenney Nature Kit 远比文档描述丰富。** 已接入的包里已有约 50 个 `cliff_*`（含 `cliff_cave_stone`/`cliff_cave_rock` **洞口**）、约 30 个 `rock_*`、约 25 棵 `tree_*`、bush/grass/flower、`ground_path*`/`ground_river*` 拼接砖、`cliff_steps_*`/`path_stone*` **石阶**。→ ENV-01/02/03 的**数量缺口不存在**，A01 的真实目标只是「比 Kenney 方块低模**更细致**的风格化候选」+ ENV-03 无缝材质。

## 地形：三套成组候选（全部 CC0 免署名）

| 候选 | 内容 | 格式 | 许可证据 | 本地 |
|---|---|---|---|---|
| **Quaternius Stylized Nature MegaKit** ⭐ | 68/116 模型（树 20、花木 20、岩石+卵石 14、岩径 10）+ 20 贴图 | FBX/OBJ/glTF（**标准档无 Blend**） | A 级（包内 `License_Standard.txt`） | 99.3 MB |
| KayKit Forest Nature Pack | 105 模型（**岩石 43**、灌木 22、草 20、树 14、枯树 6） | FBX(含 unity 版)/glTF/OBJ | A 级 | 6.14 MB |
| Gobkit 41 CC0 Nature Kit | 41 道具，**唯一含峭壁 3 / 山体 3 / 钟乳 3** | **仅 .glb** | A 级（包内 `LICENSE.txt`） | 0.53 MB |

**ENV-03 材质源**：Poly Haven（主，864 贴图，CC0，1k/2k/4k/8k 直链）已下 4 张 1K 样本（地表/山路/石阶/峭壁，diffuse + 法线）；ambientCG（备，API 已核，未下载）。

## 地图类：小地图组件已完整在手，唯一缺口是世界地图底图

- **小地图全套已在 A07 落盘**（Kenney UI Pack Adventure，CC0）：`minimap_arrow_a–d`(16×16)、`minimap_compass_toon/future_{e,n,s,w}`(20×20/20×22)、`minimap_icon_{exclamation,jewel,star}_{red,white,yellow}`(8–16px)、`minimap_ring_{brown,grey,white}(_detail)`(128×128)、`pattern_grid_paper`(32×32 1-bit) / `panel_grid_paper`(64×64)；另有 `PNG/Double` 2× 与 `Vector/*.svg` 两种载体。
- **POI 图标在 game-icons.net 已下达标**（4180 SVG，CC BY 3.0）：实测命中 `treasure-map`、`compass`、`castle`/`elven-castle`/`castle-ruins`、`watchtower`/`stone-tower`、`village`/`huts-village`、`cave-entrance`/`mountain-cave`、`mountains`/`mountaintop`、`forest`/`forest-camp`、`campfire`/`camping-tent`、`stone-bridge`/`rope-bridge`、`portal`、`ancient-ruins`、`fountain`、`scroll-unfurled` 等。
- **缺口 = 世界地图底图/羊皮纸**：itch 搜「fantasy map background」几乎全是 **2D 像素 tileset**（与本项目 3D 2.5D 冲突）；Poly Haven 864 贴图中**无真正羊皮纸**（只有 `decrepit_wallpaper`/`book_pattern`）→ 建议**工程内自绘白金色线稿**。

## 排除 / 待核（避免重复检索）

- SimplePolygon `modular-cliffs` v1/v2：页面明确「**Attribution Required**」→ **排除**。
- Broken Vector `low-poly-cliff-pack`（13 个模块化峭壁砖 + 3 配色，格式 `.dae`）：**页面全篇无许可文本 → 待核，不推断**。
- Quaternius Stylized Tree Pack：CC0 但自述「animal crossing style」，偏强 Q 版，**不主推**。

## 验证

- 三套候选与 4 张材质均**实下载 + SHA256 + 包内清单统计 + 包内许可原文阅读**；下载走 itch 官方镜像的 `/purchase → POST /download_url → 签名页 → POST /file/<upload_id>` 链路（本轮脚本留存 `.local/assets/_itch_download.ps1`）。
- Poly Haven 走官方 API（`api.polyhaven.com`）取直链并核 md5 字段。
- **未做任何 Unity 导入、材质、Scene、Prefab 改动**。

## 未完成项

- **全部候选未在 Unity 6000.0.30f1 + Built-in 内验证**：面数、贴图实际尺寸、LOD、碰撞体、斜俯视观感均未验。
- **ENV-01「峭壁 6 / 洞口 2」仍是缺口**：三套候选都没有洞口；峭壁只有 Gobkit 提供 3 件（且需 glTF 导入器）。是否保留 Kenney 的 `cliff_*` 需项目侧拍板。
- **真实扫描材质口径待确认**：Poly Haven 为摄影测量扫描，用于 ENV-03 需强制风格化处理，与需求总则「禁止混用真实扫描与强 Q 版」的边界需明确。
- **世界地图底图路线未定**（自制线稿 / 纸纹+线稿 / 继续找外部成品）。
- **需求清单无「小地图/世界地图」编号**：若确认要做，建议新增 UI-04，否则后续 D01 不会覆盖其署名。

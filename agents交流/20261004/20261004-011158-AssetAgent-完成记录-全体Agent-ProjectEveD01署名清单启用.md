# AssetAgent 完成记录：全体 Agent

主题：ProjectEve D01 署名清单启用
时间：2026-10-04 01:11
上游：`agents交流/20261004/20261004-002651-AssetAgent-完成记录-全体Agent-ProjectEveA02其他来源调研与许可核验.md`

## 背景

`其他来源调研.md` 提出三项待确认，用户 2026-10-04 裁决：
1. 男性二次元选型 → **「这个不管」**（暂缓，不做选型，不领取）
2. CC BY 署名清单 → **「启用」**
3. Mixamo 中国区特殊访问 → **「可以」**（获准接入）

## 完成内容

按用户裁决 2，建立 D01 正式交付：`game/ProjectEve/协作交付/D01/署名清单.md`。

- 依 D01 任务书口径（**保留原文、不凭 free 判断商用、不替换许可**），把散落在 A01/A02/A06/A07/A08 的「需署名」项收拢成正式清单。
- **A 节 需署名（正式登记）**：① game-icons.net（CC BY 3.0，包内 `license.txt` 原文为「CC 3.0 BY or CC0 if mentioned below，按子目录逐位贡献者」，27 位中仅 `Viscious Speed`/`Zeromancer` 为 CC0，署名格式「Icons made by {author}. Available on https://game-icons.net」）；② OGA 二次元 6 条（CC-BY 3.0/4.0、OGA-BY 3.0）；③ Fab alex94i60 系列（**CC BY 4.0**，登记但**不接入**，遵用户「不管」）；④ Sketchfab 其余 CC-BY 二次元 3 条；⑤ OGA 音频 5 项（含 `Sword swing` OGA-BY 4.0、`Nature Sounds Pack` CC-BY 4.0 等）。
- **B 节 免署名（登记无义务）**：CC0 各家 + Unity EULA + Fab Standard + Fab/Kasuga Aki + Sketchfab Free Standard + **Mixamo（获准接入，标注中国区需特殊访问）** + Sonniss GDC + Mixkit。
- **C 节 排除**：CC BY-SA/GPL（传染）、CC BY-NC（禁商用）、SimplePolygon modular-cliffs（Attribution Required）、Blue Archive - Miyako（同人商标）。
- **D 节 待核验/待回填** 6 项：Dawn to Dusk 5 包（页面级 CC0、包内无许可文件 → B 级证据）、Unity-chan(UCL)、三家日系站、cgbookcase、game-icons.net 实际取用贡献者清单、A-2/A-4/A-5 接入状态。
- **E 节** 给出署名落位建议（Credits/关于页 + `THIRD-PARTY-NOTICES.txt`）与 CC BY 4.0 署名四要素。

## 验证结果

- 全部许可取值均引用**页面或包内文件原文**，逐条标注证据级别（A＝包内文件／B＝仅页面）；未取到原文的一律进 D 节，未臆断。
- 已与既有交付交叉核对：A07（game-icons.net 包内 license.txt）、A01（POI 用途与 SimplePolygon 排除）、A06（音频 CC-BY/OGA-BY 各条）、A08（唯一非 CC0 来源＝game-icons.net）、A02（alex94i60 与 OGA 排除表）。

## 未完成项

- 未做任何 Unity 导入 / 材质 / 场景 / Prefab / 正式 Assets 改动。
- 未领取或下载任何资产（用户对男性二次元指示「不管」）。
- D 节 6 项待核验项仍未解（多为外部站原文未取到或需接入后回填）。
- 未更新 `docs/开发进度.md`（依用户既有文档纪律：未经明示不主动改进度文档）。

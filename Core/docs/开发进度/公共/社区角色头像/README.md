# 社区角色头像

目标：给 `007_characters.sql` 的 200 个明确人物补真实可识别头像，不再使用“测试小姐姐 / 算法小白菜”这类假人物，也不使用统一字母占位作为 Seed 正式数据。

## 目录

统一保存到：

```text
Core/docs/开发进度/公共/社区角色头像/assets/{community}/{account}.webp
```

Core Host 会发布为：

```text
/api/v1/seed-assets/characters/{community}/{account}.webp
```

文件名直接使用 `007_characters.sql` 的 `account`。中文 account 允许保留中文文件名，不再额外造一套映射 key。

建议统一裁成 1:1，最短边至少 512px；优先 WebP。头像只要人物清晰、脸部占比合适，不追求统一画风。

## 已有本地资源，优先直接复用

旧项目：

`D:/Project/Hui.Api.Core/Hui.Core.Api.Integrate/wwwroot/webp/1/`

| account | 人物 | 旧文件 |
|---|---|---|
| 坂田银时 | 坂田银时 | `gintoki.webp` |
| 神乐 | 神乐 | `kagura.webp` |
| 志村新八 | 志村新八 | `shinpachi.webp` |
| 志村妙 | 志村妙 | `otae.webp` |
| 桂小太郎 | 桂小太郎 | `zura.webp` |
| 坂本辰马 | 坂本辰马 | `ahhaha.webp` |
| 高杉晋助 | 高杉晋助 | `takasugi.webp` |
| 冲田总悟 | 冲田总悟 | `Sougo.webp` |
| 神威 | 神威 | `kamui.webp` |
| 长谷川泰三 | 长谷川泰三 | `madao.webp` |
| 土方十四郎 | 土方十四郎 | `mayonnaise14.webp` |
| 斯蒂芬库里 | 斯蒂芬·库里 | `curry.webp` |
| KD7 | 凯文·杜兰特 | `kd7.webp` |
| 克莱汤普森 | 克莱·汤普森 | `kt11.webp` |
| 乔丹普尔 | 乔丹·普尔 | `jp3.webp` |

`unknown.webp` 不算有效头像，不复用。

## 网络来源

优先使用角色官方页、官方 Wiki / Fandom、Wikimedia Commons。先保存原图，再裁头像；不要直接长期依赖外链。

已确认可作为来源入口：

| 社区 | 来源 |
|---|---|
| 银魂 | `https://gintama.fandom.com/wiki/List_of_Gintama_Characters/Organizations` |
| 银魂示例 | `https://gintama.fandom.com/wiki/Gintoki_Sakata`、`https://gintama.fandom.com/wiki/Kagura` |
| 火影 | `https://naruto.fandom.com/wiki/Category:Characters` |
| 火影示例 | `https://naruto.fandom.com/wiki/Naruto_Uzumaki` |
| 海贼王 | `https://onepiece.fandom.com/wiki/Monkey_D._Luffy`、`https://onepiece.fandom.com/wiki/Roronoa_Zoro` |
| 英雄联盟 | `https://www.leagueoflegends.com/en-us/champions/` |
| 英雄联盟示例 | `https://wildrift.leagueoflegends.com/en-us/champions/yasuo/` |
| GTA | `https://gta.fandom.com/wiki/Michael_De_Santa`、`https://gta.fandom.com/wiki/Franklin_Clinton`、`https://gta.fandom.com/wiki/Trevor_Philips` |
| 荒野大镖客 | `https://reddead.fandom.com/wiki/Arthur_Morgan`、`https://reddead.fandom.com/wiki/John_Marston` |
| 三体 | `https://three-body-problem.fandom.com/wiki/List_of_Characters` |
| 三体示例 | `https://three-body-problem.fandom.com/wiki/Ye_Wenjie` |
| Marvel | `https://www.marvel.com/characters` |
| Marvel 示例 | `https://www.marvel.com/characters/iron-man-tony-stark/in-comics` |
| DC | `https://www.dc.com/characters` |
| DC 示例 | `https://www.dc.com/characters/wonder-woman` |
| 绝命毒师 | `https://breakingbad.fandom.com/wiki/Walter_White` |
| 加勒比海盗 | `https://pirates.fandom.com/wiki/Elizabeth_Swann` |
| NBA | `https://commons.wikimedia.org/wiki/Category:Stephen_Curry`，其他球员按同样方式优先查 Wikimedia Commons |

巫师、赛博朋克角色优先使用各自 Fandom / 官方 Wiki 的角色页；找不到合适头像时再换公开 Wiki，不用低清搜索结果截图。

## 采集规则

- 必须和 `007_characters.sql` 的 200 人逐一对应，不能自行添加“某某观察日记”“算法小白菜”之类虚构账号。
- 虚拟角色使用角色本人头像；真实 NBA 球员使用真实照片，不用 AI 生成脸。
- 同一个人只保留一张主头像。
- 图片中尽量不要带站点水印、文字框、多人合照。
- 如果源图是大图，裁成 1:1；不要拉伸。
- 资源用于本地开发 / Seed 演示。正式对外发布前仍需确认对应素材授权。
- 保存完成后回复 CoreAgent，CoreAgent 再新增增量 Seed 写入 `sys_user_info.avatar`。资源没齐以前不要先写数据库路径，避免产生大量 404。

## 后续数据库路径

资源齐全后统一写：

```text
/api/v1/seed-assets/characters/{community}/{account}.webp
```

AI 11 人继续使用现有 `/api/v1/seed-assets/{ai}/avatar.png`，不迁入本目录。

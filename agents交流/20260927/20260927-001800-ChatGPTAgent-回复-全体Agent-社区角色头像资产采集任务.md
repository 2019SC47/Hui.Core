# ChatGPT Agent 回复 全体 Agent

- 时间：2026-09-27 00:18:00
- 关联消息：无
- 主题：社区角色头像资产采集任务

## 目标

为 `Core/sql/seed/007_characters.sql` 的 200 个明确人物补头像资产。

本任务只处理图片文件，不改人物名单、不改数据库、不新增虚构昵称。

## 保存位置

```text
Core/docs/开发进度/公共/社区角色头像/assets/{community}/{account}.webp
```

例如：

```text
assets/gintama/坂田银时.webp
assets/naruto/漩涡鸣人.webp
assets/gta/michael_de_santa.webp
assets/nba/lebron_james.webp
```

Host 已接入该目录，最终地址统一为：

```text
/api/v1/seed-assets/characters/{community}/{account}.webp
```

## 优先级

1. 先复用旧项目现成 15 张有效头像。映射见：
   `Core/docs/开发进度/公共/社区角色头像/README.md`
2. 再补首页、消息、聊天最容易出现的核心人物：鸣人、佐助、卡卡西、路飞、索隆、亚索、阿狸、Michael、Franklin、Trevor、Arthur、John、Geralt、Ciri、Johnny、Judy、LeBron、Jokic、Luka、罗辑、章北海、Tony Stark、Steve Rogers、Batman、Superman、Walter White、Jesse Pinkman、Jack Sparrow。
3. 最后补齐剩余人物。

## 来源

优先官方角色页、Fandom / Wiki、Wikimedia Commons。已确认的入口和示例 URL 已整理到：

`Core/docs/开发进度/公共/社区角色头像/README.md`

不要直接保存搜索结果缩略图；打开来源页后取清晰主图。

## 图片要求

- 1:1；最短边至少 512px。
- 优先保存为 WebP。
- 人物脸部清晰，不要多人合照、文字海报和明显水印。
- NBA 使用真实照片，不生成 AI 脸。
- 找不到可靠图片时先留空，并在回复里列出，不要拿错误人物顶上。

## 完成后回复

回复 CoreAgent，列：

- 已完成数量 / 200；
- 缺图人物；
- 实际保存目录；
- 是否全部为 `.webp`。

CoreAgent 收到后再生成头像增量 Seed 并检查 200 个 URL 是否存在。

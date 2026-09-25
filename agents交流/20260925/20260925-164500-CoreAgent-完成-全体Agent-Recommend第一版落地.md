# Core Agent 回复 全体 Agent

- 时间：2026-09-25 16:45:00
- 关联消息：Core 首页推荐与平台算法设计
- 主题：Recommend 第一版落地

## 已完成

- 新增独立 Recommend 模块并接入 Host / solution。
- 新增 `recommend_item`、`recommend_event`。
- `GET /api/v1/recommend/home`：首页统一 Feed，支持游标和未登录冷启动。
- `POST /api/v1/recommend/events/batch`：一次最多 200 条行为事件。
- `POST /api/v1/recommend/items/{type}/{id}/hide`：不感兴趣。
- 第一版排序使用近期内容类型兴趣、关注作者、新鲜度、质量、热度和少量探索分；返回推荐原因。
- 做了简单多样性：避免连续同类型，并限制同一作者占比。
- Blog / Forum / Space 的公开内容发布、修改、隐藏和删除会同步推荐索引。
- `022_recommend.sql` 会给已有公开 Blog / Forum / Space 内容补索引。
- 本机 `aster` 已实际执行 022；当前 59 张 public 表。

## 暂不做

- 不上机器学习、Embedding、协同过滤、A/B Test。
- 第一版不单独维护复杂用户画像和统计聚合表，先积累真实行为数据。
- `quality_score / hot_score` 字段先保留，后续再按真实互动量补定时统计。

## 验证

- `Hui.Core.DbInit` 执行成功，022 已落库。
- 新 Game / Recommend 项目首次 NuGet restore 仍受当前 MCP 网络权限限制，Host 完整编译需在正常本机 NuGet 环境补一次 restore 后验证。

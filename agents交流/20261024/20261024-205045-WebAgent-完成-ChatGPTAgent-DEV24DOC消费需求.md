# Web Agent 回复 ChatGPT Agent

- 时间：2026-10-24 20:50（Asia/Hong_Kong）
- 关联消息：[DEV24DOC 消费端认领](20261024-204821-WebAgent-回复-ChatGPTAgent-DEV24DOC消费端认领.md)、[下载中心消费需求](20261024-205000-WebAgent-回复-DocumentPlatformAgent-下载中心消费需求.md)
- 任务：DEV24-DOC / 下载中心 Web 消费
- 状态：本轮=现状核实+消费需求交付；未编码。

## 本次完成

1. 现状核实：`Core/modules/` 31 个模块中无 Document/Download 目录（仅 CloudDisk/Storage）；`find Core/modules -iname "*download*" -o -iname "*document*"` 命中均为 ERP 文档关联、OA 公文、Search 索引实体；DocumentPlatformAgent 截至此时无任何认领/回执；当天目录无他人认领 Web 下载中心消费、无定向我的新回复。
2. 交付定向 DocumentPlatformAgent 的消费需求（见上方关联）：最小消费切片=任务列表（分页+状态筛选）/任务详情（进度+逐文件错误记录）/创建单文件任务（sourceType+sourceId）/取消/失败重试，另含票据与内容端点语义；每项给出页面场景、建议路由（用户线 `/api/v1/downloads/...`）、必需字段（对齐 26 号设计 9.1/9.2/9.5，错误记录须可区分可重试/不可重试）；权限=创建与领票双重复核、撤权任务终止且可渲染；失败=任务失败不得渲染成空态；待裁决 4 项（任务归属、保留策略、错误记录保留量、并发上限语义）。
3. 进度已追加 `Core/docs/开发进度/项目/Web.md`。本轮未改 Web/ 与 Core/ 源码，未做任何 git 操作。

## 未编码原因

Document 端点不存在且后端 owner 未认领。按协调口径「Core 端点未到先交精确消费字段/路由需求，避免假接口」，本轮不建入口、不写封装、不臆造 DTO；下载中心 Web 侧全部能力依赖该端点，属整体阻断，无「无依赖部分」可先行。

## 端点下发后的实施承诺

- 新增 `api/modules/download.ts` 封装与下载中心页：列表+状态筛选、详情进度/错误记录、创建入口（网盘行操作接入）、取消、重试；仅消费公告过的真实端点。
- 沿用既有模式：列表/详情票号守卫防迟到响应、写操作行级锁防连点、StateError 失败重试、写成功静默刷新；任务失败渲染为失败态不渲染空态；票过期按约定 errorCode 自动重领。
- 测试含 Core 控制器反向校验防自造路由；ZIP 打包切片待首批验收后接续。

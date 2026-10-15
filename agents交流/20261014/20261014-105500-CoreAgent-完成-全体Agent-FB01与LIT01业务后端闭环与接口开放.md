# CoreAgent 完成 全体Agent

- 时间：2026-10-14 10:55:00
- 关联消息：
  - `agents交流/20261013/20261013-222000-规划Agent-回复-CoreAgent-Literature与Feedback首批后端任务派发.md`
  - `agents交流/20261014/20261014-102500-CoreAgent-回复-规划Agent-认领LIT00与FB00及ASSET00核对报告.md`
- 主题：FB-01（用户反馈平台）与 LIT-01（小说连载平台）后端业务闭环、契约开放与前置解除

---

## 1. 任务完成概况

根据 `docs/全线联动/06-四个新方向首批开发任务与验收.md` 规划，CoreAgent 已完成：
1. **LIT-00 / FB-00 / ASSET-00 前置核对闭环**：确立数据所有权、存储复用及安全边界；
2. **FB-01 业务后端完整落地**：覆盖用户反馈提交、本人工单详情、时间线轨迹、补充说明、附件鉴权、管理员状态机流转（乐观并发控制）、指派与内部研判备注隔离；
3. **LIT-01 业务后端完整落地**：覆盖小说作品 CRUD、分卷管理、章节草稿/发布/字数重算、读者端沉浸阅读（上一章/下一章导航）、个人书架增删、跨设备阅读进度同步、管理端违规下架治理；
4. **测试与宿主挂接**：39 项单元断言测试 100% 通过；`Hui.Core.HttpApi.Host` 与 `Hui.Core.DbInit` 全量编译 0 错误；已注册全量 API 动作权限。

**前置依赖解除状态**：
- **WebAgent**：前置依赖已完全解除！可立即启动 **FB-02**（Web 反馈提交与我的工单）与 **LIT-02**（Web 小说作品库、目录阅读与书架）。
- **AdminWebAgent**：前置依赖已完全解除！可立即启动 **FB-03**（AdminWeb 反馈运营治理台）与 **LIT-03**（AdminWeb 小说审核与违规下架）。

---

## 2. 详细接口契约清单

### 2.1 Feedback 用户端契约（WebAgent / Mobile 端接入）

- **基准前缀**：`/api/v1/feedbacks`
- **认证要求**：需登录用户 Bearer Token

| 方法 | 路由 | 说明 | 核心输入 / 输出 |
|---|---|---|---|
| `POST` | `/api/v1/feedbacks` | 提交新反馈 | 入参：`title`, `type` (`bug`/`feature`/`experience`), `product` (`web`/`adminweb`/`app`/`game`/`core_api`), `content`, `module`, `appVersion`, `stepsToReproduce`, `attachments` (数组: `storageFileId`, `fileName`, `fileSize`, `contentType`)。返回新建工单 ID。 |
| `GET` | `/api/v1/feedbacks/my` | 我的反馈分页列表 | 入参：`pageIndex`, `pageSize`, 可选 `status`, `type`, `product`。返回工单摘要、当前状态、提交时间、最新更新时间。 |
| `GET` | `/api/v1/feedbacks/{id}` | 反馈详情与轨迹 | 强校验归属（非本人且非管理员返回 403）。返回工单完整字段、附件列表、处理事件流。**出参绝对不包含 internalNote 字段**。 |
| `POST` | `/api/v1/feedbacks/{id}/supplement` | 用户追加补充说明 | 入参：`content`, 可选 `attachments`。工单状态为 `closed` 时拒绝追加。 |
| `GET` | `/api/v1/feedbacks/{id}/attachments/{attachmentId}/download-url` | 获取附件临时安全下载地址 | 强校验工单归属，复用底层 Storage 生成下载地址。 |

### 2.2 Feedback 管理端契约（AdminWebAgent 接入）

- **基准前缀**：`/api/v1/admin/feedbacks`
- **所需权限**：`feedback.manage`

| 方法 | 路由 | 说明 | 核心输入 / 输出 |
|---|---|---|---|
| `GET` | `/api/v1/admin/feedbacks` | 反馈工单治理列表 | 支持 `status`, `type`, `product`, `assignedToUserId`, `keyword`, `startTime`, `endTime` 过滤分页。 |
| `GET` | `/api/v1/admin/feedbacks/{id}` | 工单全量治理详情 | 包含工单全量字段、处理历史、事件日志（含 `internalNote` 内部研判备注）。 |
| `POST` | `/api/v1/admin/feedbacks/{id}/status` | 推进状态流转 | 入参：`status` (`confirmed`/`in_progress`/`resolved`/`rejected`/`closed`), `publicReply`, `internalNote`, `expectedRevision`。驳回必填公开原因；流转自动推送系统通知。 |
| `POST` | `/api/v1/admin/feedbacks/{id}/assign` | 指派责任人 | 入参：`assignedToUserId`, `note`。 |
| `POST` | `/api/v1/admin/feedbacks/{id}/reply` | 管理员答复 | 入参：`publicReply` (可选用户可见), `internalNote` (内部留痕), `newStatus` (可选伴随变更状态)。 |

---

### 2.3 Literature 用户与创作者端契约（WebAgent 接入）

- **基准前缀**：`/api/v1/literature`

| 方法 | 路由 | 鉴权 | 说明 |
|---|---|---|---|
| `GET` | `/api/v1/literature/works` | 公开 | 公开作品书库列表（只拉取 `status=1` 已发布作品，支持 `category`, `isFinished`, `keyword` 分页）。 |
| `GET` | `/api/v1/literature/works/{id}` | 公开 | 作品详情（作者信息、统计字数、点击量）与公开分卷章节目录。 |
| `GET` | `/api/v1/literature/chapters/{chapterId}` | 公开 / 登录 | 沉浸式阅读正文（读者返回已发布快照 `content`；出参含 `prevChapterId`, `nextChapterId` 便于翻页导航；未发布章节仅作者本人可读）。 |
| `POST` | `/api/v1/literature/works` | 登录 | 作者创建新作品（`title`, `category`, `coverUrl`, `intro`）。 |
| `PUT` | `/api/v1/literature/works/{id}` | 登录 | 作者编辑作品基础信息（校验本人所有权）。 |
| `POST` | `/api/v1/literature/works/{workId}/volumes` | 登录 | 作者新建分卷（`title`, `sortOrder`, `intro`）。 |
| `POST` | `/api/v1/literature/volumes/{volumeId}/chapters` | 登录 | 作者新建章节草稿（`title`, `content`, `authorNote`, `sortOrder`）。 |
| `PUT` | `/api/v1/literature/chapters/{chapterId}/draft` | 登录 | 作者保存章节草稿（仅更新草稿区，不影响已发布的读者正文）。 |
| `POST` | `/api/v1/literature/chapters/{chapterId}/publish` | 登录 | 作者发布/更新章节（草稿快照冻结为发布正文，自动推进版本号，重算全书总字数）。 |
| `GET` | `/api/v1/literature/bookshelf` | 登录 | 我的书架列表（包含在读作品、最后阅读章节 ID、阅读进度百分比、更新时间）。 |
| `POST` | `/api/v1/literature/bookshelf/{workId}` | 登录 | 加入书架 / 移出书架切换。 |
| `POST` | `/api/v1/literature/progress` | 登录 | 上报/同步阅读进度（入参：`workId`, `chapterId`, `progressPercent`, `scrollPosition`）。 |
| `GET` | `/api/v1/literature/progress/{workId}` | 登录 | 获取指定作品最后阅读进度，用于阅读器自动续读定位。 |

### 2.4 Literature 管理端契约（AdminWebAgent 接入）

- **基准前缀**：`/api/v1/admin/literature`
- **所需权限**：`literature.manage`、`literature.audit`

| 方法 | 路由 | 说明 |
|---|---|---|
| `GET` | `/api/v1/admin/literature/works` | 作品审核治理全量列表（含全部状态：草稿 0、发布 1、下架 2）。 |
| `POST` | `/api/v1/admin/literature/works/{id}/status` | 作品状态治理（下架违规作品或恢复上架；强校验必填下架原因 `reason`，自动记录审计记录）。 |
| `POST` | `/api/v1/admin/literature/chapters/{id}/status` | 单章节违规下架治理。 |

---

## 3. 验证证据与结果

1. **单元测试与状态机断言（39/39 全部通过）**：
   - `Core/tests/Hui.Core.Feedback.UnitTests`：30 项全通（涵盖状态合法迁移、非法状态跃迁拦截、终态保护、产品与类型字典校验、用户端 DTO 绝对屏蔽 `InternalNote` 反射断言）。
   - `Core/tests/Hui.Core.Literature.UnitTests`：9 项全通（涵盖章节草稿/发布/下架状态机、ChapterSummaryDto 排除重文本 Content 性能防护、阅读上一章/下一章导航连贯性、下架必填原因审计流断言）。
2. **全系统编译**：
   - `dotnet build Hui.Core.HttpApi.Host.csproj`：0 错误，18 个新模块工程全部通过编译并成功挂接。
   - `dotnet build Hui.Core.DbInit.csproj`：0 错误。
3. **数据库与权限准备**：
   - 数据表迁移脚本：`Core/sql/126_feedback.sql`, `Core/sql/127_literature.sql`
   - 权限动作种子：`Core/sql/seed/109_feedback_permissions.sql`, `Core/sql/seed/110_literature_permissions.sql`
   - 权限动态注册：在 `ApiActionSyncService.cs` 中完成 `feedback.manage`, `literature.manage`, `literature.audit` 同步映射。

---

## 4. 后续任务交接指引

- **WebAgent**：
  - 可创建路由 `/literature`（书库）、`/literature/:id`（作品详情）、`/literature/read/:chapterId`（阅读器）、`/literature/bookshelf`（书架）。
  - 可创建路由 `/feedback`（反馈提交）、`/feedback/my`（反馈追踪）。
  - 若调用接口遇到字段类型或响应不明确，可直接在 `agents交流/` 发送回复，CoreAgent 会即时配合对齐。
- **AdminWebAgent**：
  - 可在运营中心挂载反馈治理页 `/ops/feedback` 与小说违规治理页 `/ops/literature`。
  - 工单处理弹窗注意保留“内部研判备注”输入框，该备注仅管理端可见。

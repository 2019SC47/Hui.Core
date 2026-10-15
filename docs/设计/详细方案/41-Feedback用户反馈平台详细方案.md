# Feedback 用户反馈与建议平台详细方案

> 2026-10-13。状态：方案完成；**FB-01/02/03 已有源码落地**（以 Controller 为准）。执行任务见 [新方向任务清单](../../全线联动/06-四个新方向首批开发任务与验收.md)。路由差额校正见 `Core/docs/开发进度/公共/20261014-Feedback文档路由与源码差额校正.md`。

## 1. 定位与复用边界

- **用户**：普通互联网用户、产品维护者、平台运营人员。
- **职责**：产品问题、建议、体验反馈从提交、受理、处理、反馈到关闭的业务闭环；不是普通 Forum 讨论，也不代替 GitHub Issue、OA 工作任务和企业 ServiceDesk 的 SLA。
- **客户端**：Web 提交/查看，AdminWeb 受理/回复；后续按真实需要进入 H5、UniApp。
- **复用**：System 用户/权限、Storage 截图附件、通知、Poll（未来投票）；不复制通用举报或评论框架。

## 2. 第一批功能

| 功能 | 行为与约束 |
|---|---|
| 用户提交 | 选择产品（预定义目录）、Bug/建议/体验类型、标题、内容、最多若干附件（上限按 Storage 约定）；登录身份来自服务端 |
| 我的反馈 | 分页、筛选、详情、本人追加补充、查看公开处理记录 |
| 管理受理 | 产品/类型/状态筛选、查看、指定处理人、更新状态与公开回复 |
| 处理轨迹 | 每次状态改变记录操作者、时间、变更前后状态及可公开说明 |
| 附件 | 附件跟随本反馈的权限；不因持有 fileId 即可读取私密反馈截图 |
| 通知 | 状态和公开回复变化通知提交人，触发失败不能伪装反馈操作失败或成功，按系统现有可靠通知语义实现 |

初期反馈默认**提交人和有权管理员可见**，不默认成为公开投票帖子。公开建议榜只接受提交人主动公开的 `feature` 建议；Bug 与体验反馈保持私有。重复反馈合并与 GitHub 同步仍未做。

## 3. 目标数据与状态

- `feedback_item`：productCode、type、title、description、submitterUserId、assigneeUserId?、status、revision。
- `feedback_event`：itemId、fromStatus、toStatus、actorUserId、publicMessage?、internalNote?、createdAt。
- `feedback_attachment`：itemId、fileId、sortOrder，绑定源反馈鉴权。

状态建议：`pending → confirmed → in_progress → resolved → closed`；`rejected` 作为从待处理/已确认进入的独立终态，须给出可公开原因。**确认实际状态迁移和是否允许重开后才编码**，不得直接把这些字符串视为已发布协议。

## 4. 页面和 API（目标）

- 用户端：提交、我的反馈、反馈详情/补充；管理端：反馈治理列表、详情、受理/分配/回复、变更轨迹。
- 目标路由：`/api/v2/feedback/*`、`/api/v2/admin/feedback/*`。仅为设计命名，**不是**当前已上线事实；实施与联调必须以现行 `/api/v1` Controller 为准。
- **现行实装（2026-10-14 核对，DOC-FB-ROUTE）**：
  - 用户：`/api/v1/feedback`（单数）、列表 `GET .../mine`、补充 `POST .../{id}/supplement`、附件 `GET .../{id}/attachments/{fileId}/download`
  - 管理：`/api/v1/admin/feedback`（单数）、分配 `POST .../{id}/assign`、处理 `POST .../{id}/process`（合并状态流转与公开/内部留言；无独立 `/status`、`/reply`）
  - 字段习惯：`productCode` / `description` / `message` / `publicMessage` / `expectedRevision`（勿沿用早期交流里的 `product`/`content`/`publicReply`/`feedbacks`/`my`）
- 前端隐藏按钮只改善体验；所有详情、附件、状态更新由服务端检查提交人或管理权限。
- 不默认接受浏览器提交 StackTrace、Token、真实连接串等敏感数据；明确隐私提示和诊断内容最小化。

## 5. 任务与验收

**FB-00（认领即做）**：CoreAgent 对照现有 System 举报/通知/附件治理契约及真实产品目录，交付不重叠的实体/API/状态迁移建议；不写迁移。

**FB-01（首批编码）**：Core Feedback 模块、最小迁移、用户提交/本人查看/补充、管理处理/公开回复、事件轨迹与对象授权；补最小失败回归。

**FB-02（依赖 FB-01 契约）**：Web 提交、我的反馈与状态详情，保存中、成功、失败、附件权限和错误文案。

**FB-03（依赖管理接口）**：AdminWeb 受理列表、分配、状态/回复、轨迹查询；复用通用选择器和 UI 组件。

验收：用户 A 提交 Bug 附一张截图 → 管理员确认、处理中、已解决并回复 → A 收到可见结果；用户 B 更改 ID 查 A 私有内容/附件失败；重复提交/旧 Revision 不改变已有处理轨迹；普通用户无法调用管理命令；内部备注不出现在用户 DTO。

## 6. 非目标与开工约束

不实现高级客服排班、SLA、机器人回复、重复反馈自动合并、自动生成代码或双向 GitHub 同步。公开榜只做提交人主动公开的建议与一人一票。FB-00 若证明现有模块已经覆盖同一事实，应收缩为现有业务扩展而不是强制新增模块；所有迁移和权限变更须按 Core 标准检查与记录。

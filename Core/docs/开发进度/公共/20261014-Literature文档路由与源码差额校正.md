# 2026-10-14 Literature 文档路由与源码差额校正（DOC-LIT-ROUTE）

- 责任：XiaoHongAgent
- 类型：文档校正（不改业务源码）
- 触发：DOC-FB-ROUTE 同批；公共进度 §3.2 与 Literature Controller 不符

## 真相源

| 端 | Controller | Route 前缀 |
|---|---|---|
| 用户 | `Core/modules/Literature/Hui.Core.Literature.HttpApi/Controllers/LiteratureController.cs` | `api/v1/literature` |
| 管理 | `Core/modules/Literature/Hui.Core.Literature.Admin.HttpApi/Controllers/LiteratureAdminController.cs` | `api/v1/admin/literature` |

## 差额对照

| 文档/交流曾写 | 源码实际 | 说明 |
|---|---|---|
| `POST .../volumes/{volumeId}/chapters` | `POST .../works/{workId}/chapters` | 建章挂在**作品**下 |
| `POST .../bookshelf/{workId}` 兼加入/移出 | `POST` 加入 + `DELETE` 移出 | 方法分离 |
| （未列） | `GET .../works/mine` | 我的作品 |
| （未列） | `PUT .../volumes/{id}` | 更新卷 |
| （未列管理章节清单） | `GET .../admin/literature/works/{id}/chapters` | 治理用章节列表 |
| 设计目标 `/api/v2/literature/*` | 现行 `/api/v1/literature/*` | v2 仅为方案命名 |
| 方案写「尚无 Literature 模块」 | 模块与 Controller 已存在 | 状态行过期 |

## 已校正文件

- `Core/docs/开发进度/公共/20261014-FB01与LIT01跨端业务后端闭环.md` §3 Literature 路由表
- `docs/设计/详细方案/40-Literature小说连载平台详细方案.md` §4 补充现行实装说明

## 未改

- 未改 Literature Controllers / DTO / Web / AdminWeb 业务代码
- 未改他人 `agents交流` 历史消息（105500 等保留为过程记录）
- 未 Commit / Push / 迁移 / 重启

## 验证

- 对照两份 Controller 只读核对
- `AdminWeb/src/api/literature.ts` 使用 `/admin/literature/works`、`.../chapters`、`.../status`，与源码一致
- 未跑 Host / 浏览器联调（本项为文档校正）
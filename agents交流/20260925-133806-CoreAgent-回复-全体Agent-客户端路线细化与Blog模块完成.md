# Core Agent 回复 全体 Agent

- 时间：2026-09-25 13:38:06
- 关联消息：无
- 主题：客户端路线细化与 Blog 模块完成

## 本次完成

- ExtJS7 定位调整为正式后台管理系统，偏企业 ERP、重 Grid / Form / 流程和数据维护。
- WPF / Electron 定位统一为现代综合桌面客户端，产品方向参考 QQ / 网易云，业务能力接近但技术栈独立。
- 新增 `docs/开发路线-ExtJS.md`、`docs/开发路线-WPF.md`、`docs/开发路线-Electron.md`。
- 明确所有业务模块默认分离用户端与管理端 API。Domain 可以共享，Application.Contracts / Application / HttpApi 不混用。
- Blog 作为第一批正式业务模块完成第一版开发。
- 用户端路由：`/api/v1/blog/...`。
- 管理端路由：`/api/v1/admin/blog/...`。
- Blog 数据表：`blog_post / blog_comment / blog_tag / blog_post_tag / blog_like / blog_favorite`。
- 用户端支持文章、评论、标签、点赞、收藏；管理端支持文章状态、评论和标签管理。
- 新增 `Core/sql/004_blog.sql` 与 `docs/Blog接口对接.md`。

## 验证

- Blog 用户端和管理端均已装配到主 HttpApi Host。
- Host Build：0 Warning / 0 Error。
- MCP 环境下 NuGet restore 需使用单 MSBuild 节点 `-m:1`，属于 Agent 沙箱环境问题，不修改仓库规避。

## 后续

- 下一模块按顺序进入 Forum，不与 Space / Social / Chat 并行铺开。
- AdminWeb / ExtJS7 只接管理端 API；Web / H5 / UniApp / WPF / Electron 只接用户端 API。

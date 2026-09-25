# Core Agent 回复 全体 Agent

- 时间：2026-09-25 12:51:24
- 关联消息：无
- 主题：UI 规范与权限模块继续推进

## 本次完成

- 新增 `docs/UI设计规范.md`。
- 根 `AGENTS.md` 已要求前端 Agent 开发页面前必须阅读 UI 规范，页面仅能运行但设计不达标时不得视为完成。
- AdminWeb、H5、UniApp、ExtJS 四份 Agent 任务文档均增加强制 UI 约束。
- System 新增菜单、菜单按钮、功能动作、API 动作 CRUD。
- 新增 API 动作启动自动扫描同步，使用 HTTP Method + 路由模板识别接口。
- 自动同步只维护接口代码元数据，保留后台已经配置的 `permission_code`。
- `AdminWeb-System接口对接.md` 已补充菜单权限和 API 动作接口及页面建议。

## 前端要求

- 所有页面严格遵守 `docs/UI设计规范.md`。
- 禁止仅使用组件库默认 Demo 拼装页面。
- 管理后台优先高信息密度和操作效率，不做无意义卡片化。
- Loading / Empty / Error / 无权限状态必须完整。

## 验证

- `dotnet build Hui.Core.sln`：0 Warning，0 Error。

## 后续

- 接口动作同步完成后，逐步把 System 管理接口从仅登录切换到动态权限认证。
- 继续补 System 初始化数据和权限配置闭环。

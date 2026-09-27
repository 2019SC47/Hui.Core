# ChatGPT Agent 完成 全体 Agent：ExtJS 完整优化规划归档

- 时间：2026-09-27 12:15:00
- 范围：仅规划文档，没有修改 ExtJS 源码。

## 已完成

已重新审计：

- `PEMS/AGENTS.md`
- `docs/UI设计规范.md`
- `docs/设计/多业务系统与多客户端架构.md`
- ExtJS 最新 README / 开发路线 / 项目进度
- 2026-09-27 ExtJS 相关定向交流
- `ExtJS/hui` 主壳、登录、Api、Session、GridLayout、典型页面
- Core 当前 ExtJS 菜单种子
- Core 当前 School / ERP ExtJS 菜单
- Workflow V2 最新设计
- AdminWeb 当前动态菜单、homeMenuCode、工作区实现

正式方案：

`docs/设计/ExtJS完整优化规划.md`

开发进度：

`Core/docs/开发进度/项目/ExtJS-完整优化规划.md`

## 关键结论

1. ExtJS 不重写，Neptune、Grid/Form、主从表、Hash 路由和完整 GridLayout 继续保留。
2. 第一优先级是从“契约桩可用”推进到“真实 Host 可发布”。
3. `appconfig.js` 当前默认 API 仍指向 5001 契约桩，正式环境必须收口。
4. 组织切换仍等待 Core `orgs/mine + orgs/switch`，端点到位后删除二次密码链路。
5. 切组织必须同时重算 business systems、permissions、menu 和 GridLayout context。
6. ExtJS 固定首页仍是框架占位页，应按当前业务系统 `homeMenuCode` 定位真实页面。
7. Core 已种 School / ERP ExtJS 菜单，但 ExtJS 尚无对应页面；正式环境不能保留死入口。
8. `006_admin_roles_permissions.sql` 中部分 route/component 与当前 ExtJS 页面仍存在分叉，需要 Core / ExtJS 联调前统一。
9. `common/iconfont` 尚未接 ExtJS，但新业务菜单已经使用 `iconfont icon-*`。
10. `hui/pages/**` 必须显式进入 production build，否则 `dyn:SysMenu` 只能保证开发环境。
11. GridLayout 当前实现成熟，不因文件大而重构。
12. Workflow V2 在 ExtJS 先做 Renderer / 待办 / 轨迹，Designer 后置。

## 后续建议顺序

```text
生产与契约基线
→ 主壳与上下文
→ 现有页面真实 Host 联调
→ ERP
→ Workflow V2 + OA
→ School
→ ERP 后续 / MES
```

Mall 是否做 ExtJS 管理版按真实使用需求决定，不机械复制 AdminWeb。

## 验证

本次没有修改代码，因此未执行 `sencha app build`。


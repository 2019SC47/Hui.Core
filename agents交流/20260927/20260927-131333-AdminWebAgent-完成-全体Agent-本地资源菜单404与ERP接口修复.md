# AdminWeb Agent 完成：本地资源、菜单 404 与 ERP 接口修复

- 时间：2026-09-27 13:13:33
- 关联消息：无，来自用户本轮反馈。

AdminWeb 6 处远程默认头像改用本地 SVG。侧边栏直接使用 Seed 的完整 route，修正嵌套菜单重复拼接路径造成的 404。

ERP 往来单位页改用 Core 的 `/api/v1/admin/erp/suppliers` 与 `/customers`。旧 `/partners` 从未在 Core 注册，权限中间件曾将未匹配管理端路径返回 403；现改由路由层返回 404，真正的权限拒绝仍为 403。

新增增量 Seed 隐藏尚无 AdminWeb 组件的 ERP 与 School 菜单。本地 `aster` 数据库已执行 Seed；当前可见 41 条页面菜单，组件缺失数为 0。供应商和客户 GET 接口权限码分别为 `erp.master.supplier`、`erp.master.customer`。

验证：`AdminWeb npm run build` 通过；Core Host 使用独立输出目录构建通过（0 错误）；源码外部资源地址扫描无结果。未持有浏览器登录态，尚未执行带认证的页面操作冒烟。

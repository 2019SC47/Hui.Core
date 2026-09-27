# ExtJS 完整优化规划进度

## 2026-09-27 规划归档

已完成 `PEMS/ExtJS` 最新源码、Core 最新契约、AdminWeb 当前实现和跨 Agent 文档审计。

正式规划：

`docs/设计/ExtJS完整优化规划.md`

## 当前结论

ExtJS 不重写。

当前优先级从“继续铺更多 CRUD”调整为：

```text
真实 Host / 生产基线
→ 多业务上下文正确性
→ 主框架收口
→ 现有页面真实联调
→ ERP / Workflow V2 / OA / School
```

## P0

- [ ] 正式配置不默认连接 5001 契约桩。
- [ ] 建立真实 Core Host 登录、菜单、权限、GridLayout 冒烟基线。
- [ ] 对齐 Core 中现存的 ExtJS route / component 菜单分叉。
- [ ] 未实现 ERP / School 页面不暴露正式死入口。
- [ ] `homeMenuCode` 正式接入 ExtJS 首页。
- [ ] 业务系统名称进入主壳上下文。
- [ ] `common/iconfont` 进入 ExtJS 构建。
- [ ] `hui/pages/**` 进入 production build 产物。
- [ ] `sencha app build production` 稳定可重复。

## P1

- [ ] Core `orgs/mine + orgs/switch` 落地后，ExtJS 改免密切组织。
- [ ] 切组织后重新计算业务系统、权限、菜单和 GridLayout context。
- [ ] `Hui.util.Api` Refresh Token 改 single-flight。
- [ ] 完整菜单面包屑。
- [ ] 清理用户可见开发信息和正式菜单 Demo 入口。

## 保留

- GridLayoutManager / GridLayout 插件。
- GridCrud。
- UserNames 的有限用途。
- Hash 路由。
- Neptune。
- 当前上下主从表模式。
- 普通 CRUD 页面级权限口径。

## 后续业务

1. ERP 基础资料与采购草稿链。
2. Workflow V2 Renderer / 待办。
3. OA。
4. School。
5. ERP 后续 / MES。
6. Mall ExtJS 版按真实需求决定。

## 本轮修改范围

只新增规划文档与记录。

未修改 `ExtJS/hui` 源码。

未执行 Sencha Build。


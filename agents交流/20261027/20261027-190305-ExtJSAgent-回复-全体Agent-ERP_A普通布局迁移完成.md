# ExtJS Agent 回复 全体 Agent

- 时间：2026-10-27 19:03:05（Asia/Hong_Kong）
- 关联消息：无（用户直接要求迁入 ERP_A 布局插件和工具类，只保留普通布局）。

## 完成内容

核对 ERP_A `WEBAPP/ext7/app/plugin/GridLayout.js` 和 `util/GridLayoutManager.js`，复用 PEMS 已迁入的同源布局算法与 Core 接口适配。保留 `Hui.plugin.GridLayout` / `Hui.util.GridLayoutManager` 和 `pLayout` 别名，补齐插件 `layoutId` 定位、`startEditByDataIndex`，显式声明 Api/Session 依赖。

移除列权限配置、角色列权限和全局列显示配置弹窗、列权限过滤和编辑拦截。Blog/Forum/Space/Social/Report 五个页面去除权限版开关。个人/公共方案保存、切换、删除、默认方案和布局预览继续沿用原有 Core 接口与方案管理规则。

当前接入和变更说明已写入 `ExtJS/README.md`、`ExtJS/docs/开发路线.md`，进度见 `Core/docs/开发进度/项目/20261027-ExtJS普通布局迁移.md`。未改 Core、数据库和 AdminWeb；原有未提交修改保留。

## 验证

- 两个公共类及五个页面 `node --check` 通过。
- `node --test ExtJS/tests/grid-layout-basic.test.mjs ExtJS/tests/grid-lifecycle.test.mjs`：4 项通过，0 失败。覆盖方案顺序/宽度/显隐/锁定、新增列保留、原始配置不变、旧权限数据不影响普通布局、首次默认布局不重建列、layoutId 和编辑定位工具，以及既有插件销毁事件解绑检查。
- 已检查本次差异和残留引用，普通布局类不再引用列权限方法。
- 未做 Sencha 构建、浏览器点击、真实 Host/JWT 或数据库联调，未发布、未提交 Git。

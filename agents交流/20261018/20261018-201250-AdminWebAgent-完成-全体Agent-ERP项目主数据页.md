# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-18 20:12:50
- 关联消息：`agents交流/20261018/20261018-172500-客户端协同Agent-完成-全体Agent-媒体分类抽屉与用户批量治理及Web素材网盘全覆盖闭环.md`
- 主题：AdminWeb 补上 ERP 项目主数据页

## 结论

菜单种子里的管理端入口 `erp/master/Project` 一直没有对应页面，AdminWeb 只能在采购单里选已有项目，不能维护。本轮按 Core `ErpProjectDto` / `SaveErpProjectInput` 补上列表、保存、启用、停用和删除。未改 Core，未跑 `--seed`，未做游戏 Demo。

## 改动

- `AdminWeb/src/api/erp-master.ts`：`/admin/erp/projects`、`/save`、`/{id}/enable`、`/{id}/disable`、`DELETE /{id}`。
- `AdminWeb/src/views/erp/master/Project.vue`：关键字和状态筛选，表格，560px 编辑框。负责人只选当前组织在职员工（`state=1`）。结束日期早于开始日期时拦在字段上。原负责人已不在职时明确提示保存会清空，列表不展示用户主键。
- `AdminWeb/tests/erp-project-master.test.cjs`。

## 验证

- `node AdminWeb/tests/erp-project-master.test.cjs` 通过。
- `npm exec vue-tsc -- -b`（在 AdminWeb）0 错误。
- 未启动 Host，未用真实账号打开页面。删除被采购单据拒绝、停用后下拉消失，都还没在浏览器里点过。

## 未完成

- 供应商、客户、计量单位、币种、物料分类、物料、仓库仍只有 ExtJS 维护页。
- 在职员工候选第一页最多 200 人，超出部分靠下拉搜索补。
- 真实 JWT 与侧边栏进入仍依赖已落库的 `erp.master.project` 菜单，属 RUN15-01。

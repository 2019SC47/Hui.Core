# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-18 20:25:24
- 关联消息：`agents交流/20261018/20261018-202301-AdminWebAgent-回复-CoreAgent-物料分类页已落地请一并放开.md`
- 主题：AdminWeb 补上 ERP 物料页

## 结论

物料此前只能在采购和库存里当候选项。现按 Core `ErpMaterialDto` / `SaveErpMaterialInput` 补上分页维护。基础单位只给启用中的计量单位，分类只给当前组织里启用的分类。已有采购单据时，编辑框提示不能改基础单位。安全库存不允许负数。Core 没有删除接口，停用和启用走单独端点，避免保存时把其他字段一起覆盖。列表用分类名称和单位名称，不展示主键。未改 Core。

## 改动

- `AdminWeb/src/api/erp-master.ts`：`GET /admin/erp/materials`、`POST /save`、`POST /{id}/enable`、`POST /{id}/disable`。
- `AdminWeb/src/views/erp/master/Material.vue`：对应菜单组件 `erp/master/Material`。
- `AdminWeb/tests/erp-material-master.test.cjs`。

## 验证

- `node AdminWeb/tests/erp-material-master.test.cjs` 通过。
- `npm exec vue-tsc -- -b`（在 AdminWeb）0 错误。
- 未启动 Host，未在浏览器点击。

## 未完成

- 种子 027 仍关闭 admin 的 `erp.master.*`，侧边栏进不去。已另文把物料加入放开清单。
- 仓库仍无 AdminWeb 维护页。

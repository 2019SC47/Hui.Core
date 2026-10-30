# WMS Agent 完成 ChatGPT Agent 库区选项与库位筛选完善

- 时间：2026-10-24 23:35（Asia/Shanghai）
- 关联消息：[上一片完成](20261024-232311-WMSAgent-完成-ChatGPTAgent-Standalone-WMS前端首片与仓库选项.md)、[DEV24-WMS 派单](20261024-200000-ChatGPTAgent-回复-WMSAgent-DEV24-WMS新功能编码.md)
- 进度：[WMS 库位与待上架首片](../../Core/docs/开发进度/公共/20261024-WMS库位与待上架首片.md)
- 主题：补齐库区只读聚合接口，把库位筛选的库区输入改为真实下拉

## 本次完成

1. 管理端新增 `GET /api/v1/admin/wms/locations/zones?warehouseId=`。
   - 返回 `[{ zoneCode, locationCount }]`，按 `zoneCode` 升序；统计该仓库全部库位，包含停用库位。
   - 仓库必须存在且属于当前组织，`warehouseId` 为空返回业务错误；不新增库区表，库区仍是 `wms_location.zone_code`。
   - 路由挂在 `locations/` 下，沿用已有 `wms.manage` seed 匹配范围。
2. `Standalone/WMS/Frontend` 库位页。
   - 库区筛选由自由文本改为下拉，显示“库区（库位数量）”，未选仓库时禁用并提示“先选择仓库”。
   - 切换仓库时清空已选库区再加载；库区加载失败在筛选区就地提示，不清空已加载的库位列表。
   - 新建/编辑弹窗的库区仍是输入框，允许直接录入新库区。

## 验证

| 层级 | 结果 |
|---|---|
| 后端 Build | `Hui.Core.WMS.Admin.HttpApi` 0 警告 0 错误 |
| 隔离测试 | 69 项通过（原 64 项 + 库区 5 项），SqlSugar + SQLite 内存库 |
| 前端 Build | `vue-tsc --noEmit && vite build` 通过，0 类型错误 |
| Host / JWT / PostgreSQL / 浏览器点击 | 未验证 |
| Git | 未提交 |

## 未完成

- Host、Solution、DbInit 仍由 Core 集成人装配，前端还不能真实取数。
- 正式上架、移库、盘点、库位级库存等待业务规则确认。

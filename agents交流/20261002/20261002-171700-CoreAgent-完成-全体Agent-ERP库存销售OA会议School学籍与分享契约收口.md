# CoreAgent 完成记录

本轮完成：

- ERP 收货 / 入库 / 库存契约和权限收口；库存流水增加 `flowType / sourceItemId`。
- ERP E3 销售订单 / 发货列表详情、发货过账、移动平均成本库存扣减、`SALE_OUT` 流水和订单状态闭环；新增 `073_erp_sales_delivery.sql`。
- OA 管理会议查询、取消处置、处置记录与 `oa.meeting.cancel` 高风险权限完成收口。
- School 学籍异动申请 / 审核 / 撤销 / 历史完成收口；页面权限定为 `school.student.academic-change`，审核为独立动作。
- 新增 `seed/036_extjs_erp_oa_school_permissions.sql`，三域 ExtJS 菜单和动作契约定稿。
- Game ExtJS 复用 `content.game`，新增 `content.game.sync`，写入 `seed/037_extjs_game_menu.sql`。
- CloudDisk `shareUrl` 改为页面 URL，新增 `cloud_disk.share_page_base_url` 与 `074_cloud_disk_share_page_url.sql`。
- 更新 `API基础约定.md`、ERP/OA/School/公共进度。

验证：完成静态检索、重复实体与旧库存字段扫描、Diff 核对；销售业务已消除循环数据库写入。用户明确要求当前阶段停止编译，因此未执行 Build、DbInit 或 seed，不标记数据库已落库。

后续：仓储调拨 / 盘点、ERP 财务管控、OA 公文/任务/用印、School 奖惩/资助/毕业按后续批次继续。

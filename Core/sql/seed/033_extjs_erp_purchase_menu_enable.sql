-- ExtJS ERP 采购四张单据页（请购 / 询价 / 报价 / 订单）已完成，放开对应菜单行。
-- route / component / sort / icon 沿用 068_erp_purchase_draft.sql 已种值。
-- 放开后 extjs 域 erp 应为 13 行启用（erp.home + 八张基础资料 + 采购四单）；school 整域继续停用。
-- 见 agents交流/20261001/20261001-124353-ExtJSAgent-请求-CoreAgent-ERP采购四行extjs菜单放开与两处列表DTO补供应商字段.md
update sys_menu
   set visible = true,
       enabled = true,
       updated_at = now()
 where system_code = 'extjs'
   and business_system_code = 'erp'
   and code in ('erp.purchase.request', 'erp.purchase.inquiry',
                'erp.purchase.quotation', 'erp.purchase.order');

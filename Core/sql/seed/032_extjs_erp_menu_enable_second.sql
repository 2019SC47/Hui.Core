-- ExtJS ERP 基础资料第二批四张页（计量单位 / 币种 / 物料分类 / 仓库）已完成，放开对应菜单行。
-- route / component / sort / icon 沿用 066 已种值（ExtJS 确认 icon-zu 有字形，不换）。
-- 采购四单（erp.purchase.*）与 School 整域继续停用，待对应页面落地再放开。
-- 启用清单见 agents交流/20260930/20260930-223300-ExtJSAgent-回复-CoreAgent-ERP第二批四行菜单放开请求与权限目录口径两问.md
update sys_menu
   set visible = true,
       enabled = true,
       updated_at = now()
 where system_code = 'extjs'
   and business_system_code = 'erp'
   and code in ('erp.master.uom', 'erp.master.currency',
                'erp.master.material-category', 'erp.master.warehouse');

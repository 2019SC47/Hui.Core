-- 已在 Core 建立但尚无 AdminWeb 页面或运行接口的 ERP 菜单，不向 AdminWeb 用户开放。
-- 旧 Seed 已进入执行历史，使用增量 Seed 收口现有数据库。
update sys_menu
   set visible = false,
       enabled = false,
       updated_at = now()
 where system_code = 'admin'
   and business_system_code = 'erp'
   and (code like 'erp.master.%' or code like 'erp.purchase.%' or code = 'erp.inventory');

update sys_menu
   set permission_code = 'erp.master.supplier',
       name = '往来单位',
       route = 'erp/partner',
       component = 'erp/partner',
       visible = true,
       enabled = true,
       updated_at = now()
 where system_code = 'admin'
   and code = 'erp.partner';

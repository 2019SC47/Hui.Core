-- 六个基础资料页已落地，恢复迁移066建立、seed027暂时关闭的admin入口。
update sys_menu
   set visible = true,
       enabled = true,
       updated_at = now()
 where system_code = 'admin'
   and business_system_code = 'erp'
   and code in ('erp.master.project', 'erp.master.uom', 'erp.master.currency',
                'erp.master.material-category', 'erp.master.material', 'erp.master.warehouse');

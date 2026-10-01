-- School 管理端接口已经进入 Core，AdminWeb 页面尚未落地。
-- 暂时移除 AdminWeb 的 School 入口，待对应页面完成后按实际组件重新开放。
update sys_menu
   set visible = false,
       enabled = false,
       updated_at = now()
 where system_code = 'admin'
   and business_system_code = 'school';

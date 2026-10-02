-- ExtJS 已完成 ERP 基础资料第一批四张页（项目 / 供应商 / 客户 / 物料）。
-- 放开目录行与对应菜单行，并换成 ExtJS 已核对过字形的 FontAwesome 图标；
-- 尚未实现的 erp 维护页（计量单位 / 币种 / 物料分类 / 仓库）与 School 整域继续停用，避免管理员进入 NotFound。
-- 启用清单见 agents交流/20260930/20260930-203800-ExtJSAgent-回复-CoreAgent-extjs域erp菜单启用清单.md
update sys_menu
   set visible = false,
       enabled = false,
       updated_at = now()
 where system_code = 'extjs'
   and ((business_system_code = 'erp'
         and code not in ('erp.home', 'erp.master.project', 'erp.master.supplier',
                          'erp.master.customer', 'erp.master.material'))
        or business_system_code = 'school');

update sys_menu
   set visible = true,
       enabled = true,
       icon = case code
                  when 'erp.home' then 'x-fa fa-cubes'
                  when 'erp.master.project' then 'x-fa fa-project-diagram'
                  when 'erp.master.supplier' then 'x-fa fa-truck'
                  when 'erp.master.customer' then 'x-fa fa-handshake'
                  when 'erp.master.material' then 'x-fa fa-boxes'
              end,
       updated_at = now()
 where system_code = 'extjs'
   and business_system_code = 'erp'
   and code in ('erp.home', 'erp.master.project', 'erp.master.supplier',
                'erp.master.customer', 'erp.master.material');

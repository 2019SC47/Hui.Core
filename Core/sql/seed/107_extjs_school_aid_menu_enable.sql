-- ExtJS School 学生资助页面增量启用。
-- 068 中已登记 school.student.aid 菜单，本脚本放开 visible 与 enabled。
update sys_menu
set visible = true,
    enabled = true,
    updated_at = now()
where system_code = 'extjs'
  and code = 'school.student.aid';

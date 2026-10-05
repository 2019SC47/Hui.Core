-- ExtJS School 学生奖惩页面增量启用。
-- 不修改已登记的 081，确保现有开发库执行 --seed 时也能获得该菜单。
update sys_menu
set visible = true,
    enabled = true,
    updated_at = now()
where system_code = 'extjs'
  and code = 'school.student.award-discipline';

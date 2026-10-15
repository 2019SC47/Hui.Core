-- 已登记旧种子的环境只修正已知无字形的默认值，保留自定义图标。
update sys_menu menu set icon = fixes.new_icon, updated_at = now()
  from (values
      ('workflow.applications', 'x-fa fa-diagram-project', 'x-fa fa-project-diagram'),
      ('workflow.instances', 'x-fa fa-list-check', 'x-fa fa-tasks'),
      ('school.student.academic-change', 'x-fa fa-arrows-rotate', 'x-fa fa-sync-alt')
  ) as fixes(code, old_icon, new_icon)
 where menu.system_code = 'extjs' and menu.code = fixes.code and menu.icon = fixes.old_icon;

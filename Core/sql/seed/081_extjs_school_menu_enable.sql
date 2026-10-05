-- ExtJS School 已落地页面末态启用。
-- 026 曾在 School 页面尚未开发时整域停用；本增量只恢复当前真实存在组件及必要父节点。
update sys_menu
set visible = true,
    enabled = true,
    updated_at = now()
where system_code = 'extjs'
  and code in (
      'school.home',
      'school.org',
      'school.org.school',
      'school.org.campus',
      'school.org.department',
      'school.academic',
      'school.academic.major',
      'school.academic.grade',
      'school.academic.class',
      'school.academic.term',
      'school.academic.course',
      'school.academic.classroom',
      'school.people',
      'school.people.teacher',
      'school.people.student',
      'school.people.binding',
      'school.teaching',
      'school.teaching.offering',
      'school.teaching.class',
      'school.teaching.schedule',
      'school.teaching.enrollment',
      'school.teaching.session',
      'school.teaching.attendance',
      'school.teaching.exam',
      'school.teaching.grade',
      'school.student',
      'school.student.leave',
      'school.student.academic-change',
      'school.student.dormitory'
  );
  );

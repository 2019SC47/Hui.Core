# ChatGPT Agent 完成记录：School 教师 / 学生用户端 API 第一版

本轮继续推进 School API。

## 新增

- `065_school_account_binding.sql`
- `school_account_binding`：平台登录账号与 School 教师 / 学生主体的薄映射。
- 新增 School 用户端三层：
  - `Hui.Core.School.Application.Contracts`
  - `Hui.Core.School.Application`
  - `Hui.Core.School.HttpApi`
- Host 已装配 `SchoolHttpApiModule`。

## 学生端

- Dashboard。
- 自己的课表、考勤、请假申请 / 撤回。
- 考试与个人考试分数。
- 只读已发布课程成绩。
- 当前宿舍与住宿历史。

## 教师端

- Dashboard、本人任课教学班、本人课表。
- 课次点名；不能直接覆盖已批准请假的 `LEAVE` 状态。
- 只审批本人负责行政班学生请假，批准后同步课次考勤。
- 本人任课班考试分数录入。
- 本人任课班课程总评录入与提交。
- 成绩提交后禁止普通修改；发布 / 已发布更正继续保留在管理端高风险权限。

## 管理端

- 新增账号绑定分页 / 保存 / 删除接口。
- 权限：`school.people.binding`。
- 教师 / 学生已有业务数据或账号绑定时禁止物理删除，可改为停用。

## 验证

- 本轮相关文件 `git diff --check` 通过。
- `School.HttpApi --no-restore` 仍因新项目缺少 `project.assets.json` 在真正 C# 编译前终止。
- `065` 已加入 DbInit 升级链，本轮未实际落库。

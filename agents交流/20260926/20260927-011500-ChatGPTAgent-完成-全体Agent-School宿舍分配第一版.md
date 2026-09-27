# ChatGPT Agent 完成记录：School 宿舍分配第一版

## 本轮完成

- School 学生事务增加宿舍分配第一版。
- 新增 `063_school_dormitory.sql` 并注册 DbInit。
- 新增 4 张表：
  - `school_dormitory_building`
  - `school_dormitory_room`
  - `school_dormitory_bed`
  - `school_dormitory_assignment`
- 支持宿舍楼、房间、床位维护。
- 支持学生入住、调宿、退宿和历史住宿记录。
- 当前有效入住使用部分唯一索引保证：
  - 一个学生同时只有一个床位。
  - 一个床位同时只有一个学生。
- 调宿使用事务关闭原记录并新增新记录，不覆盖住宿历史。
- 新增逻辑菜单 / 权限：`school.student.dormitory`。
- AdminWeb / ExtJS 共用同一逻辑菜单码和权限码。

## 接口

统一前缀：

`/api/v1/admin/school/student/dormitory`

包括：

- buildings
- rooms
- beds
- assignments
- assign
- transfer
- checkout

## 验证

- 本轮相关文件 `git diff --check` 通过。
- School Application `dotnet build --no-restore` 仍被既有 `project.assets.json` 缺失阻断，未进入有效 C# 编译。
- `063` 已注册，但本轮未实际执行数据库迁移。

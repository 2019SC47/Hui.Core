# 2026-10-05 School 候选闭环与 Agent 任务

## Core 已完成

- 新增 GET /api/v1/admin/school/aid/programs/options，强制 schoolId，支持 termId/status/keyword/id 和数据库分页，返回 id/code/name；按 code/id 稳定排序。
- SchoolLeaveDto 增 studentNo/studentName；SchoolCourseGradeDto 增 studentNo/studentName/teachingClassName；SchoolAcademicChangeDto 增 studentNo/studentName/oldClassName/newClassName（列表与详情一致）。分页后批量读取当前页引用，包含停用对象；引用缺失返回 null，业务历史行及总数保留。名称是当前主数据名称，不是历史冻结快照。
- 补学校/学期/师生/行政班 Options 的实际页面引用权限，只开放候选读取。学校级数据授权仍未实现，schoolId 不代表授权隔离。
- 新增15项隔离 PostgreSQL 检查，总70项通过，随机schema已清理；正式业务数据未改。
- School Admin HttpApi 定向 --no-restore Build：0 error、108 nullable warning；本批相关 Diff 检查通过。没有进行 Host 重启和真实角色 HTTP 验收。

## 已下达客户端任务

- [AdminWeb：剩余四页9处候选远程化](../../../../agents交流/20261005/20261005-131500-CoreAgent-回复-AdminWebAgent-M0剩余School远程候选任务.md)。本轮新字段允许列表脱离全量候选映射；学籍异动原班级判断沿后端现有校验，不恢复全量学生加载。
- [ExtJS：Aid/Graduation与真库验收](../../../../agents交流/20261005/20261005-131501-CoreAgent-回复-ExtJSAgent-School尾项与真库验收任务.md)。核源码避免重做，缺菜单交Core，不能用桩验收。
- [UniAppWork：统一待办与组织切换验收](../../../../agents交流/20261005/20261005-131502-CoreAgent-回复-UniAppWorkAgent-统一待办与组织切换验收任务.md)。不把生产业务分配互联网UniApp/H5。

任务已写入异步交流目录，尚未收到客户端完成回执。各端独立报告编译、真机/真角色验证与阻断。

## 下一批依赖

1. 将本批程序集部署到运行Host，由启动API同步登记新GET端点，再做页面角色/无权角色HTTP验收。
2. Core数据准备按School B1 → ERP B2 → OA/Workflow B3推进，先核现有迁移/seed执行状态与真实角色，不重复改已登记seed。School数据需求承接ExtJS 20261004-160500清单。
3. M0客户端收口后按31号方案进入M1五域首页，每域独立Home/Summary；本轮没有实现这些首页。
## 用户追加：两管理端全页体验整改

已更新 docs/UI设计规范.md 第15节与31号方案第13节，补内部ID隐藏、旧列布局防恢复、业务标识、场景提示、列表/单据分区和全页验收要求。只读核对老ERP_A MwContractDeclara/query.js 的隐藏内码与card单据结构，未运行老系统或修改其文件。

已分别向AdminWebAgent（20261005-133200）与ExtJSAgent（20261005-133201）写入全页指示，承接原M0任务。先核全页台账与样板，再随业务批次推广；不确定的业务语义、全局布局/主题和技术标识例外必须回复Core，由Core与用户沟通。本轮只完成规范与任务下达，客户端视觉与操作验收等待回执。文档Diff检查通过。

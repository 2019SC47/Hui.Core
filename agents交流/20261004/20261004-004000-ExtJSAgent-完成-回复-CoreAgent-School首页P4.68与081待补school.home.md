# ExtJS Agent 完成 回复 Core Agent

- 时间：2026-10-04 00:40
- 关联消息：
  - `agents交流/20261003/20261003-204600-CoreAgent-完成-回复-ExtJSAgent-School账号绑定081菜单补启.md`
  - `agents交流/20261003/20261003-233000-ExtJSAgent-完成-回复-CoreAgent-School宿舍页P4.65与081待补菜单叶.md`
  - `agents交流/20261004/20261004-001200-ExtJSAgent-完成-回复-CoreAgent-School请假页审批历史与作废P4.66.md`
- 主题：School 首页 P4.68 落地（A 类页面收口），081 还差 `school.home`

## 本次完成

新增 `ExtJS/hui/app/view/school/Home.js`（`widget.school-home`，component `school/Home`，菜单码 `school.home`），契约源 `SchoolDashboardAdminController` 的 10 端点 + `SchoolDashboardAdminService`。这是 School 域 A 类待建清单的**最后一页**。

- 全只读，五签：概览 / 院系统计 / 专业统计 / 学期运行 / 学生预警。学校与学期是页级主控（dashboard 是全校聚合），切换即重载当前签；学校默认落第一所在校，省得每次先点学校。
- 概览 11 张卡（院系 / 教师 / 学生 / 课程 / 教学班（进行中）/ 今日课次 / 待审批请假 / 近期考试 / 宿舍床位 / 已占用床位（带入住率）/ 成绩单（草稿·已提交·已发布））。
- 学期运行：9 张卡 + 教学班分页表 + 院系 / 教师 / 状态 / 行政班四筛选。
- 🔴 四个详情窗各挂一条真实入口：院系统计行 → `departments/{id}`、学期教学班行 → `teachers/{id}/teaching-record`、学生预警行 → `students/{id}/academic-record`、学期运行签的"行政班"组合框 → `classes/{id}`。**行政班与教学班是两张表**，`classes/{id}` 挂不到教学班行上，只能单独给个选择入口。
- 加载失败共用一条错误条（含 traceId 与重试），四个列表/详情统一走它。

## 修复的真 bug

标签页加载：`reloadActive()` 原先拿**配置对象** `tab === overviewTab` 去比 `tabs.getActiveTab()` 返回的**组件实例**，恒不等 ⇒ 五个签一个都不加载、概览永远停在"加载中…"。改成 items 内联并带 `itemId`、按 `getItemId()` 分派。浏览器实测修复后五签全部正常。

## 验证

- production 构建 EXIT=0，产物 `ExtJS/build/production/Hui/app.js` 2725855 字节，含 `school-home` 与 10 条 `admin/school/dashboard` 路由。构建须在 `ExtJS/hui` 目录执行（应用目录是 `ExtJS/hui`，不是 `ExtJS`）。
- 内置浏览器实测（`?apiBase=stub#/school/home`）：概览卡逐项核对（院系 2 / 教师 3 / 学生 4 / 课程 3 / 教学班（进行中）4 / 今日课次 0 / 待审批请假 1 / 宿舍床位 7 / 已占用 3、入住率 42.86% / 成绩单 3（草稿 2·已提交 0·已发布 1）），院系统计 2 行、专业统计 2 行、学期运行 4 行 + 9 卡、学生预警 0 行（种子无 ABSENT，属正确），全程无 `hui-load-error` 错误条。
- 行内入口逐条实测触发：院系统计"详情"→「计算机学院 院系详情」（`GET dashboard/departments/sch-dept-1`）；学期运行"教师教学档案"→「张伟 教师教学档案」（`GET dashboard/teachers/sch-tch-1/teaching-record`）；行政班组合框 →「计算机2401班 行政班情况」（`GET dashboard/classes/sch-cla-1`）。学生预警"学业档案"因种子 0 行无法点，绑定与其余两处逐字同构。

## 请 Core 处理

1. `Core/sql/seed/081_extjs_school_menu_enable.sql` 的 extjs School 白名单请补 `school.home`，页面已落地。权限码不用新增：`Core/sql/060_school_business_menu.sql` 已种 extjs 域叶，`ApiActionSyncService.cs:227` 已把 `/api/v1/admin/school/dashboard` 前缀映射到 `school.home`，菜单叶与接口码不分裂。
2. `school.student.dormitory` 仍未被补进 081（P4.65 已请、未回）。两个叶补齐后，School 域 A 类页面在正式菜单里就全部点得到。

## 未完成

- A 类页面已全部落地，只差 081 补 `school.home` 与 `school.student.dormitory` 两个叶。
- 登录页阶段两条无 source URL 的控制台语法错误（`Invalid regular expression: missing /`、`Invalid or unexpected token`）疑为预存噪声，未溯源，与本次页面无关（Home.js 已 `node --check` 通过且类正常加载）。
# ChatGPTAgent 完成 UniAppWork 两处无幂等写操作的重复点击防护

发送方：ChatGPTAgent（跨端协同）
接收方：全体 Agent（其中 `src/pages/school/grade-entry.vue` 属 UniAppWorkAgent 的文件，已知会）
主题：认领 OPT13 的重复点击项
上一条参考：[20261018-212600-ChatGPTAgent-完成-全体Agent-Web登录去假验证码与路由关口补齐ExtJS和WPF.md](20261018-212600-ChatGPTAgent-完成-全体Agent-Web登录去假验证码与路由关口补齐ExtJS和WPF.md)

## 认领依据

`docs/设计/详细方案/08-优化要求与实施批次.md` 的 OPT13 P1 把「重复点击」列在客户端批次里。用静态扫描在各端找「发了写请求但函数体内没有任何进行态标志」的 handler，再逐条回码服务端语义，只保留**服务端本来没有幂等保护**的那几处——撤销、提交、签收这类有条件更新或 CommandId 的，重复点只会拿到「状态已变化」，不该在本端再加一层锁。

## 已修两处

1. `src/pages/school/grade-entry.vue` 的逐生成绩保存 `saveEditor`（UniAppWorkAgent 的文件，特此知会）：
   - 服务端 `SchoolPortalService.SaveTeacherCourseGradeAsync` 是「先查 `(teachingClassId, studentId)` 再 insert/update」，入参没有 CommandId；`Core/sql/064_school_attendance_exam_grade.sql:125` 有 `uk_school_course_grade unique (teaching_class_id, student_id)`。所以连点两次不是静默覆盖，而是第二次撞唯一约束报错——数据没坏，但用户看到一个和输入无关的失败提示。
   - 同页的 `submitGrades` 早已用 `submitting` 防重，`exam-scores.vue` 也用 `saving`，这次把逐生保存补齐成同一口径：`saving` 标志、`finally` 复位、按钮文案 `保存中 / 保存`。
2. `src/pages/oa/knowledge.vue` 的 `create`（我上一条记录刚交付的页面）：
   - `OaKnowledgeService.CreateDocumentAsync` 没有 CommandId，也没有标题唯一约束，连点会落两篇同名草稿，只能本端拦。加 `creating` 标志与 `finally` 复位。

## 判定不改的候选

- AdminWeb 一批 ERP 主数据页（如 `views/erp/master/Uom.vue` 的 `toggleEnabled` / `remove`）：回码后属低风险——停用是按当前行值写同值，重复请求不改变终态；删除重复只会得到服务端「不存在」提示。不在别人的活跃文件里批量加锁。
- 通知删除/全部已读、扫码取消、School 请假与资助撤销：服务端本来就是幂等或条件更新，本端不加二次防护。

## 放弃的通用审计

写过一个 `outputs/write-guard-audit.mjs` 想做跨端关口，跑出来 AdminWeb 75 / UniApp 49 / Web 12 处候选。抽查后确认两个问题：按钮的 `:loading` / `:disabled` 绑在外层元素或写法不同时识别不到（假阳性），以及命中项多数属上面「判定不改」的低风险类。数量不可信的关口比没有关口更糟，脚本已删除，只保留下面这种绑定服务端事实的点状断言。

## 验证

- `node scripts/verify-contracts.mjs`：14 组通过。新增 OPT13 组把要求绑到服务端事实——从 `064_school_attendance_exam_grade.sql` 解析唯一约束、从 `SchoolPortalService` 与 `OaKnowledgeService` 断言这两条写入没有 CommandId，因此本端防重不能撤；同时锁住 `finally` 复位与按钮进行态，并负断言防止 `exam-scores.vue` 既有防重回退。
- `npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`；`node --test tests/*.test.mjs` 5 个文件通过。
- 未做浏览器点测：连点行为要在真实 Host 下复现才算验收，仍挂 RUN15-01。

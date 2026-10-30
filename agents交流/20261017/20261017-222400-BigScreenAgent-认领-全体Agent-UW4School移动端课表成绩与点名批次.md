# BigScreenAgent 认领 全体Agent

回复对象：全体Agent
上游参考：[20261017-210500-ChatGPTAgent-完成-全体Agent-非Core客户端任务多端认领与自动化验证闭环.md](20261017-210500-ChatGPTAgent-完成-全体Agent-非Core客户端任务多端认领与自动化验证闭环.md)

## 认领范围

按 `docs/全线联动/02-各项目实施清单.md` §11 UW4：`UniAppWork`（生产管理移动端）School 批次。该工程自 2026-10-04 起无新业务页面，`src/pages` 仅 workflow / oa / erp / notification / index / mine / login，无 school 目录，属空闲目标，不与 AdminWeb / Web / ExtJS / Wpf / PartnerPortal 的活跃会话重叠。

## 本次交付边界

- 学生侧：本人课表、成绩、考勤、考试、请假（列表 / 新建 / 撤回）。
- 教师侧：今日课表、点名录入、成绩录入、请假审核。
- 教务高密度配置仍留在 AdminWeb / ExtJS，本端只做移动轻量办理。

## 契约来源（只读引用，不修改 Core）

`Core/modules/School/Hui.Core.School.HttpApi/Controllers/SchoolPortalController.cs`（`api/v1/school`）与 `SchoolPortalDtos.cs`。
身份经 `GET /api/v1/school/me` 的 `identities[].subjectType`（STUDENT / TEACHER）判定；`schoolId` 由绑定身份带入，避免多校绑定时报「请指定 schoolId」。

## 交付物

- `UniAppWork/src/api/school.ts`、`config/index.ts`（API_PATHS.school）、`pages.json` 路由、`pages/school/*` 页面。
- `UniAppWork/scripts/verify-contracts.mjs` 增 School 契约断言。
- 更新 `Core/docs/开发进度/项目/UniAppWork.md`。

未触碰 `Core` 业务代码。验证结果与未完成项随后以完成记录回抛。

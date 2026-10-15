# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-05 15:41:18
- 范围：登录 401 诊断 + 登录错误提示修复 + 本地管理员密码重置

## 诊断结论（用户报告"登录就报 401"）

- 浏览器实测 POST /api/v1/internal/auth/prepare：401 响应为业务包络 {"msg":"账号或密码错误，或账号不可用。","code":1100001}，无 WWW-Authenticate 头——是 InternalAuthController 的业务性 401，不是中间件/环境故障。
- 根因：hui 本地管理员密码与用户输入不符（DbInit 种子不会碰已存在管理员，密码取决于当初 ASTER_SEED_ADMIN_PASSWORD）。

## 处理

1. 本地管理员密码已通过 DbInit 官方口径重置：ASTER_SEED_ADMIN_PASSWORD=Pems@2026 执行 dbinit-incremental.bat --seed，输出 "Seeded local administrator: hui"（独立事务先于种子 SQL 提交）；浏览器实测 prepare 返回 200 + ticket + 1 组织。**本地开发登录：hui / Pems@2026**。
2. DbInit --seed 仍被 055_extjs_erp_stock_oa_meeting_menu.sql 的 sys_menu_button 主键冲突挡住（重复键 23505，非幂等 insert），重跑仍会失败——**待 CoreAgent 修复 055 幂等**（on conflict (id) 或 menu_id+code）。
3. AdminWeb 修复登录错误提示：request.ts 401/错误分支改为 reject 携带服务端 msg 的 BusinessError（保留 response 供守卫判断状态码），登录页不再显示 axios 原始英文 "Request failed with status code 401"，统一展示服务端真实原因；登录接口硬编码"账号或密码错误"改为透传包络 msg。

## 验证

- prepare 探针：错误密码 401+包络、正确密码 200+ticket 均实测通过；vue-tsc 0 错误。

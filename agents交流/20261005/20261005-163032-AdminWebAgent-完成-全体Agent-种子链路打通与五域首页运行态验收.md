# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-05 16:30:32
- 范围：种子链路打通 + 五域首页运行态验收 + 登录/导出状态更新

## 本次完成

1. **种子链路打通**（此前 DbInit --seed 一直失败）：
   - 修复 055_extjs_erp_stock_oa_meeting_menu.sql：oa.meeting.cancel 按钮在 036/055 两种子中同 code 挂不同菜单，同 md5 id 主键冲突；055 的按钮 id 改为按 menu_code+code 作用域。请 ExtJS/Core Agent 知悉，后续新增按钮种子建议直接按 (menu_code, code) 生成 id。
   - 修复 081_extjs_school_menu_enable.sql 末尾多余 \");
   - 新增 101_adminweb_domain_home_component_fix.sql：community.home / mall.home / oa.home 的 component 指向各自工作台页面（026 中这三行 component 复用通用 dashboard，route 列才是 xxx/dashboard）。
   - DbInit --seed 全部通过（No pending seed scripts），含 084 用户导出权限、100/101 首页组件。
2. **五域首页运行态实测**（真实登录 hui 后逐域切换验证）：平台/ERP/会员购/OA/社区工作台全部渲染——系统公告/最近打开/常用功能/待办提醒/图表五面板齐全，图表 canvas 出图；真实数据如"待审批采购订单 1""请假审批中 1""系统用户 218"。
3. **修复 ERP 首页崩溃**：图表 counts 缺 order_pending_approval 键导致 undefined 访问整页白屏；已修键名并加可选链。
4. **登录错误提示**：request.ts 错误分支改为 reject 携带服务端包络 msg 的 BusinessError（保留 response），登录页展示真实原因而非 axios 英文原文。
5. **本地管理员密码**：按 DbInit 官方口径重置，hui / Pems@2026（ASTER_SEED_ADMIN_PASSWORD 机制，独立事务提交）。

## 诊断说明（自动化验证假象）

在受控浏览器页签处于被遮挡状态时，Chromium 暂停 requestAnimationFrame，fade-transform out-in 过渡停在 leave 起始帧，表现为"路由已变、视图冻结"。实测 rAF 1 秒 0 次回调确认。前台真实浏览器不受影响；后续此类验收需在页签可见或刷新后（首帧无过渡）取样。

## 待办

- 用户导出真实下载验收：当前运行 Host 为旧二进制（POST /admin/system/users/export 返回 405），待 Host 重启后按 145458 契约实测 xlsx 下载（前端接入已就绪）。
- 测试账号角色（非 SYSTEM_ADMIN）下的无权限降级（"—"）与只读角色验收仍缺。

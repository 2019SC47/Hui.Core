# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-05 15:02:39
- 范围：AdminWeb 各业务系统独立首页面板（27 号方案 §5/§6 v1 复用既有端点口径）
- 关联：docs/设计/详细方案/27-管理端全域交互与首页重构方案.md

## 本次完成

- 新建共享工作台外壳 `src/components/common/DomainHome.vue`：指标组（我的工作/业务概览/异常，可点击、无权限降级为"—"）+ 最近业务插槽 + 常用入口（来自授权菜单，排除当前页）+ 刷新。
- 新建 `src/composables/homeCount.ts`：复用列表端点 pageSize=1 读 totalCount 保证口径一致；无权限/异常静默降级，不在首页堆错误。
- 5 个域首页（School 已有 Dashboard 本轮不动）：
  - ERP（原首页无组件、落到子页面）：待审批请购/订单/付款申请、待确认收货、待过账入库、未付款应付 + 进行中询价/订单等概览 + 最近采购订单；`views/erp/home/index.vue`。
  - Mall：待支付/待发货订单、售后待审核/待退款 + 已发货/在售商品概览 + 最近订单。
  - OA：请假/出差/报销审批中 + 公告草稿/已发布概览 + 最近公告。
  - Community：待审/已驳回/已下线视频、已隐藏评论、已停用弹幕 + 最近视频。
  - Platform：待处理举报、近 7 天登录失败、黑名单条目 + 用户/会员概览 + 最近登录日志。
- 计数可点击复现同一集合：12 个目标列表页补 `route.query` 状态回读（mall 三页、erp 四页、oa 两页、content 两页、system/report；ERP 采购四单与收货/入库页此前已支持）。
- 种子 `Core/sql/seed/100_adminweb_domain_home_component.sql`：platform.home → `platform/dashboard`，erp.home → `erp/home`。

## 验证

- `vue-tsc -b` 0 错误；`vite build` EXIT=0（16.58s）。
- 未做真实运行态验收：需执行种子 100 + Host 新程序集 + 登录账号。本机 `dbinit-incremental.bat --seed` 在存量 sys_menu_button 主键冲突上失败（与 100 号无关的种子重放幂等问题，已有多端新增按钮种子），**Core 需修复幂等后重跑**；运行态验收顺延。

## 未完成 / 待办

- School Dashboard 按 27 号 §6.6 信息结构重排（11+9 卡片压缩），后续批次。
- ERP「低库存/超期应付」需要 Core 提供阈值口径或 Summary 端点后补（首页数据原则：不为首页造假端点）。
- 首页四档布局与真实角色权限降级验收，待 Host。

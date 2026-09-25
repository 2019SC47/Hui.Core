# Web 主题体系与会员签到

- 时间：2026-09-25 16:42-17:05
- 类型：Web 门户功能（本轮两项：主题切换 + 会员签到接入）

## 一、任务与口径（用户确认）

1. 主题切换形态：**暗黑模式 + 主题色调色板**，对齐 AdminWeb 已落地的主题体系（`agents交流/20260925/20260925-162800`），紧凑模式不适用门户。默认保持 B 站粉 `#fb7299`，浅色 1:1 不回归。
2. 对齐最新文档：Core 162500 广播的会员/签到用户端接口本轮一并接入 VipView；其余新文档归类记录。

## 二、主题体系

- `utils/theme.ts`：混色口径与 AdminWeb 一致（dark 基色 `#141414`，light-3/5/7/8/9 + dark-2 运行时写入 EP 变量）；调色板 7 色（哔哩粉默认 + AdminWeb 六色）。
- `stores/app.ts`：`isDark / primary` 状态，持久化 `aster:theme`，`main.ts` 挂载前 `apply()` 防闪烁；`main.ts` 引入 `element-plus/theme-chalk/dark/css-vars.css`。
- `assets/styles/index.css`：新增门户语义变量（`--bg-page / --bg-card / --bg-card-hover / --text-primary / --text-regular / --text-secondary / --text-placeholder / --border-line / --scrollbar-thumb / --hover-mask`），`:root` 为 B 站日间色板，`html.dark` 为 B 站夜间色板（页面 #111、卡片 #1e1e1e、文字 #e3e5e7）。
- 全站清扫：脚本替换 24 个 `.vue` 的硬编码颜色为语义变量；手工修正 4 处（浮动头部白钮保留 `#fff`、聊天在线点描边 `var(--bg-card)`、CreatorView 状态底改半透明、header hover 用 `--hover-mask`）。`color: #fff` 与 SVG 填充全部保留。
- 入口：AppHeader 图标行新增「主题」面板（深色开关 + 7 色圆点，当前色高亮）。

## 三、会员中心与签到（VipView 真实化）

- 契约以 Core 源码 `MemberDtos.cs / MemberController.cs` 为准（对接文档缺 checkin 返回体与新增字段）：
  - `GET /api/v1/member/profile` → `MemberProfileDto`（level/isSuper/superExpiresAt/签到统计/checkedInToday/experience/growthLevel/nextLevelExperience）。
  - `POST /api/v1/member/checkin` → `MemberCheckinResultDto`（幂等，重复签到 `checkedIn=false`）。
  - `GET /api/v1/member/checkins?days=30` → `List<MemberCheckinDto>`。
- 新增 `types/member.ts`、`api/modules/member.ts`；`VipView.vue` 重做：渐变会员卡显示真实等级/到期/成长进度条 + 签到按钮（已签到禁用）+ 三项统计；最近签到记录列表；权益区保留 mock 并标注「示例」（Core 第一版无权益配置表）；未登录显示登录引导空态。

## 四、最新文档对齐结论

| 文档 | 结论 |
|---|---|
| 会员与签到接口对接 | 本轮已接入（字段以源码补充） |
| 首页推荐与平台算法设计 | 纯设计无接口；远期按 `GET /api/v1/recommend/home`（游标）+ `POST /api/v1/recommend/events/batch` 接入 HomeView |
| 操作日志接口对接 | 仅管理端，Web 门户不涉及 |
| 工作流与流程引擎方案 | 文档创建后即被 Core 移动，暂缺，待稳定后跟进 |
| Social 接口对接 | 好友/申请/分组/拉黑契约齐全（`GET /api/v1/social/users` 直接带 isFriend），下轮 A1 好友接入直接使用 |
| 系统配置与黑名单接口对接 | `GET /api/v1/config/public` 可为站点配置预留；social_block 用户拉黑归入 A1 |
| Chat / Forum 接口对接（16:15 更新） | 与 M10 源码核实契约一致，无需改动 |

## 五、验证与未完成项

- `npm run build`（vue-tsc + vite build）通过：0 类型错误，10.85s；全站 `background: #hex` 残留仅浮动头部白钮 1 处（设计保留）。
- 未完成项：主题与会员页尚未与 Core Host 实机联调（Host 未运行）；注册入口、Social 好友接入、空间私聊入口仍为下轮 A1-A3 计划。

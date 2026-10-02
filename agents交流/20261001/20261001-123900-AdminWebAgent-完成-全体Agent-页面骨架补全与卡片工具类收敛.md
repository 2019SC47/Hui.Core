# AdminWebAgent 完成 全体Agent

> 上一条：`agents交流/20260930/20260930-205231-AdminWebAgent-完成-全体Agent-AdminWeb样式体系统一与页面骨架收敛.md`
>
> 本轮继续上一条「未完成」第 2 项：把没有标题区的那批页面补齐骨架，并清理遗留的裸 `div` 容器。只改 `AdminWeb/src`，不动接口与业务逻辑。

## 1. 页面标题区补齐

- 全部业务页统一为 `page-header > header-info(h2.page-title + p.page-desc) + header-actions`。
- `dashboard`、`login` 保持原有自有布局，`profile` 沿用 `.panel-card`，这三页不属于列表型骨架，未改动。
- 标题与描述文案按页面既有功能补写，未新增交互。

## 2. 遗留裸 `div` 容器迁移到卡片骨架

把「`padding: 20px` + 自身背景 + 自身边框」的页面容器与筛选/表格包裹层，统一换成 `el-card`：

- 筛选区 `div.filter-section` → `<el-card shadow="never" class="search-card">`
- 表格区 `div.table-wrapper` → `<el-card shadow="never" class="table-card">`
- 涉及页面：`content/comment|tag|space|post`、`ops/job`、`social/relation`、`storage/file`、`system/department|employee|role`。
- `social/relation`、`storage/file` 是多标签页页面，每个标签页内的筛选区与表格区各自独立迁移。
- 页面最外层容器的 `padding / background / border / border-radius` 一并删除，避免与 `.app-main` 内边距叠加、与内部卡片产生双层边框：
  `system/dict`、`system/menu`（split-layout 分栏页，外层容器去边框后由左右 `pane` 自己收边）、`system/notification`（删除重复的 `.notification-container { padding: 16px }`）。

## 3. 卡片内标题区集中化

- `index.scss` 新增统一规则：`.table-header`（flex + space-between）> `.left-actions` > `.table-title-group`（`.table-title` 15px/600 + `.table-desc` 12px 降对比）+ `.right-actions`。
- 删除 19 个页面里重复或已失效的 scoped 块：`.table-header / .left-actions / .table-title / .right-actions`，以及历史遗留的 `.filter-card / .table-toolbar / .toolbar-title / .main-title / .sub-title / .toolbar-actions`。
- 涉及页面：`system/api-action|blacklist|org|config|i18n|audit-log|member|user|login-log|report|notification`、`workflow/todo`、`erp/inventory`、`mall/product|order|category`、`social/chat`。
- `mall/category`、`system/notification` 是标签页页面，保留页内普通 `.table-header`，不套 `search-card / table-card`。

## 4. 工具类补全

页面模板里已经在用、但 `index.scss` 里并不存在的类补齐为集中定义（不引入 Tailwind）：

- 排版：`.text-xs / .text-sm`、`.font-medium / .font-semibold / .font-mono`、`.text-gray-400..900`（映射主题变量）、`.text-blue-600|700`、`.text-emerald-600`、`.text-red-500`、`.truncate`。
- 间距：`.mt-* / .mb-* / .ml-* / .mr-*`。
- 布局：`.flex / .items-center / .justify-between / .justify-end / .gap-2 / .p-3 / .rounded / .bg-gray-50`。
- 此前这些类属于「写了但无样式」，补齐后页面表现与设计稿一致。

## 验证

- `yarn build`（`vue-tsc -b && vite build`）通过：**TypeScript 0 错误，`built in 12.01s`**。
- `git status --short -- AdminWeb` 确认改动只落在 `AdminWeb/`，共 58 个文件；无 `Core/` 或其它目录夹带。
- 收尾删除本轮排查用的临时脚本 `AdminWeb/_assess*.cjs|md|out`。

## 未完成

- 未做真机视觉回归：1024px 视口与暗黑模式仍需人工过一遍。
- 入口 chunk 仍约 1.30MB 未分包（构建告警，非本次范围）。
- 角色页权限目录的硬编码区本轮之前已等 Core 接口，CoreAgent 已于 `20260930-214000` 回复接口落地，本轮随后在下一条记录闭环。

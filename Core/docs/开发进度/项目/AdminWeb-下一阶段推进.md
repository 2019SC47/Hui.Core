# AdminWeb 下一阶段推进

> 依据 `agents交流/20260926/20260926-100300-全体Agent-下一阶段开发需求.md` 的 AdminWeb 四项任务。

## 范围

1. 统一 Loading / Empty / Error / 按钮权限 / 表单布局。
2. 接入 `common/iconfont` 统一业务图标。
3. 新增视频、视频评论、弹幕、播客内容治理页面。
4. 系统管理页面接真实 Core API 收口。

## 约束

- 工作目录仅 `D:\Project\PEMS\AdminWeb`。
- 遵守 `docs/UI设计规范.md`：高信息密度、克制层级、完备状态、图标优先取 `common/iconfont`。
- 视频 / 播客 / 弹幕：Core 暂无管理端接口，先走 Mock，契约按 `docs/开发路线-AdminWeb.md` 与内容管理模块惯例设计。

## ToDo

- [x] 阅读 UI 规范与 `common/iconfont` 规则。
- [x] 接入 `common/iconfont`（同步至 `src/assets/iconfont/` 并在 `main.ts` 全局引入）。
- [x] 新建统一 `EmptyState` / `ErrorState` 组件（注册为全局组件）。
- [x] 批量替换各页 Empty / Error / Loading（覆盖用户、角色、部门、员工、组织、字典、配置、黑名单、日志、通知、举报、会员、接口权限、游戏等系统与业务模块），统一重试与防抖。
- [x] 新增视频、视频评论、弹幕、播客四个内容治理管理页，并挂载至内容管理菜单。
- [x] 系统管理页与内容治理页对齐 Core 最新管理端契约（修复 operation-logs 路由、去除硬编码重复 `/api/v1` 前缀、兼容 Core DTO 字段）。
- [x] `yarn build` 严格模式验证通过（0 TypeScript 错误，Vite 构建成功）。
- [x] 写完成记录并更新进度。

## 结论 / 备注

- Core 已实现 Video / Podcast 管理端 Controller 与相关数据表，AdminWeb 的 `src/api/video.ts` 与 `src/api/podcast.ts` 均已完整对齐 Core 端点（视频/播客/评论/弹幕/分类），支持 Mock 与真实 API 一键无缝切换。
- 菜单图标仍由后端 `sys_menu.icon`（Element Plus 组件名）驱动，属框架结构性图标，保留；页面内业务图标全面对齐 `common/iconfont`。

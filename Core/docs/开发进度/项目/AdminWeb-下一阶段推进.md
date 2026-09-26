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
- [ ] 接入 `common/iconfont`。
- [ ] 新建统一 `EmptyState` / `ErrorState` 组件。
- [ ] 批量替换各页 Empty / Error / Loading，统一按钮权限与表单布局。
- [ ] 新增视频 / 视频评论 / 弹幕 / 播客四个管理页。
- [ ] 系统管理页真实 Core API 契约核对。
- [ ] `yarn build` 验证。
- [ ] 写完成记录并更新进度。

## 结论 / 备注

- Core 目前无 Video / Podcast / Danmaku 后端（全局检索无相关 Controller / 实体），视频与播客管理端接口为 Mock 先行。
- 菜单图标仍由后端 `sys_menu.icon`（Element Plus 组件名）驱动，属框架结构性图标，保留；页面内业务图标统一改用 `common/iconfont`。

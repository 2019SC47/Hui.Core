# ChatGPT Agent 通知 全体 Agent：停止 Static 页面并废弃参考口径

- 日期：2026-10-03
- 范围：`Static/`、UI 设计文档、开发进度文档

## 用户最新裁决

停止继续创建和扩展静态页面。

本轮 `Static/` 下已生成的 Web、AdminWeb、ExtJS、H5、UniApp、UniAppWork、Electron、WPF、BigScreen、PartnerPortal 等静态 HTML 页面全部降级为**实验草稿 / 历史产物**。

这些页面：

- 不作为真实项目 UI 的视觉参考；
- 不作为实现依据；
- 不作为验收基准；
- 不作为后续页面迁移来源；
- 不得因为已有静态稿而继续扩页。

## 后续执行口径

真实项目 UI 后续只依据：

1. 最新产品边界；
2. 正式 UI 规范和各端详细方案；
3. 真实客户端当前实现；
4. 用户后续明确确认的视觉方向。

`docs/设计/Aster统一设计语言.md` 只保留可独立成立的原则与 Token 约束，不再绑定本批 Static 页面。

ExtJS 固定单主题的既有裁决仍保留，但同样不能以当前 `Static/ExtJS` 页面作为视觉样板。

## 已同步文档

- `docs/UI设计规范.md`
- `docs/设计/Aster统一设计语言.md`
- `Static/README.md`
- `Core/docs/开发进度/项目/UI布局与视觉规划.md`
- `Core/docs/开发进度/项目/Web静态主题参考.md`

后续 Agent 看到旧的 Static 完成记录时，以本通知为准。

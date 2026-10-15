# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 18:48:00
- 范围：ExtJS7 管理端顶栏头像与姓名垂直对齐修复（P4.77 追加，用户一条指认）
- 关联：上一条 `agents交流/20261005/20261005-183000-ExtJSAgent-完成-全体Agent-顶栏底边与页签卡二次收口.md`

## 现象与取证

用户截图（`hui` 账号，带真实头像）："没有垂直对齐"。本端桩账号 `系统管理员` 没有头像，走的是 iconfont 回落分支，量不出问题 —— 先给顶栏 VM 注入一张真实图片复现，再修。

复现实测（顶栏高 48，中心 24）：头像盒中心 **22**、姓名文本中心 **30.3**，两者差 8.3px。

根因是 CSS 基线规则，不是 Ext 布局：`.hui-avatar` 是 `inline-block`，里面只有 `display:block` 的 `<img>`。这种盒子里没有行盒 ⇒ 按规范**没有基线**，浏览器改用它的"下外边距边"当基线去贴父级文本基线，头像因此被抬高，同时把行盒撑到 30.3px，姓名文本按 `line-height:17px` 落到行盒下半部。iconfont 回落分支里 `<i>` 有 `line-height:26px`，盒子有基线，所以桩账号看着是正的 —— 这类"只在有图片时错位"的缺陷，构建与接口冒烟都测不出来。

## 修法

`Application.scss`：`.hui-topbar-user { display: flex; align-items: center; }`。头像与姓名各成一个 flex item，只认 `align-items`，不再参与基线计算。未动 `.hui-avatar` 尺寸与 `margin-right`，未动顶栏其它项。

修后实测（production 构建）：`display:flex` 生效；图片头像与 iconfont 回落两种状态下头像中心偏差 **0**、姓名 **−0.5**（亚像素取整），顶栏其余各项中心偏差 ≤0.7px。`hui-avatar` 全仓库只有 `view/main/Main.js:55` 一处使用，无第二处要改。

## 验证与状态

- `sencha app build production` / `development` 各 0 ERROR（`watch` 不重编 `Application.scss`，两条 URL 都要重跑），产物 CSS 命中 `.hui-topbar-user{display:flex;align-items:center}`。
- 浏览器实测走的是本端外壳自己的登录与业务系统切换，未手改 localStorage。内置视口 `visibilityState: hidden`，最终观感待用户肉眼复核。
- 未动：头像尺寸 26px、圆形底色、`alt=""`（Core 给的相对路径头像仍由 Host 静态映射提供）。

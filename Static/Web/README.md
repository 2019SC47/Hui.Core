# PEMS Web 静态主题参考

本目录只用于页面主题与布局参考，不替换 `PEMS/Web` 的 Vue 实现，也不承载真实接口。

设计基线来自当前 Web 的真实路由和互联网产品边界：综合内容发现、视频、博客、论坛、播客、动态、聊天、个人空间、创作中心、网盘、商城和个人工作台。静态页使用 Mock 数据，默认浅色主题，品牌强调色沿用 Web 的 `#fb7299`，支持深色切换。Web 不承载 OA、ERP、School、Workflow 或 MES 的生产办理页面。

入口：`index.html`。

目录：

- `pages/auth`：认证。
- `pages/discover`：首页、搜索。
- `pages/content`：视频、文章、论坛、播客。
- `pages/personal`：个人空间、会员中心。
- `pages/social`：动态、好友、聊天。
- `pages/creator`：创作中心。
- `pages/tools`：网盘、个人工作台。
- `pages/commerce`：商城。
- `pages/system`：消息通知。

公共样式集中在 `assets/css/theme.css`，业务图标引用 PEMS 统一 `iconfont`。页面只展示可复用视觉与信息层级，不刻意复刻任何外部站点。

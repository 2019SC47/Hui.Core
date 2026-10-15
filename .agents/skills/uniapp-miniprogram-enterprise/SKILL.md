---
name: uniapp-miniprogram-enterprise
description: Enterprise cross-platform mobile development skill for UniApp, WeChat Mini-Programs, and H5. Covers conditional compilation, package size optimization (subpackages), safe area insets, custom navigation bars, virtual lists, and local offline caching. Use when building or refactoring mobile applications in UniApp, eMarineApp, or WeChat Applet projects.
---

# UniApp & Mini-Program Enterprise Architecture Skill (移动跨端与小程序规范)

针对 UniApp (`Static/UniApp`, `eMarineApp-uniapp`) 及微信小程序 (`ESMS_WE_APPLET`) 的企业级跨端工程规范。

## 1. 条件编译铁律

必须使用标准注释语法进行平台能力隔离，严禁在运行时使用 `if (platform === 'mp-weixin')` 做强依赖判断：
```javascript
// #ifdef MP-WEIXIN
wx.login({ ... });
// #endif

// #ifdef H5
window.location.href = redirectUrl;
// #endif

// #ifdef APP-PLUS
plus.runtime.openURL(url);
// #endif
```

## 2. 小程序包体积与分包治理

- **主包 2MB 硬约束**：主包仅保留 TabBar 页面、全局样式与底层登录认证模块；
- **业务分包架构**：将 ERP 审批流、巡检、仓储盘点分别置于独立分包，配置 `preloadRule` 分包预加载；
- **静态资源外置**：所有大于 20KB 的图片资源一律上 CDN，严禁将大量本地大图打包进本地静态资源包。

## 3. 屏幕适配与异形屏安全区

1. 必须使用 `rpx` 进行响应式排版（基于 750rpx 标准设计稿）；
2. 底部操作栏必须强制适配 iOS 底部安全区：
   ```css
   .bottom-bar {
       padding-bottom: constant(safe-area-inset-bottom);
       padding-bottom: env(safe-area-inset-bottom);
   }
   ```
3. 自定义导航栏：通过 `uni.getMenuButtonBoundingClientRect()` 精确计算微信胶囊高度与间距，确保标题与胶囊居中对齐。

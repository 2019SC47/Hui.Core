# UniAppWork 开发进度

生产管理移动端（独立项目），从互联网 `UniApp` 复制工程壳而来。批次划分见 `docs/全线联动/02-各项目实施清单.md` §11（UW0–UW6）。

## 当前状态

UW0 工程隔离已完成：工程可独立构建运行（H5 + 微信小程序），不含任何互联网业务页面。等待 T01/T02 的生产身份种子与契约台账，再进入 UW1（System 与 Workflow）。

## UW0：工程独立（2026-10-03）

- [x] 复制 `UniApp` → `UniAppWork`（排除 node_modules / dist），包名 `hui-uniapp-work`，manifest 应用名 `HuiWork`，`mp-weixin.appid` 留空由本地填写（发布时必须与互联网 UniApp 用不同 AppID）。
- [x] H5 开发代理端口改 `5176`（互联网 UniApp 为 `5175`），`start.cmd`、README 同步。
- [x] 删除全部互联网业务页面与引用：Blog / Forum / Space / Video / Podcast / Mall / Social / Chat / Disk / Discover 推荐流 / Search / Notification / Me 聚合 / Profile / 注册页，共 74 个页面路由裁剪为 5 个。
- [x] 同步裁剪 API（保留 auth / user / storage / system / types）、utils（保留 request / token / storage / security / auth-guard / qr-login / navigate / format / ui / upload）、组件（state-block / state-icon / time-split / user-avatar）与 composables（use-paged-list）。
- [x] `config/index.ts` 的 `API_PATHS` 精简为认证 / 资料 / 上传 / 探活；移除 ChatHub 与注册入口；`App.vue` 移除互联网未读角标逻辑。
- [x] 重建路由与 TabBar：工作台（`pages/index/index`，新写）+ 我的（`pages/mine/mine`，新写）两个 Tab；登录页去掉注册入口、品牌文案改「Hui Work · 生产管理移动工作台」；404 兜底回工作台。
- [x] 工作台提供登录态卡片、Core 探活（`/health/live`）与后续批次入口占位；「我的」提供内部身份信息（账号 / 登录名 / 用户 ID / API 地址）与刷新 Token / 退出登录。
- [x] 视觉沿用与互联网 UniApp 共享的 `$hui-*` 令牌与扁平卡片风，产品导航与页面完全分离，未复制任何业务页面代码。

### 验证

- `npm run type-check`：页面代码 0 错误（仅剩与互联网 UniApp 相同的既有 `vite.config.ts` TS2591）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 DONE；小程序产物 `pages/` 仅剩 `index / login / mine / error` 四个目录。
- H5 dev（端口 5176）浏览器冒烟：工作台（登录态卡、探活、四宫格入口、UW1 提示）、我的（信息行 + 去登录）、登录页（无注册入口）均正常渲染；Core Host 未启动时探活正确显示「不可达」失败分支。

## 待办

- [ ] UW1：员工身份与组织上下文、待办 / 已办 / 我发起、审批动作、扫码拍照附件、生产通知落点（依赖 T01/T02 与 Core 最小员工接口）。
- [ ] 与互联网 UniApp 分别的 AppID / 真机发布证据（UW6 / AT12）。

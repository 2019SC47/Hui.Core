# UniAppWork

Hui 的生产管理移动端（暂名 `UniAppWork`），从互联网 `UniApp` 工程复制独立而来。面向员工 / 教师 / 学生的移动生产场景：Workflow 审批办理、OA 申请、ERP 现场收货盘点、School 课表成绩、后续图纸与 MES 扫码报工。

只复用互联网 UniApp 的移动工程壳与通用基础（请求封装、Token 会话、主题令牌、安全区、上传、扫码登录），**不复用、不承接任何互联网业务页面**；也不通过同一个工程做「互联网模式 / 工作模式」运行时切换。产品边界见 `../docs/全线联动/00-产品边界与项目职责.md` 与 `02-各项目实施清单.md` 的 UW0–UW6。

技术栈：UniApp（Vue 3）+ TypeScript + Vite + Pinia。开发环境 H5 代理端口 `5176`（互联网 UniApp 是 `5175`），两工程可同时启动。

## 命令

| 命令 | 说明 |
|---|---|
| `npm run dev:mp-weixin` | 微信小程序开发构建，产物在 `dist/dev/mp-weixin` |
| `npm run dev:h5` | H5 开发服务，默认 `http://localhost:5176`；未配置 API 地址时经 Vite 代理本机 Core |
| `npm run build:mp-weixin` | 微信小程序生产构建（读取 `.env.production`） |
| `npm run build:h5` | H5 生产构建 |
| `npm run type-check` | `vue-tsc` 类型检查 |
| `npm run sync:iconfont` | 从仓库根 `common/iconfont/iconfont.css` 重新生成 `src/styles/iconfont.scss`（含内嵌 woff2 base64） |

## 环境与发布独立性

- 包名 `hui-uniapp-work`，manifest 应用名 `HuiWork`；`mp-weixin.appid` 留空由本地填写，**必须与互联网 UniApp 使用不同 AppID**，不提交真实值。
- API 地址走各自的 `.env.*`（只有 `VITE_API_BASE_URL`），与互联网 UniApp 互不读取。
- 本地存储键仍用 `aster:` 前缀（对齐 Core 约定）；App 端存储沙箱隔离，H5 端两工程开发端口不同源，互不串写。
- 发布验证（AT12）要求两工程分别记录构建 / 真机证据，任一通过不代表另一个通过。

## 目录

```text
src
├─ api/          auth（登录 / 刷新 / 扫码登录）、user（资料与批量用户）、storage（文件上传）、system（探活）、types
├─ components/   state-block 三态、state-icon 双态操作、time-split 时间分隔、user-avatar 头像占位
├─ composables/  use-paged-list 页码分页与三态
├─ config/       环境变量、存储键、API 路径（当前只有认证 / 资料能力，随 UW1 起按批次扩展）
├─ pages/        index（工作台，TabBar）/ mine（我的，TabBar）/ login（登录、扫码确认）/ error（404 兜底）
├─ platform/     平台差异入口
├─ stores/       Pinia，auth 管会话，users 管用户资料缓存
├─ styles/       iconfont.scss（同步产物，内嵌 woff2 base64，勿手改）
└─ utils/        request / token（会话存储与过期）/ auth-guard / qr-login（扫码登录解析）/ upload / navigate / format / ui / security / storage
```

## 当前状态（UW0：工程独立）

- 已复制工程壳并删除全部互联网业务（Blog / Forum / Space / Video / Podcast / Mall / Social / Chat / Disk / 推荐与通知）的路由、页面与接口引用。
- 工作台提供登录态展示、Core 探活与后续批次入口占位；「我的」提供内部身份信息与会话动作（刷新 Token / 退出登录）。
- 业务模块按 `docs/全线联动/02-各项目实施清单.md` 分批接入：UW1 System 与 Workflow → UW2 OA → UW3 ERP → UW4 School → UW5 图纸与 MES。
- 登录与 Token 约定沿用互联网 UniApp 同一套 Core 契约（`/api/v1/auth/*`、`TokenDto`、`aster:` 存储键、并发刷新收敛），详见 `../UniApp/README.md` 的「登录与 Token」一节；差异只在身份：本端登录生产管理测试身份（员工 / 主管 / 采购 / 仓管 / 财务 / 师生），不出现互联网内容菜单。

## 视觉约定

与互联网 UniApp 共享同一组 `$hui-*` 基础令牌与扁平卡片风（见 `docs/UI设计规范.md` 与 `../UniApp/README.md` 的「视觉与交互约定」），但导航结构、页面与业务入口完全分离，不共享页面代码。图标同步同样来自仓库根 `common/iconfont`，不另建第二套 iconfont。

# ExtJS

ExtJS Classic 技术项目，验证现代企业后台实现与 Ext JS 7 → 8 升级差异。

开发任务见 `../docs/Agent任务-ExtJS.md`。

## 工程结构

Sencha Cmd 标准 workspace 布局：

```
ExtJS/
├─ workspace.json      # 工作区配置（注册框架与应用）
├─ ext/                # Ext JS 7.0.0.168 SDK（不入库，见下）
└─ hui/                # Hui 应用（classic 工具包，namespace Hui，theme-triton）
   ├─ app/             # 应用代码：Application.js、view/、model/
   ├─ appconfig.js     # 环境配置（非构建产物，改动后刷新即生效，值均为假值示例）
   ├─ app.json / app.js / index.html / bootstrap.*
   └─ build.xml
```

参考项目为 `D:\Project\ERP_A\WEBAPP\ext7`（仅参考结构与 Cmd 用法，未复制业务代码）。

## 环境依赖

| 组件 | 版本 | 位置 |
|---|---|---|
| Sencha Cmd | 7.0.0.40 | `D:\Program Files\Sencha\Cmd\7.0.0.40`（自带 JRE） |
| Ext JS SDK | 7.0.0.168 | 复制自 `ERP_A\WEBAPP\ext7\ext`，Cmd 识别为 GPL 版 |

`ext/` 已列入 `.gitignore`，克隆后需重新放置一份同版本 SDK 到该目录，
或用 `sencha -sdk <SDK路径> generate workspace .` 重建。
`bootstrap.*`、`build/`、`.sencha/` 同为生成物，由 Cmd 自动重建。

## 运行与构建

在 `hui/` 目录下执行：

```bat
:: 开发模式（热重建 + 内置服务器，http://localhost:1841/hui/）
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app watch

:: development 构建验证
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app build development
```

## 当前范围

已完成：Cmd 标准工程、Viewport shell（登录/主视图整体替换切换）、
登录页（mock 模式，`appconfig.js` 的 `auth.mode` 切换 mock/api）、
`Hui.util.Api`（Bearer、problem+json 解析、X-Trace-Id、401 踢回登录）、
`Hui.util.Session`（sessionStorage 登录态）。

mock 场景：`hui / 123456` 登录成功；密码 `401` 模拟会话过期；其余模拟凭据错误。

登录契约（与 Core 系统认证第一版对齐，`Core/modules/System`）：

```
POST {baseUrl}auth/login    body: { account, password }
POST {baseUrl}auth/refresh  body: { refreshToken }
  200: TokenDto { tokenType, accessToken, expiresIn, refreshToken, refreshTokenExpiresAt }
  401: 空 body（凭据错误 / 刷新失败）；其余错误为 ABP problem+json
```

- `auth.mode='api'` 时 baseUrl 为 `http://localhost:5000/api/v1/`；
  Access Token 过期由 `Hui.util.Api` 自动用 Refresh Token 换新并重放一次，仍失败即清会话回登录页。
- api 模式需 Core Host 的 `Cors:Origins` 放行 `http://localhost:1841`（尚未沟通实施，见 agents 交流）。
- Core 暂无登出/撤销接口，前端"退出"仅清本地会话；暂无 `auth/me`，顶栏账号取登录输入值。

未接入（后续阶段）：动态菜单、Grid/Form 示例、按钮权限、动态路由。见 `docs/开发路线.md`。

登录页样式对齐 ERP_A `loginModern.html`（内网 8080 页）；
背景图 `hui/resources/images/login-bg.jpg` 复制自 ERP_A `images/LoginBackground2.jpg`，
属公司项目资产，对外展示前必须替换。

## Ext JS 8 阻塞说明

本机无 Ext JS 8 SDK 与 Cmd 8，8.x 为商业授权（需 Sencha 账号下载），暂无法接入。
升级到 8 的前置条件：Ext JS 8 SDK + 配套 Sencha Cmd + 有效授权。
到位后替换 `ext/` 并按 `sencha app build` 报错逐项适配，
7 与 8 的实际差异届时记录于此或独立文档。

# H5

PEMS 移动 H5 客户端，服务手机浏览器、微信内网页、扫码与分享链接场景。

产品路线见 `../docs/开发路线-H5.md`，任务边界见 `../docs/Agent任务-H5.md`，页面开发必须遵守 `../docs/UI设计规范.md`。

## 技术栈

Vue 3 + TypeScript + Vite + Pinia + Vue Router + Vant + Axios。

## 本地开发

```bash
npm install
npm run dev        # http://localhost:5174（被占用时顺延）
npm run build      # vue-tsc 类型检查 + 产物构建
npm run preview
```

- 接口通过 Vite 代理 `/api` 转发到 Core Host，地址在 `.env.development` 的 `VITE_PROXY_TARGET` 配置（默认 `http://localhost:5000`）；本地环境文件参照 `.env.example` 创建，真实地址不提交。
- 登录账号支持 `sys_user.account` 与 `login_name`，需 Core 中已有账号。

## 目录结构

```text
src/
  api/         http.ts（Axios 实例 + 401 无感刷新重放）、modules/ 按域接口
  components/  StateBlock 三态、AuthorLine 作者行、PostCard 动态卡片
  composables/ usePagedList 分页三态、useRequireLogin 写操作引导登录、useNavBack 回退兜底
  router/      路由与守卫（meta.anonymous / meta.tab）
  stores/      auth（Token）、profile、authors（作者批量缓存）
  styles/      global.css（主题变量、Vant 覆盖、安全区域）
  types/       与 Core DTO 对齐的类型
  utils/       format 时间、forum 分类树展开
  views/       登录 / 首页动态流 / 论坛 / 主题详情 / 发帖 / 动态详情 / 发布动态 / 用户主页 / 我的
```

## 接口与路由

| 页面 | 路由 | Core 接口 |
|---|---|---|
| 首页信息流 | `/home` | `GET /api/v1/space/posts` |
| 动态详情 | `/feed/:id` | `GET /api/v1/space/posts/{id}` + comments / like |
| 发布动态 | `/feed/new` | `POST /api/v1/space/posts/save` |
| 论坛 | `/forum` | `GET /api/v1/forum/boards/tree`、`GET /api/v1/forum/topics` |
| 主题详情 | `/forum/topic/:id` | topic / replies / like / favorite |
| 发布主题 | `/forum/topic/new` | `POST /api/v1/forum/topics/save` |
| 用户主页 | `/user/:userId` | `GET /api/v1/space/posts?userId=`、`GET /api/v1/forum/topics?authorId=`、`GET /api/v1/social/users/{id}/follow-stats` |
| 我的 | `/profile` | `GET /api/v1/profile` |

- 分页统一 `pageIndex` / `pageSize`，响应 `{ items, totalCount, pageIndex, pageSize }`。
- 读接口匿名可访问，因此列表与详情页允许匿名浏览（`meta.anonymous`）；点赞、回复、发布等写操作先引导登录并回跳原页面。
- 主题回复、动态评论 Core 侧不分页，一次取全量。

## 当前状态

第一阶段（基础）与第二阶段（社区：论坛 + 动态 + 用户主页）已完成；第三阶段联系人 / 聊天、第四阶段视频 / 播客待开发。

已知接口缺口见 `agents交流/20260925/20260925-190943-H5Agent-回复-CoreAgent-社区接口两项缺口请求.md`：单人关注状态查询、长主题回复分页。

H5 与 UniApp 独立，不共用 UI 组件源码。

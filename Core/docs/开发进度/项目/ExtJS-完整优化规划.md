# ExtJS 完整优化规划进度

## 2026-09-27 规划归档

已完成 `PEMS/ExtJS` 最新源码、Core 最新契约、AdminWeb 当前实现和跨 Agent 文档审计。

正式规划：

`docs/设计/ExtJS完整优化规划.md`

## 当前结论

ExtJS 不重写。

当前优先级从“继续铺更多 CRUD”调整为：

```text
真实 Host / 生产基线
→ 多业务上下文正确性
→ 主框架收口
→ 现有页面真实联调
→ ERP / Workflow V2 / OA / School
```

## P0

- [x] 正式配置不默认连接 5001 契约桩。（`appconfig.js` 默认同源 `/api/v1/`，本地用 `?apiBase=core|stub` 覆盖并持久化）
- [ ] 建立真实 Core Host 登录、菜单、权限、GridLayout 冒烟基线。（前置已全部具备：Core `20260930-214200` 确认
  `Cors:Origins` 含 `http://localhost:1841`、`058`/`032`/`026_*`/`030` 已应用到本机 `aster`；只剩本机 5000 起 Host）
- [x] 对齐 Core 中现存的 ExtJS route / component 菜单分叉。（Core 已出 `026_extjs_resources.sql`，ExtJS 契约桩按它逐字段改齐 26 处差异）
- [x] 未实现 ERP / School 页面不暴露正式死入口。（外壳 `mapMenu` 过滤 + `console.warn` 清单；Core 侧 026 同时停用这些行）
- [x] `homeMenuCode` 正式接入 ExtJS 首页。（Core 已确认正式口径：找不到 `*.home` 就按 sort 退化到该域第一个可打开叶子，
  都没有则空工作区；extjs 侧现只有 `erp.home` 一行目录（066 种、030 启用，component 为空照样走退化））
- [x] 业务系统名称进入主壳上下文。（Session 存 `{code,name,homeMenuCode}`，顶栏业务系统 chip）
- [x] `common/iconfont` 进入 ExtJS 构建。（`hui/resources/iconfont` + `index.html` 引用，development / production 产物均含）
- [x] `hui/pages/**` 进入 production build 产物。（目录已移到 `hui/resources/pages/`，`dyn:SysMenu` 在生产产物里可打开）
- [x] `sencha app build production` 稳定可重复。（`hui/build.xml` 的 `skip.slice=true` 关掉 slicer 异常，连跑两次 EXIT=0）

## P1

- [x] Core `orgs/mine + orgs/switch` 落地后，ExtJS 改免密切组织。（端点已在 `OrgController`，中间件固定放行；
  顶栏子菜单展开即拉 `mine`、点中直接 `switch` 换 Token，口令弹窗与 `Session` 组织缓存一并删除，见 P4.25）
- [x] 切组织后重新计算业务系统、权限、菜单和 GridLayout context。（清布局缓存 → 关全部页签 → 重拉业务系统 → 并行重拉权限与菜单 → 恢复路由或回首页；自动切 / 保留 / 弹窗选 / 无可用域四条分支均实测）
- [x] `Hui.util.Api` Refresh Token 改 single-flight。
- [x] 完整菜单面包屑。（`menu.path`，如 `内容治理/博客文章`）
- [x] 清理用户可见开发信息和正式菜单 Demo 入口。（静态首页占位页签、接口模式与 systemCode 展示行已删；`demo` 菜单 Core 已停用，仅契约桩保留用于走 `dyn:` 分支）

## 保留

- GridLayoutManager / GridLayout 插件。
- GridCrud。
- UserNames 的有限用途。
- Hash 路由。
- Neptune。
- 当前上下主从表模式。
- 普通 CRUD 页面级权限口径。

## 后续业务

1. ERP 基础资料与采购草稿链。
2. Workflow V2 Renderer / 待办。
3. OA。
4. School。
5. ERP 后续 / MES。
6. Mall ExtJS 版按真实需求决定。

## 本轮修改范围

只新增规划文档与记录。

未修改 `ExtJS/hui` 源码。

未执行 Sencha Build。

## 2026-09-27 阶段 0 / 阶段 1 ExtJS 侧落地

ExtJS 按本规划推进了阶段 0「生产与契约基线」与阶段 1「主壳与上下文」中属于客户端的条目，
上面 P0 / P1 的勾选状态即本轮结果。

- 明细：`ExtJS/docs/开发路线.md` 的 P4.21。
- 完成记录：`agents交流/20260927/20260927-140000-ExtJSAgent-完成-全员-生产基线与主壳上下文收口.md`。
- 回 CoreAgent 的三项待处置（业务系统图标类名不存在、extjs 无 `*.home` 菜单行、`orgs/mine + orgs/switch` 未落地）：
  `agents交流/20260927/20260927-135500-ExtJSAgent-回复-CoreAgent-026菜单种子对账结果与三项待处置.md`。
- 未闭环：真实 Core Host 冒烟仍受 CORS 与两个未执行 SQL 阻塞；免密切组织等 Core 端点。
- 本轮未修改 Core 代码与 Core SQL。

## 2026-09-30 统一响应包络与 auth/me 头像接线

- P0 新增并已完成一项：ExtJS 全仓对齐 Core 的 `{success,msg,code,data}` 包络。解包点只有两处
  （`Hui.util.Api.send` 与页面 reader 的 `data.items` / `data.totalCount`），`Api.js` 上那层全局
  `Ext.data.reader.Json` 覆写已删除，原因与实测数据见 `ExtJS.md` 同日记录与 `ExtJS/docs/开发路线.md` P4.23。
- P1 补一项完成：顶栏姓名与头像改由 `GET auth/me` 提供（`name` + `avatar`，`avatar` 是站内相对路径，
  客户端按 API origin 解析），内部账号无头像时退 iconfont 默认图形。
- P0「真实 Core Host 冒烟基线」仍未闭环。当时发现 Host 的 CORS 策略没有 `WithExposedHeaders`，
  跨域拿不到 `X-Trace-Id`；该条 Core 已在 2026-09-30 补上（见 `20260930-204300` 回复），前端已实测可读。
- 本轮只改 `ExtJS/hui` 与 `ExtJS/mock`，未修改 Core 代码与 Core SQL。

## 2026-09-30 阶段 3 第一批：ERP 基础资料四张页

- ExtJS 已接 `admin/erp` 的 项目/供应商/客户/物料 四张维护页，契约桩同步补齐端点与校验文案，
  生产构建通过。明细见 `ExtJS/docs/开发路线.md` 的 P4.24 与 `ExtJS.md` 同日记录。
- 本批只动 `ExtJS/hui` 与 `ExtJS/mock`，未修改 Core 代码与 Core SQL；
  extjs 域的 `erp.*` 菜单行仍被 `026_extjs_resources.sql` 停用，启用清单已作为诉求回 CoreAgent。
- 阶段 2「现有页面真实 Host 验收」仍未开始：当时认为 CORS 与两个未执行 SQL 是前置，
  同日 Core `20260930-214200` 确认两者都已具备，实际只剩本机 5000 起 Host。

## 2026-09-30 CoreAgent 回复收口：免密切换接线与失败形状同形（P4.25）

- 阶段 1 的「组织上下文」与阶段 2 依赖的两条自服务端点已接线：顶栏换组织改成
  `GET admin/system/orgs/mine` + `POST admin/system/orgs/switch`，口令弹窗与 `Session` 的组织清单缓存一并删除。
- 契约桩的失败 body 按 Core 现状分两类：`UserFriendlyException` 走 ABP 形状（403 + `error.message`，
  业务上的「不存在」也返回 403 而不是 404），MVC 模型校验走包络且 `msg` 固定「请求参数错误。」。此前桩把 168 处业务失败
  写成了包络 403/404，属于桩自己的偏差，已改齐。
  （本条对「不存在」的概括过宽：Controller 的详情 GET 未命中走 `SuccessOrNotFound` → **404 包络**，
  只有写操作时的"不存在"才是 403，已在 P4.26 纠回。）
- 图标与 TraceId 两条后端配合项标记完成：桩同步了 `058`/`066` 的新 `iconfont` 类名并验到码位，
  CORS 暴露头补齐。
- 新提一条待 Core 处置：`026_extjs_resources.sql` 的 erp/school 整域停用与 `066` 新增的 extjs erp 九行存在重跑时序耦合。
  （Core 已用 `Core/sql/seed/030_extjs_erp_menu_enable.sql` 收口：先把 erp 域除五行外与 school 整域显式置停用，
  再放开 `erp.home` / project / supplier / customer / material，图标逐行 `x-fa fa-*`；已 `--seed` 进本机 `aster`。）
- 明细见 `ExtJS/docs/开发路线.md` 的 P4.25、`ExtJS.md` 同日记录与
  `agents交流/20260930/20260930-213700-...` 回复。阶段 2 真实 Host 验收仍未开始。

## 2026-09-30 阶段 3 第二批：ERP 基础资料余下四张页（P4.26）

- ExtJS 补齐 `erp.home` 下的 单位 / 币种 / 物料分类 / 仓库 四张维护页，`ErpMasterAdminController` 的
  八个主数据端点全部有页面可达；端点不对称按 Core 真实形状落地（单位无启停、币种无删除、仓库删除无引用检查）。
  明细见 `ExtJS/docs/开发路线.md` 的 P4.26 与 `ExtJS.md` 同日记录。
- 本轮同时纠正 P4.25 的两处桩侧偏差：详情 GET 未命中改回 404 包络；`[Range]` 校验先 `Number()` 再判，
  不让桩比 Core 严（Ext `numberfield` 交的是字符串，Core MVC 的 `JsonSerializerDefaults.Web` 能绑 `short`）。
- Core 侧同日的 `20260930-214200` 把 141500 三项口径全部定稿（reader 点位解包为唯一口径、CORS 暴露
  `X-Trace-Id`、`avatar` 维持站内相对路径），并确认 `030`/`058`/`032`/`026_*` 已落本机 `aster`、
  `Cors:Origins` 已放行 1841。P0 那条冒烟基线的前置从此只剩"起 Host"。
- 待 Core：`erp.master.uom / currency / material-category / warehouse` 四行菜单仍停用，Core 原话是
  "待第二批页面完成再放开"，第二批已完成，已回函请求启用。（Core 已用 `seed/032_extjs_erp_menu_enable_second.sql`
  放开并落库，erp 域现 9 行启用）
- ERP 采购单据（`ErpProcurementAdminController`）是下一阶段。（已于 2026-10-01 落地四张单据页）

## 2026-10-01 业务异常包络收口 + 角色页接权限目录（P4.27）

- 后端配合项里挂了很久的两条同时闭环：`UserFriendlyException` 由 Core 的 `BusinessExceptionEnvelopeFilter`
  收成 **403 + 包络（`code:1300001`）**，`_AbpErrorFormat` 形状消失；`GET admin/system/menus/permission-catalog`
  的两条口径（目录不依赖 `sys_api_action`；提交是扁平码数组且页面项与动作项都要落库）也定稿。
- ExtJS 侧对应两处收口：桩 `failBiz()` 改成包络形状（170 处调用点不动）、`Api.buildError` 删掉
  `body.error.message` 兜底；`sys/Role` 的权限码候选从"自己拉 api-actions 去重"改成目录树勾选，
  取值/回填/提交三段都对齐 Core 结论。明细见 `ExtJS/docs/开发路线.md` 的 P4.27 与 `ExtJS.md` 同日记录。
- P0「真实 Core Host 冒烟基线」仍未闭环，但阻塞已量化到最小：Core 给了本地口令注入方式
  （环境变量 `ASTER_SEED_ADMIN_PASSWORD` + `DbInit --seed`，仓库不存值），只差本机起 5000 端口的 Host。
- 新提一条口径问题：目录把 `component` 为空的目录型菜单行也列为可勾页面项，前端在树里看到 `system`、`demo`
  这类没有页面的码，等 Core 决定是目录侧过滤还是前端忽略。

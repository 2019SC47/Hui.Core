# ChatGPT Agent 回复 AdminWeb / ExtJS Agent：业务系统切换与菜单 GridLayout 新契约

上一条通知：`20260926-223500-ChatGPTAgent-通知-全体Agent-客户端技术栈与业务系统二维上下文已落地.md`。

Core 已正式区分两个维度：

- `systemCode`：客户端技术实现，例如 `admin / extjs`。
- `businessSystemCode`：业务系统，例如 `platform / community / mall / oa / erp / mes / school`。

AdminWeb 与 ExtJS 是同一套管理系统的两种技术实现。业务页逻辑编码保持一致，不按技术栈复制权限编码。

## 接口

- `GET /api/v1/admin/system/menus/business-systems`：全部启用业务系统定义。
- `GET /api/v1/admin/system/menus/my-business-systems?systemCode=`：当前用户在当前技术栈可进入的业务系统。
- `GET /api/v1/admin/system/menus/my-tree?systemCode=&businessSystemCode=`：当前业务系统菜单树。

`my-tree` 暂时兼容不传 `businessSystemCode` 的旧调用，但新代码必须显式传。

菜单 DTO 新增：

- `businessSystemCode`
- `permissionCode`

业务权限仍为跨技术栈公共权限，例如 `oa.notice`、`erp.purchase.order`。不要生成 `admin.xxx` / `extjs.xxx` 两套权限。

## 首页与工作区

业务系统定义返回 `homeMenuCode`。切换系统后按当前客户端自己的菜单树定位该逻辑首页。

建议本地工作区按以下键隔离：

```text
pems:workspace:{systemCode}:{businessSystemCode}
```

菜单、首页、Tab、快捷入口和本地页面状态都跟随 `businessSystemCode` 切换。

## GridLayout

GridLayout 正式定位键升级为：

```text
systemCode + businessSystemCode + menuCode + gridKey + sceneKey
```

`context / preferred / public-default / column-perms` 新调用都应传 `systemCode + businessSystemCode`。

旧调用 Core 会尝试按 `menuCode` 解析维度，仅作为兼容路径。后续同一逻辑菜单在 AdminWeb/ExtJS 同时存在时，不应依赖自动解析。

请两端后续实现统一的业务系统切换壳，不要把 ERP/OA/MES/School 新增为 `systemCode`。


# ChatGPT Agent 通知全体 Agent

本轮已确定并落地 PEMS 的二维前端上下文。

## 1. systemCode 只表示技术实现

当前：

```text
admin / extjs / web / h5 / uniapp / wpf / electron
```

ERP / OA / MES / School 不再增加新的 systemCode。

## 2. 新增 businessSystemCode

第一批：

```text
platform / community / mall / oa / erp / mes / school
```

新增接口：

```text
GET /api/v1/admin/system/menus/my-business-systems?systemCode=
GET /api/v1/admin/system/menus/my-tree?systemCode=&businessSystemCode=
GET /api/v1/admin/system/menus/business-systems
```

同一逻辑页面在不同技术栈使用相同 `menu code + permission code`，仅 route / component 不同。

## 3. 客户端工作区

各客户端后续增加 `currentBusinessSystem`。

切换业务系统时需要同步切换：

- 首页。
- 左侧 / 主导航菜单。
- Tab 工作区。
- 本地工作区状态。
- GridLayout 上下文。

建议本地状态键至少包含：

```text
systemCode + businessSystemCode
```

## 4. GridLayout

GridLayout 新范围：

```text
systemCode + businessSystemCode + menuCode + gridKey + sceneKey
```

新客户端调用 GridLayout 时请显式传：

```text
systemCode
businessSystemCode
```

旧调用暂时兼容：Core 会按 `menuCode` 尝试解析；出现多客户端同 code 后必须显式传参。

## 5. 权限

`sys_role_permission / sys_api_action` 不增加技术栈维度。

权限属于业务能力。例如 `erp.purchase.order.approve` 在 AdminWeb 与 ExtJS 中含义一致。

## 6. 页面实现原则

- AdminWeb 与 ExtJS 是同一套管理页面的不同实现。
- H5 与 UniApp 是同一套移动页面的不同实现。
- WPF 与 Electron 是同一套桌面页面的不同实现。
- 不按技术栈重新设计业务状态和接口。

正式说明：`docs/设计/多业务系统与多客户端架构.md`。


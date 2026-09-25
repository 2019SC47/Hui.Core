# AdminWeb · System 接口对接

当前用于管理后台第一批基础页面：用户、组织、角色、字典。

基础地址统一：

```text
/api/v1/admin/system
```

除登录、刷新 Token 外，本页接口都需要：

```http
Authorization: Bearer <accessToken>
```

当前基础 CRUD 先使用 `[Authorize]`。后续接口动作同步完成后，再逐步切换到 `[PermissionAuthorize]`。

## 1. 用户

### 列表

```http
GET /api/v1/admin/system/users?pageIndex=1&pageSize=20&keyword=&state=
```

返回：

```json
{
  "items": [],
  "totalCount": 0,
  "pageIndex": 1,
  "pageSize": 20
}
```

列表主要字段：`id / account / loginName / name / nickname / state / avatar / lastLoginAt / remark`。

### 详情

```http
GET /api/v1/admin/system/users/{id}
```

详情额外返回：

```json
{
  "roleIds": [],
  "orgs": [
    {
      "orgId": "uuid",
      "isPrimary": true
    }
  ]
}
```

### 新增 / 修改

```http
POST /api/v1/admin/system/users/save
```

新增时 `id` 不传，修改时传 `id`。

```json
{
  "id": null,
  "account": "U000001",
  "loginName": "admin",
  "password": "初始密码",
  "state": 1,
  "name": "管理员",
  "nickname": "Admin",
  "nameEn": null,
  "avatar": null,
  "gender": null,
  "birthday": null,
  "bio": null,
  "language": "zh-CN",
  "remark": null,
  "roleIds": [],
  "orgs": []
}
```

新增用户必须传密码。修改时密码为空表示不修改密码。

保存成功直接返回用户 UUID。

### 删除

```http
DELETE /api/v1/admin/system/users/{id}
```

用户、用户资料、角色关系、组织关系、附加账号、Refresh Token 一起物理删除。

## 2. 组织

### 查询组织树数据

```http
GET /api/v1/admin/system/orgs
```

接口返回平铺列表，前端按 `parentId` 自己组树。

字段：

```text
id
parentId
code
name
type
sort
enabled
remark
```

### 保存

```http
POST /api/v1/admin/system/orgs/save
```

```json
{
  "id": null,
  "parentId": null,
  "code": "TECH",
  "name": "技术部",
  "type": "Department",
  "sort": 10,
  "enabled": true,
  "remark": null
}
```

### 删除

```http
DELETE /api/v1/admin/system/orgs/{id}
```

存在子组织或关联用户时不允许删除。

## 3. 角色

### 角色列表

```http
GET /api/v1/admin/system/roles
```

返回每个角色时直接带：

```text
fixedRoleIds
permCodes
```

后台编辑角色不需要再额外请求关系表。

### 固定角色列表

```http
GET /api/v1/admin/system/roles/fixed
```

固定角色由后端代码定义，后台只负责把系统角色绑定到固定角色，不新增固定角色。

### 保存

```http
POST /api/v1/admin/system/roles/save
```

```json
{
  "id": null,
  "code": "PURCHASE_USER",
  "name": "采购用户",
  "description": null,
  "enabled": true,
  "fixedRoleIds": [],
  "permCodes": [
    "purchase.view",
    "purchase.export"
  ]
}
```

保存时后端会整体覆盖固定角色关系和权限编码。

### 删除

```http
DELETE /api/v1/admin/system/roles/{id}
```

仍有关联用户时不允许删除。

## 4. 字典

### 字典类型

```http
GET /api/v1/admin/system/dicts/types
POST /api/v1/admin/system/dicts/type/save
DELETE /api/v1/admin/system/dicts/type/{id}
```

保存示例：

```json
{
  "id": null,
  "code": "USER_GENDER",
  "name": "性别",
  "description": null,
  "sort": 10,
  "enabled": true
}
```

### 字典项

```http
GET /api/v1/admin/system/dicts/items?typeId={typeId}
POST /api/v1/admin/system/dicts/item/save
DELETE /api/v1/admin/system/dicts/item/{id}
```

保存示例：

```json
{
  "id": null,
  "typeId": "uuid",
  "key": "1",
  "value": "男",
  "description": null,
  "sort": 10,
  "enabled": true
}
```

字典类型下还有字典项时不允许删除类型。

## 5. 前端建议

- User 页面：左侧/弹窗选择组织，角色用多选即可，不要前端再维护关系保存接口。
- Org 页面：接口返回平铺数据，前端 Tree 转换即可。
- Role 页面：系统角色和固定角色分开显示；固定角色只选，不允许新增。
- Dict 页面：左侧类型、右侧字典项即可。
- `Guid` 全部按字符串处理。

## 6. 菜单按系统维护

菜单不是全平台共用一棵树。当前系统编码：

```text
admin   管理端
extjs   ExtJS
h5      H5
uniapp  UniApp
```

系统列表：

```http
GET /api/v1/admin/system/menus/systems
```

指定系统平铺菜单：

```http
GET /api/v1/admin/system/menus?systemCode=admin
```

指定系统完整菜单树，供后台维护：

```http
GET /api/v1/admin/system/menus/tree?systemCode=admin
```

当前登录用户可见菜单树：

```http
GET /api/v1/admin/system/menus/my-tree?systemCode=admin
```

保存菜单必须传 `systemCode`：

```json
{
  "id": null,
  "parentId": null,
  "systemCode": "admin",
  "code": "system.user",
  "name": "用户管理",
  "route": "/system/user",
  "component": "system/user/index",
  "icon": "user",
  "sort": 10,
  "visible": true,
  "enabled": true
}
```

菜单编码只要求在同一 `systemCode` 内唯一。父菜单必须和子菜单属于同一系统。

管理后台菜单维护页面建议左侧先选择系统，再加载该系统菜单树；不要把 Admin / ExtJS / H5 / UniApp 混在一棵树里。

## 6. 菜单与权限资源

菜单：

```http
GET    /api/v1/admin/system/menus
POST   /api/v1/admin/system/menus/save
DELETE /api/v1/admin/system/menus/{id}
```

菜单按钮：

```http
GET    /api/v1/admin/system/menus/{menuId}/buttons
POST   /api/v1/admin/system/menus/buttons/save
DELETE /api/v1/admin/system/menus/buttons/{id}
```

功能动作：

```http
GET    /api/v1/admin/system/menus/actions?menuId={menuId}
POST   /api/v1/admin/system/menus/actions/save
DELETE /api/v1/admin/system/menus/actions/{id}
```

菜单、按钮、功能动作的 `code` 直接作为动态权限编码，前端不要再维护第二套权限名称。

建议菜单权限页面：左侧菜单树，右侧显示当前菜单基本信息、按钮、功能动作。不要拆成大量卡片或多个跳转页面。

## 7. API 动作

API 动作由后端启动时自动扫描同步，AdminWeb 不负责新增。

```http
GET  /api/v1/admin/system/api-actions
POST /api/v1/admin/system/api-actions/save
```

保存示例：

```json
{
  "id": "uuid",
  "name": "修改用户",
  "permissionCode": "system.user.edit",
  "enabled": true
}
```

`controller / action / httpMethod / url / authType / roleCode` 来自后端扫描，只读展示。

自动同步按 `HTTP Method + 路由模板` 唯一识别接口。再次扫描会更新 Controller、Action、认证方式等代码元数据，但保留后台已经配置的 `permissionCode`。

API 动作页面以表格为主，只允许维护名称、权限编码和启用状态。

## 8. UI 强制要求

System 页面必须遵守 `docs/UI设计规范.md`。

- 用户管理：表格 + 筛选 + 编辑弹窗/抽屉；角色和组织在一次保存中维护。
- 组织管理：树形表格或左右树结构，不做组织卡片墙。
- 角色管理：角色列表 + 固定角色 + 权限编码配置，尽量在同一工作区完成。
- 字典管理：左侧类型、右侧字典项双栏。
- 菜单权限：菜单树 + 右侧配置。
- API 动作：高信息密度表格。

仅套用 Element Plus 默认 Demo 样式、不处理 Loading / Empty / Error / 无权限状态，不视为完成。
- `DELETE` 成功返回 HTTP `204`，不要依赖 `{ success: true }`。
- 业务错误直接读取后端 ABP / ProblemDetails 错误信息，不再判断旧系统的 `success/msg`。


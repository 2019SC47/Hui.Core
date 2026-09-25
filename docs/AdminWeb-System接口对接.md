# AdminWeb · System 接口对接

当前用于管理后台第一批基础页面：用户、组织、角色、字典。

基础地址统一：

```text
/api/v1/system
```

除登录、刷新 Token 外，本页接口都需要：

```http
Authorization: Bearer <accessToken>
```

当前基础 CRUD 先使用 `[Authorize]`。后续接口动作同步完成后，再逐步切换到 `[PermissionAuthorize]`。

## 1. 用户

### 列表

```http
GET /api/v1/system/users?pageIndex=1&pageSize=20&keyword=&state=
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
GET /api/v1/system/users/{id}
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
POST /api/v1/system/users/save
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
DELETE /api/v1/system/users/{id}
```

用户、用户资料、角色关系、组织关系、附加账号、Refresh Token 一起物理删除。

## 2. 组织

### 查询组织树数据

```http
GET /api/v1/system/orgs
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
POST /api/v1/system/orgs/save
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
DELETE /api/v1/system/orgs/{id}
```

存在子组织或关联用户时不允许删除。

## 3. 角色

### 角色列表

```http
GET /api/v1/system/roles
```

返回每个角色时直接带：

```text
fixedRoleIds
permCodes
```

后台编辑角色不需要再额外请求关系表。

### 固定角色列表

```http
GET /api/v1/system/roles/fixed
```

固定角色由后端代码定义，后台只负责把系统角色绑定到固定角色，不新增固定角色。

### 保存

```http
POST /api/v1/system/roles/save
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
DELETE /api/v1/system/roles/{id}
```

仍有关联用户时不允许删除。

## 4. 字典

### 字典类型

```http
GET /api/v1/system/dicts/types
POST /api/v1/system/dicts/type/save
DELETE /api/v1/system/dicts/type/{id}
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
GET /api/v1/system/dicts/items?typeId={typeId}
POST /api/v1/system/dicts/item/save
DELETE /api/v1/system/dicts/item/{id}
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
- `DELETE` 成功返回 HTTP `204`，不要依赖 `{ success: true }`。
- 业务错误直接读取后端 ABP / ProblemDetails 错误信息，不再判断旧系统的 `success/msg`。


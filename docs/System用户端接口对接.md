# System 用户端接口对接

面向：Web / H5 / UniApp / WPF / Electron。

管理端接口仍使用 `/api/v1/admin/system/...`，本文件只说明用户端公开能力。

## 0. 注册

公共外部平台统一使用：

```http
POST /api/v1/auth/register
```

请求：

```json
{
  "loginName": "user001",
  "password": "123456",
  "nickname": "昵称"
}
```

规则：

- `loginName` 长度 3-64。
- 密码长度 6-128。
- 登录名全局唯一。
- 注册成功直接返回 `TokenDto`，无需再登录一次。
- `sys_user.account` 由后端生成稳定内部账号编码，前端不要自己填写。

适用：Web / H5 / UniApp / WPF / Electron。

AdminWeb / ExtJS7 不使用公共注册接口，后续走内部员工认证。

## 1. 登录返回用户标识

```http
POST /api/v1/auth/login
POST /api/v1/auth/refresh
```

`TokenDto` 已增加：

```json
{
  "userId": "uuid",
  "tokenType": "Bearer",
  "accessToken": "...",
  "expiresIn": 1800,
  "refreshToken": "...",
  "refreshTokenExpiresAt": "..."
}
```

前端不需要再解析 JWT `sub` 获取当前用户 ID。

## 2. 批量获取用户简要信息

匿名可访问：

```http
GET /api/v1/users/batch?ids={id1},{id2},{id3}
```

最多处理 200 个有效 ID。

返回：

```json
[
  {
    "id": "uuid",
    "account": "user001",
    "nickname": "昵称",
    "avatar": "/files/avatar.jpg"
  }
]
```

适用于博客、论坛、动态、评论等列表批量补作者昵称和头像。

不要对每个作者循环调用单用户接口。

## 3. 当前用户资料

需要 Bearer Token。

```http
GET /api/v1/profile
```

返回：

```json
{
  "userId": "uuid",
  "account": "user001",
  "loginName": "user001",
  "name": "姓名",
  "nickname": "昵称",
  "avatar": "/files/avatar.jpg",
  "gender": 1,
  "birthday": "2001-01-01T00:00:00Z",
  "bio": "个人签名",
  "language": "zh-CN"
}
```

修改：

```http
PUT /api/v1/profile
```

请求：

```json
{
  "name": "姓名",
  "nickname": "昵称",
  "avatar": "/files/avatar.jpg",
  "gender": 1,
  "birthday": "2001-01-01T00:00:00Z",
  "bio": "个人签名",
  "language": "zh-CN"
}
```

成功返回 `204`。

头像目前只保存 URL。真正文件上传由 Storage 模块提供。


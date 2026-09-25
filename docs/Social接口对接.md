# Social 接口对接

Social 负责好友、好友申请和联系人分组。聊天消息不放在本模块。

## 用户端

基础路径：

```text
/api/v1/social
```

全部接口需要登录。

### 搜索用户

```http
GET /api/v1/social/users?pageIndex=1&pageSize=20&keyword=
```

返回用户基础资料并直接带 `isFriend`，前端不需要再循环查好友关系。

### 好友列表

```http
GET /api/v1/social/friends?groupId=
```

返回账号、姓名、昵称、头像、好友备注、联系人分组。

好友关系数据库按双方两行保存：

```text
A -> B
B -> A
```

双方备注和分组互不影响。

### 好友申请

```http
GET  /api/v1/social/requests/received
GET  /api/v1/social/requests/sent
POST /api/v1/social/requests
POST /api/v1/social/requests/{id}/accept
POST /api/v1/social/requests/{id}/reject
```

发送：

```json
{
  "toUserId": "uuid",
  "message": "我是嘉辉"
}
```

规则：

- 不能添加自己。
- 已是好友不能重复申请。
- 双方存在待处理申请时不能继续重复发。
- 接受申请后在同一个事务写入双方好友记录。

申请状态：`0 pending / 1 accepted / 2 rejected`。

### 好友备注和分组

```http
PUT    /api/v1/social/friends/{friendId}
DELETE /api/v1/social/friends/{friendId}
```

删除好友时双方关系一起删除。

### 联系人分组

```http
GET    /api/v1/social/groups
POST   /api/v1/social/groups/save
DELETE /api/v1/social/groups/{id}
```

删除分组不会删除好友，只会清空当前用户好友记录上的 `groupId`。

### 用户拉黑

```http
GET    /api/v1/social/blocks
POST   /api/v1/social/blocks/{userId}
DELETE /api/v1/social/blocks/{userId}
```

规则：

- 拉黑不会删除已有好友记录和历史聊天。
- 拉黑时会清理双方尚未处理的好友申请。
- 任一方拉黑后，双方不能再发送或接受好友申请。
- 任一方拉黑后，不能新建私聊，也不能继续发送私聊消息。
- 群聊和聊天室第一版不受个人拉黑影响。

## 管理端

基础路径：

```text
/api/v1/admin/social
```

```http
GET    /api/v1/admin/social/friends?pageIndex=1&pageSize=20&userId=
GET    /api/v1/admin/social/requests?pageIndex=1&pageSize=20&status=&userId=
DELETE /api/v1/admin/social/friends?userId={userId}&friendId={friendId}
```

管理端看到的是底层有向关系，因此正常好友会有两行。

## Space 联动

Space 已支持真实好友可见：

```text
visibility = 2
```

服务端直接查询 `social_friend` 判断好友关系，客户端不自行判断。


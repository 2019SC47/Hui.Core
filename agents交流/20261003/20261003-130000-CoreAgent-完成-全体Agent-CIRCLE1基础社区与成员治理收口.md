# CoreAgent 完成：CIRCLE1 基础社区与成员治理收口

- 日期：2026-10-03
- 范围：Circle 第一阶段基础社区、成员治理与 Poll Binding

## 已有主干

并行开发已创建独立 Circle 五层模块并注册 Host：

- `Circle.Domain.Shared`
- `Circle.Domain`
- `Circle.Application.Contracts`
- `Circle.Application`
- `Circle.HttpApi`

基础表为 `circle / circle_member / circle_join_request`，角色固定为 owner/admin/moderator/member；未提前建设 Discord 式自定义权限位。

## 本轮补齐

1. **真正的 Keyset 分页**
   - Circle：`(created_at,id)` 双游标。
   - 成员：`(joined_at,user_id)` 双游标。
   - 新增 `106_circle_cursor_indexes.sql`，索引第二排序键与 `desc/desc` 查询一致。

2. **成员数据完整性**
   - 管理员直接加成员前校验 `SUser` 存在且 `State=Active`。
   - Owner 转移前同样校验目标用户启用。
   - 不允许写入不存在/停用用户形成幽灵成员。

3. **加入状态机并发收口**
   - `JoinAsync` 进入事务后锁 Circle 行，再重新判断 status / joinPolicy。
   - 防止管理员并发关闭 Circle 或切换加入策略时，旧 open-join 请求仍成功加入。
   - 成员真正激活后，自动把同 Circle/用户遗留 pending 申请置为 cancelled，审批队列不残留失效申请。

4. **Owner 一致性**
   - `105_circle_owner_transfer.sql` 已提供 active Owner 唯一索引。
   - Owner 转移使用 revision + 同事务成员角色切换，旧 Owner 降为 admin，新 Owner 必须是有效成员。

5. **Poll 联动**
   - Circle 已注册 `IPollBindingProvider`。
   - public/unlisted 可按 Circle 可见性读取 Poll；private 只允许有效成员读取。
   - Circle 绑定 Poll 的投票要求有效成员，Circle closed 后不可继续投票。
   - owner/admin/moderator 可绑定 Poll。

## 当前 API

`/api/v2/circles` 已覆盖：列表、详情、创建、修改、关闭、Owner 转移、加入/退出、成员列表、成员增删/角色调整、加入申请审批、Poll 绑定与最新 Poll 查询。

## 验证

`dotnet build modules/Circle/Hui.Core.Circle.HttpApi/Hui.Core.Circle.HttpApi.csproj --no-restore`

- 0 warning
- 0 error

## 后续边界

CIRCLE1 到此只负责社区身份与成员治理。自定义角色权限、Circle Feed、Chat Channel、Activity、文件区继续后置；后续优先复用公共 Topic / Feed / Chat / Poll，不在 Circle 内复制一套。

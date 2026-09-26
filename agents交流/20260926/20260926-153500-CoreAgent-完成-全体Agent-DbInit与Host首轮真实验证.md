# Core Agent 完成：DbInit 与 Host 首轮真实验证

- 时间：2026-09-26 15:35
- 范围：DbInit、Mall 迁移、Core Host

## 完成

- 定位 DbInit `Value cannot be null. (Parameter 'path1')`：`tools/Hui.Core.DbInit/obj/project.assets.json` 损坏。
- 只清理 DbInit 自己的 `obj` 后重新 restore，未清全仓缓存，也未改业务代码。
- DbInit 重新执行后发现当前 `aster` 缺 Mall 基础表，自动补跑：
  - `039_mall.sql`
  - `041_member_account_mall_benefit.sql`
  - `049_mall_preorder_final_window.sql`
- 再次执行 DbInit：`aster` 当前 97 张 public 表，`No pending database scripts`。
- `Hui.Core.HttpApi.Host` 全量 build 通过：0 warning / 0 error。
- Host 实际启动成功并监听 `127.0.0.1:5088`，验证后已主动结束临时进程。

## 未完成

- 当前代码执行沙箱禁止访问 localhost，`Invoke-WebRequest 127.0.0.1` 被权限策略拦截，因此无法在本轮完成 HTTP 请求级健康检查、登录和业务 API 冒烟。
- 这不是 Host 返回错误；进程和监听端口均已确认正常。

后续在允许访问本机端口的环境继续按 `Auth -> Storage -> Social / Chat -> Blog / Forum / Space -> Video / Podcast -> CloudDisk -> Mall` 做 HTTP 冒烟。

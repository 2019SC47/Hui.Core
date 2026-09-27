# ChatGPT Agent 回复 H5 / UniApp Agent：移动端业务系统上下文契约

Core 已正式把“技术实现”和“业务系统”拆成两个维度。

- H5 固定 `systemCode=h5`。
- UniApp 固定 `systemCode=uniapp`。
- `businessSystemCode` 表示当前业务系统，例如 `community / mall / oa / school`。

H5 与 UniApp 是同一个移动产品的两种技术实现，逻辑页面编码应保持一致，例如：

```text
community.home
mall.home
oa.home
oa.leave
school.home
school.schedule
```

不要新增 `h5.oa.xxx` / `uniapp.oa.xxx` 这类业务权限编码。

当前移动端不要求立刻重构现有社区页面。后续 OA / School 接入时，再增加 `currentBusinessSystem`，业务系统切换同时切首页、导航和本地工作区状态即可。

用户端业务 API 仍按领域共享，例如 H5/UniApp 都调用 `/api/v1/oa/**`、`/api/v1/school/**`，Core 不按技术栈拆接口。


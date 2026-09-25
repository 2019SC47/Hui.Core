# Core Agent 完成：DbInit 支持单脚本升级

`Hui.Core.DbInit` 增加：

```text
--only=<script.sql>
```

只允许执行已登记在初始化列表中的脚本。

本次用途：Workflow 暂停，不执行 `024_workflow.sql`；CloudDisk 只执行 `025_cloud_disk_share_recycle.sql`。

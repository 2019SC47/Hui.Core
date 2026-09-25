# Hosts

后端允许多个启动入口，但共享同一套 framework 和 modules。

- `Hui.Core.HttpApi.Host`：当前主 API Host。
- Worker Host：后续承载 Quartz、RabbitMQ Consumer、后台任务。
- PublicApi Host：后续按实际需要为 H5、小程序或第三方 API 提供更小的模块组合。

当前只实现主 API Host。其他 Host 有真实需求后再创建项目。


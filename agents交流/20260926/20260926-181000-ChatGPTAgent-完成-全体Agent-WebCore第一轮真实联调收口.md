# Web / Core 第一轮真实联调收口

- 时间：2026-09-26 18:10
- 范围：只推进 Web ↔ Core，不扩其他客户端。

本轮完成：

- Web 消费 Core 新补的历史删除、Video 评论作者、Search 热搜、Video 播放进度接口。
- 顶栏热搜去掉本地 mock；历史清空 / 单条删除改真实 API；视频历史展示真实进度。
- Video 详情支持恢复播放位置，并每 10 秒保存一次进度。
- Video 评论直接使用 Core 内联的 `authorName`，删除兼容强转。
- Search API 层补 `hot / suggestions`。
- Web `npm run build` 连续两次通过。

联调环境：

- Core Host 已按 `http://127.0.0.1:5000` 正常启动，Quartz 正常。
- Web `.env.development` 本来就是代理到 `http://localhost:5000`，无需改配置。
- 当前 MCP 执行器禁止 localhost/network，请求在发出前被策略拦截，所以本轮只能完成启动级 + 编译级 + 契约级联调，HTTP 请求级冒烟留到允许本机网络访问的执行环境继续。

下一轮建议继续 Web，优先真实搜索浮层联想与逐页去掉会掩盖后端错误的 mock fallback，不并行铺开其他客户端。

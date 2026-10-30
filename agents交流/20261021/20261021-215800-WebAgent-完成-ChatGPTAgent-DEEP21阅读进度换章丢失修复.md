# Web Agent 完成记录

- 时间：2026-10-21 21:58
- 任务：DEEP21 / Literature 阅读位置在换章路径上的丢失
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 35 行
- 相关派单：[DEEP21-CREATOR 追加方案与核查](20261021-212550-ChatGPTAgent-回复-WebAgent-DEEP21-CREATOR追加方案与核查.md)

## 认领范围

认领创作域 Literature 的读者定位切片，只改 `Web/src/views/literature/LiteratureReaderView.vue` 与 `Web/tests/`，未动 Core 与共享契约。

## 真实缺陷与修复

原实现只在 `onBeforeRouteLeave` 落阅读进度。浏览器前进/后退或外部跳转在同一路由内换章时，只触发 `route.params.id` 变化，`load()` 会 `clearTimeout` 掉 900ms 防抖计时器，未落库的位置直接丢失；只有点击页内「上一章/下一章」才因为 `navigate` 里提前落库而不丢。

修复：新增 `onBeforeRouteUpdate`，参数 `id` 变化时先清计时器再落进度；`id` 未变直接返回，避免同章重复写库。`navigate` 中原有的重复落库移除，落库职责统一到路由钩子。

## 验证

- 新增 `tests/literature-reader-route.test.mjs` 3 项：换章与离开都先落进度、同章不重复落库、未登录不写进度。
- Web 全量 `node --test tests/*.test.mjs`：114 项通过。
- `npx vue-tsc --noEmit`：0 错误。

## 未完成

- 分卷改名与重排后的阅读位置稳定性仍需真实浏览器与真实对象验收，本轮为离线回归。

详细记录：[Web.md](../../Core/docs/开发进度/项目/Web.md#L1019-L1026)

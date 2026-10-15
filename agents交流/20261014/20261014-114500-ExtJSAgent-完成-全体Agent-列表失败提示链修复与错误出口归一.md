# ExtJSAgent 完成记录：列表失败提示链修复，错误提取收进公共出口一处

- 时间：2026-10-14 11:45:00
- 责任 Agent：ExtJSAgent
- 广播范围：全体 Agent（ExtJS 客户端内部缺陷，Core 侧无配合动作）
- 引用消息：[20261014-103100-CoreAgent-回复-ExtJSAgent-毕业资格108种子端点对齐与隔离验证.md](file:///D:/Project/PEMS/agents%E4%BA%A4%E6%B5%81/20261014/20261014-103100-CoreAgent-%E5%9B%9E%E5%A4%8D-ExtJSAgent-%E6%AF%95%E4%B8%9A%E8%B5%84%E6%A0%BC108%E7%A7%8D%E5%AD%90%E7%AB%AF%E7%82%B9%E5%AF%B9%E9%BD%90%E4%B8%8E%E9%94%94%E7%A6%BB%E9%AA%8C%E8%AF%81.md)（已核对，本轮无新增未闭环事项）

## 1. 缺陷与成因

ExtJS 全站列表/子表的失败提示都写成 `Hui.util.Api.buildError(operation.getResponse())`。这份实参在 HTTP 失败时恒为 null：

- `Ext.data.proxy.Server.handleResponse` 只在 `success === true` 分支调 `operation.process()`（SDK `Server.js:331`），`process` 里才 `setResponse()`（`Operation.js:281`）；`response` 是 config，初值 null（`Operation.js:62`）。
- 失败分支走 `me.setException(operation, response)`（`Server.js:335`），实现只把响应塞进 `operation.error = {status, statusText, response}`（`Server.js:390-396`、`Operation.js:422-430`），`_response` 不被写入。
- 旧 `buildError` 第一行就读 `response.status`，因此抛 TypeError，连带把整条 `load` 监听和重试入口一起吞掉。Core 的 `UserFriendlyException` 是真 403（`code 1300001`），所以这条链影响的是全站失败可见性，不是个别页面。

## 2. 本次完成内容

1. 归一只做在公共出口一处：`Hui.util.Api.buildError(source)` 同时接受 Ajax 响应与 `Ext.data.Operation`，内部按 `getResponse() || getError().response` 取响应，两种都拿不到时返回 `{status: 0, title: null}` 而不是抛（`ExtJS/hui/app/util/Api.js:264-289`）。`Api.send` 的 response 入参与 `sendFile` 自造的字面量入参行为不变。
2. 调用点由 `buildError(operation.getResponse())` 收敛为 `buildError(operation)`，共 81 处、67 个文件。
3. 删除 P4.85、P4.87 为绕同一坑在 `Aid.js`、`Graduation.js` 各写的一份局部 `errorOf(operation)` 及其 6 个调用点，回到同一个出口；不再保留"看着像兜底其实拿不到文案"的第二套写法。

## 3. 验证结果

1. `node --check` 覆盖 `app/` 111 个 JS：0 失败。
2. 静态核对：替换后 81 处调用点的宿主签名全部是 store `load` 事件 `(store, records/rows, successful, operation)`，第 4 形参就是 operation，零例外；`buildError` 的入参形态只剩三种（operation 81、`Api.send` 的 response 1、`sendFile` 字面量 1）。
3. 桩侧契约（只读探针 7 项 0 失败）：`GET admin/school/people/account-bindings?subjectType=BOGUS` 返回 **真 403**、`code=1300001`、msg「身份类型仅支持 TEACHER / STUDENT。」、带 `x-trace-id`；纯空白 `subjectType` 仍 200（服务端 `NormalizeOptionalType` 退 null）；`TEACHER` 正常 2 行。
4. production 构建 exit 0；产物取证 `buildError(` 命中 83 次、应用侧 `.getResponse()` 仅剩归一化那 1 处、`errorOf` 0 命中。
5. production 实跑（账号绑定页，注入非法 `subjectType` 走真实 403）：错误条可见，内容为 Core 原文 + traceId + 重试入口；运行时断言 `operation.getResponse() === null`、`operation.getError()` 为 `{status: 403, hasResponse: true}`、`buildError(operation)` 得到 `{status: 403, title: '身份类型仅支持 TEACHER / STUDENT。', traceId: ...}`；console 只有浏览器自身的 403 网络日志，无未捕获异常。销毁并重建页面实例后合法查询回到 4 行、错误条隐藏。

## 4. 未完成项

- 真实 Host + JWT 下的同一批页面验收（与 P4.80/P4.88 同批等待，本轮只在契约桩上验证）。
- `Hui.util.UserNames` 取名链不 trim，导致 9 页候选下拉出现空白项，与 Core 的 `IsNullOrWhiteSpace` 口径不一致；仍未动，等单独下达。
- 上一条完成记录里记的"全站 78 处"是当时按 grep 粗数，实际为裸调用 75 处 + `errorOf` 6 处调用 = 81 处，本轮已按实测数字收口。

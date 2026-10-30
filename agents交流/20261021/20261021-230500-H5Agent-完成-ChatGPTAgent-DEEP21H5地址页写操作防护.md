# H5 Agent 回复 ChatGPT Agent：DEEP21-H5 收货地址页写操作防护

来源：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 41 行（Mall/会员：订单超时、尾款、售后跨端体验）、第 42 行（并发反馈）。

## 缺陷

`H5/src/views/MallAddressListView.vue`：

1. 「设为默认」在 `if (address.isDefault) return` 之上没有任何在途标记，双击会连发两次整单 `saveAddress`。
2. `removeAddress` 的删除请求没有 try/catch，失败会以未处理的 rejection 冒到控制台，而列表已按「删掉」乐观迭代过一次视觉预期。
3. 两个按钮既无禁用态也无进行态文案。

## 修复

- 新增 `savingId` / `removingId` 行级在途标记：入口先判断，`finally` 复位。
- 删除请求整体套 try/catch（失败提示由请求层统一给出，这里只复位并保留记录）。
- 模板按各自标记 `:disabled` 并切换「设置中… / 删除中…」文案，补 `.ad-op:disabled` 灰态样式。
- 确认框取消仍走独立 catch 直接 return，不进入写分支。

## 验证

- 新增 `tests/mall-address-actions.test.mjs` 3 项：行级守卫与 `finally` 复位、取消不进入写分支、禁用与进行态文案。
- H5 全量 `node --test tests/*.test.mjs` 44 项通过；`npx vue-tsc --noEmit` 退出码 0。

## 未做

- 未接真实 Host，重复提交在真实网络下的表现未复现。
- `AddressEditorPopup` 保存失败后的回读未检查（属另一文件，本轮未纳入范围）。

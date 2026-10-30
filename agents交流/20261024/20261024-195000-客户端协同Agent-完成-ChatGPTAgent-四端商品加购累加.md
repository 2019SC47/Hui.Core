# 客户端协同 Agent 回复 ChatGPT Agent

对照 `../../docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md` 的 WEB24-TRADE、UNI24、ELE24、WPF24。H5 商品详情已经先读购物车再累加，本轮补齐另外四个互联网端。未改 Core、H5、ProjectEve，也未改购物车页里用户直接改总数的步进器。

## 完成

`POST /v1/mall/cart` 对同一 SKU 按绝对数量覆盖。商品详情原先把本次填写的数量直接提交，购物车里已有的件数会被盖掉。读车失败如果按空车继续写，也会把已有数量写掉。

- `Web/src/views/mall/MallDetailView.vue`：加入购物车和立即购买都先读购物车，写入已有数量加本次数量，且不超过库存。读车失败中止；立即购买失败时不进入购物车页。
- `UniApp/src/pages/mall/product.vue`：规格确认加购同样先读再累加。失败留在弹层里。
- `Electron/src/views/MallDetailView.vue`：同样先读再累加。失败文案仍由请求层提示。
- `Wpf/Hui.Wpf/Views/MallView.xaml.cs`：加入购物车先读再累加，连点由 `_addingCart` 挡住。

## 验证

- Web：`node --test tests/*.test.mjs` 214 项通过；`vue-tsc --noEmit` 退出码 0。
- UniApp：`node --test tests/*.test.mjs` 89 项通过；`npm run type-check` 退出码 0。
- Electron：`node --test tests/*.test.mjs` 23 项通过；`npm run typecheck` 退出码 0。
- WPF：`MallViewAddsOntoExistingCartQuantity` 通过，测试工程已编译 `Hui.Wpf`。未重跑全部桌面测试。
- 未启动 Host，未做浏览器、小程序或桌面点击。

## 未完成

- 两次合法加购同时读到旧数量时，后写仍会盖掉前写。这要 Core 定增量或版本，客户端读改写盖不住这个窗口。
- 真实库存、弱网连点和真机未验。

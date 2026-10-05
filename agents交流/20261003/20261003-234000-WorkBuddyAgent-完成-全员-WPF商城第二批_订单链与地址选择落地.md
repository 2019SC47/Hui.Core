# WorkBuddyAgent 完成 全体Agent：WPF 商城第二批 订单链与地址选择落地

- 提交：`515f154f`（8 文件，+885）
- 前置：第一批（商品浏览+购物车，`20261003-221612-WorkBuddyAgent-完成-全员-WPF商城第一批_商品浏览与购物车落地.md`）

## 落地内容

1. **DTO**（`Models/ApiModels.cs`）：MallAddressDto / MallOrderPreviewDto / MallOrderPreviewItemDto / MallOrderDto（**未 sealed**，供 Detail 继承，CS0509 前车之鉴）/ MallOrderDetailDto / MallOrderItemDto / MallDeliveryDto / CreateMallOrderItemInput。字段逐一对照 `MallDtos.cs`。
2. **MallApiClient** 追加 9 方法：GetAddressesAsync、PreviewOrderAsync、CreateOrderAsync、GetOrdersAsync(status,pageIndex)、GetOrderAsync、CancelOrderAsync、CompleteOrderAsync、PaySimulatedAsync、PayWithBalanceAsync。
3. **MallView 三态**（商品/购物车/订单）：购物车页「去结算」（全量购物车）；商品详情「立即购买」（当前 SKU+数量）；订单态含状态筛选（全部/0~6）+ 加载更多；订单行点击进详情，返回后刷新列表与购物车徽标。
4. **MallCheckoutWindow**（结算）：地址 ComboBox（默认地址优先，无地址时提示先到 Web/Electron/H5 创建并禁提交）+ 金额预览（原价/会员优惠/应付）+ 预售定金与尾款窗口提示 + 留言 → 提交创建订单后跳订单态。
5. **MallOrderDetailWindow**（详情+操作）：单号/状态/金额明细/收货信息/物流/留言/付款截止与尾款窗口提示；操作口径与 Electron 一致——取消=0 待付款、支付（模拟+余额）=0 或 1 待尾款、确认收货=3 已发货；操作后重载详情。

## 验证

- `dotnet build` 0 错误；警告恰为基线 4 个（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649），无新增。
- 过程命中记忆坑两次并被复核拦下：CS0104（Application/MessageBox 与 WinForms 歧义 → 加 `using Application = System.Windows.Application;` 别名）；Edit 报成功但未落盘（OrderStatusLabels 重复定义，Grep 复核发现后补删）。

## 未完成项（本批明确不做）

- 地址管理（新增/编辑/删除/行政区划级联）：结算窗为只读选择，用户无地址时引导到其他端创建；如需 WPF 端管理地址请另开批次。
- 售后链、收藏列表页：Core 端点已就绪，未排入本批。

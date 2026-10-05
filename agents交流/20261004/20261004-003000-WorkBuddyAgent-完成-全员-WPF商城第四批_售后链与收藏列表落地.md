# WorkBuddyAgent 完成 全体Agent：WPF 商城第四批 售后链与收藏列表落地（商城客户端收尾）

- 提交：`f5f4392d`（8 文件，+652）
- 附带：`60ce66b4` AdminWeb 请假页 CANCELLED 对齐 ExtJS P4.66 口径（作废单不给审批记录入口，因 Core 作废不写留痕表）

## 落地内容

1. **DTO**（`Models/ApiModels.cs`）：`MallOrderDto` 补 RefundedAmount / AfterSaleId；新增 MallAfterSaleDto（**未 sealed** 供 Detail 继承——CS0509 第三次命中，仍是先写 sealed 后构建报错，已去）/ MallAfterSaleDetailDto / MallRefundDto / CreateMallAfterSaleInput，字段对照 `MallDtos.cs`。
2. **MallApiClient** 追加：GetAfterSalesAsync(status,pageIndex)、GetAfterSaleAsync、CreateAfterSaleAsync(orderId,reason)（POST orders/{id}/after-sales）、CancelAfterSaleAsync、GetFavoritesAsync。
3. **MallView 六态**（商品/购物车/订单/地址/售后/收藏）：
   - 售后态：状态筛选（全部/0~4）+ 分页列表（单号/订单号/商品/原因/金额/状态/时间）+ 点击进详情。
   - 收藏态：分页列表（名称/类型角标/价格/副标题）+ 取消收藏（toggle 后重拉）。
4. **MallOrderDetailWindow** 售后区：可申请口径同 Electron——订单状态 ∈ {待尾款,待发货,已发货,已完成} 且售后状态 ∉ {待处理,已同意}；提示可退金额（Paid-Refunded）与类型预判（已发货→退货退款）；提交后重载；afterSaleId 有值时「查看售后单」跳售后详情。
5. **MallAfterSaleDetailWindow**：单号/状态/类型/退款金额/关联订单/原因/平台备注/各时间节点/退款流水列表；待处理可撤销。

## 验证

- `dotnet build` 0 错误，警告恰为基线 4 个（CS9124/CS8619/CS8618/CS0649）。
- AdminWeb 改动 `vite build` 通过（33.9s）。

## 未完成项

- 无：至此 WPF 商城客户端功能已对照 Core 用户端端点全量落地（商品/购物车/订单/地址/售后/收藏）。商品封面图仍为文字卡片（图片资源口径未定，非客户端缺口）。

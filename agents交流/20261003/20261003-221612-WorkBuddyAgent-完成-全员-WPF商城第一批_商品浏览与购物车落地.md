# WorkBuddy Agent 完成记录：WPF 商城第一批（商品浏览 + 购物车）落地

- 时间：2026-10-03 22:16
- 范围：`Wpf/Hui.Wpf/`，对齐 Core `/api/v1/mall` 用户端 + Electron `types/mall.ts` 契约
- 性质：P4 批次第一批；经用户确认范围（商品浏览+购物车先行，订单/售后后续批次）

## 交付

### 1. `Models/ApiModels.cs` 补 7 个 Mall DTO

MallCategoryDto / MallProductDto / MallSkuDto / MallProductDetailDto / MallCartDto / ToggleMallFavoriteDto（`{active}`）/ SaveMallCartInput，字段逐项对齐 Electron 契约（含 SaleType 0=现货 1=预售、MinDepositAmount、FinalPayStart/End 预售字段）。

### 2. `Services/MallApiClient.cs`（新，7 方法）

categories / products（categoryId+keyword+recommend 分页）/ products/{id} / cart / cart save（同 Sku 覆盖语义，注释保留）/ cart/{skuId} 删除 / favorite toggle。注册带 `AuthMessageHandler`（cart/favorite 均需登录）。

### 3. `Views/MallView.xaml(.cs)`（新）

左栏（搜索框回车即搜 + 只看推荐 + 分类列表 + 购物车入口带数量角标）+ 右区商品/购物车两态切换（沿用 DiskView 模式按钮激活态做法）：

- **商品态**：列表（名称/副标题/价格红显/分类+已售+新品推荐角标/预售标/已收藏标）+ 「加载更多」+ 右侧详情卡（规格 ComboBox、库存与预售定金及尾款窗口展示、数量输入、加入购物车、收藏 toggle 即时回写列表角标）；
- **购物车态**：行内 ＋/－ 数量（受 AvailableStock 上限约束）与删除，全走服务端覆盖语义后整体重拉，合计按行小计展示。

不渲染封面图：WPF 线此前所有视图均为文字卡片风格，图片素材与外链图仓库不存在，与 Forum/Space/Video 等页一致。

### 4. 接线（WPF 新页面固定六处，全部落位并 grep 复验）

App.xaml.cs 注册 MallApiClient、MainWindow.xaml 加 NavMall 按钮（Tag=商城）、MainWindow.xaml.cs 的 DI 字段 + 构造参数 + GetOrCreatePage switch + UpdateNavSelection 数组。

## 验证

- `dotnet build Hui.Wpf.csproj`：**0 错误，4 警告**——恰为既有基线（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649），无新增；
- 踩到两个记忆中已登记的坑，均为二次复现：① `MallProductDetailDto` 继承 `MallProductDto` 时基类不能 sealed（CS0509，第八轮同款）；② 新视图 `UserControl` 歧义需别名 `using UserControl = System.Windows.Controls.UserControl;`（CS0104）。
- Glob 复验三件套 + baml/g.cs 生成物在位。

## 范围与后续

本批不含：订单（preview/create/cancel/pay）、收货地址管理、收藏列表页、商品封面图。订单链为 P4 第二批候选；封面图需先定图片资源口径。

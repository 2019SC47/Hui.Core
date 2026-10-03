using System.ComponentModel;
using System.Windows;
using System.Windows.Controls;
using Application = System.Windows.Application;
using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public partial class MallView : UserControl
{
    private readonly MallApiClient _mall;
    private Guid? _categoryId;
    private string? _keyword;
    private int _pageIndex;
    private bool _hasMore;
    private MallProductDetailDto? _detail;
    private MallSkuDto? _selectedSku;
    private bool _loading;
    private bool _suppressDetail;
    private string _mode = "products";
    private short? _orderStatusFilter;
    private int _orderPageIndex;
    private bool _hasMoreOrders;
    private short? _afterSaleStatusFilter;
    private int _afterSalePageIndex;
    private bool _hasMoreAfterSales;
    private int _favoritePageIndex;
    private bool _hasMoreFavorites;

    /// <summary>对齐 Core MallOrderStatuses：0 待付款 1 待尾款 2 待发货 3 已发货 4 已完成 5 已取消 6 已退款</summary>
    private static readonly Dictionary<short, string> OrderStatusLabels = new()
    {
        [0] = "待付款", [1] = "待尾款", [2] = "待发货", [3] = "已发货", [4] = "已完成", [5] = "已取消", [6] = "已退款"
    };

    public MallView(MallApiClient mall)
    {
        _mall = mall;
        InitializeComponent();
        ModeProducts.Content = "商品";
        ModeCart.Content = "购物车";
        ModeOrders.Content = "订单";
        ModeAddresses.Content = "地址";
        ModeAfterSales.Content = "售后";
        ModeFavorites.Content = "收藏";
        Loaded += async (_, _) => await InitializeAsync();
    }

    private async Task InitializeAsync()
    {
        if (CategoryList.Items.Count > 0 || _loading) return;
        _loading = true;
        try
        {
            var categories = await _mall.GetCategoriesAsync();
            CategoryList.ItemsSource = categories;
            if (CategoryList.Items.Count > 0)
            {
                CategoryList.SelectedIndex = 0;
            }
            else
            {
                await LoadProductsAsync(reset: true);
            }
            await RefreshCartBadgeAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private sealed class MallProductRow : INotifyPropertyChanged
    {
        public MallProductRow(MallProductDto source) => Source = source;

        public MallProductDto Source { get; }
        public string Name => Source.Name;
        public string SubtitleText => string.IsNullOrWhiteSpace(Source.Subtitle) ? Source.CategoryName : Source.Subtitle!;
        public string SaleTypeText => Source.SaleType == 1 ? "预售" : string.Empty;
        public string PriceText => "¥" + Source.MinPrice.ToString("0.##");
        public string MetaText
        {
            get
            {
                var text = $"{Source.CategoryName} · 已售 {Source.SoldCount}";
                if (Source.IsNew) text += " · 新品";
                if (Source.IsRecommend) text += " · 推荐";
                return text;
            }
        }
        public string FavoriteText => Source.Favorited ? "已收藏" : string.Empty;

        public event PropertyChangedEventHandler? PropertyChanged;

        public void RefreshFavorite() => PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(FavoriteText)));
    }

    private sealed class MallCartRow
    {
        public MallCartRow(MallCartDto source) => Source = source;

        public MallCartDto Source { get; }
        public Guid SkuId => Source.SkuId;
        public string TitleText => $"{Source.ProductName}（{Source.SkuName}）";
        public string PriceText => "¥" + Source.Price.ToString("0.##") + " × " + Source.Quantity;
        public string QuantityText => Source.Quantity.ToString();
        public string SubtotalText => "小计 ¥" + (Source.Price * Source.Quantity).ToString("0.##");
    }

    private async void Filter_Changed(object sender, RoutedEventArgs e) => await LoadProductsSafeAsync();

    private async void KeywordBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter) await LoadProductsSafeAsync();
    }

    private async void Search_Click(object sender, RoutedEventArgs e) => await LoadProductsSafeAsync();

    private async void CategoryList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (CategoryList.SelectedItem is null) return;
        await LoadProductsSafeAsync();
    }

    private async Task LoadProductsSafeAsync()
    {
        if (!IsLoaded) return;
        _keyword = string.IsNullOrWhiteSpace(KeywordBox.Text) ? null : KeywordBox.Text.Trim();
        _categoryId = CategoryList.SelectedItem is MallCategoryDto category ? category.Id : null;
        await LoadProductsAsync(reset: true);
    }

    private async Task LoadProductsAsync(bool reset)
    {
        if (_loading) return;
        _loading = true;
        try
        {
            if (reset)
            {
                _pageIndex = 1;
                _suppressDetail = true;
                ProductList.ItemsSource = null;
                _suppressDetail = false;
                ShowDetail(null);
            }
            var recommend = RecommendOnly.IsChecked == true ? true : (bool?)null;
            var page = await _mall.GetProductsAsync(_categoryId, _keyword, recommend, _pageIndex);
            var rows = page.Items.Select(item => new MallProductRow(item)).ToList();
            if (reset)
            {
                ProductList.ItemsSource = rows;
            }
            else if (ProductList.ItemsSource is List<MallProductRow> existing)
            {
                existing.AddRange(rows);
                ProductList.Items.Refresh();
            }
            _hasMore = page.Items.Count > 0 && ProductList.Items.Count < page.TotalCount;
            _pageIndex++;
            MoreButton.Visibility = _hasMore ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void More_Click(object sender, RoutedEventArgs e) => await LoadProductsAsync(reset: false);

    private async void Refresh_Click(object sender, RoutedEventArgs e)
    {
        if (_mode == "cart")
        {
            await LoadCartAsync();
        }
        else if (_mode == "orders")
        {
            await LoadOrdersAsync(reset: true);
        }
        else if (_mode == "addresses")
        {
            await LoadAddressesAsync();
        }
        else if (_mode == "aftersales")
        {
            await LoadAfterSalesAsync(reset: true);
        }
        else if (_mode == "favorites")
        {
            await LoadFavoritesAsync(reset: true);
        }
        else
        {
            await LoadProductsSafeAsync();
        }
    }

    private async void ProductList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_suppressDetail) return;
        if (ProductList.SelectedItem is not MallProductRow row)
        {
            ShowDetail(null);
            return;
        }
        _loading = true;
        try
        {
            var detail = await _mall.GetProductAsync(row.Source.Id);
            ShowDetail(detail);
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private void ShowDetail(MallProductDetailDto? detail)
    {
        _detail = detail;
        _selectedSku = null;
        if (detail is null)
        {
            DetailPanel.Visibility = Visibility.Collapsed;
            DetailPlaceholder.Visibility = Visibility.Visible;
            return;
        }
        DetailPanel.Visibility = Visibility.Visible;
        DetailPlaceholder.Visibility = Visibility.Collapsed;
        DetailName.Text = detail.Name;
        DetailSubtitle.Text = detail.Subtitle ?? detail.CategoryName;
        SkuSelector.ItemsSource = detail.Skus;
        if (detail.Skus.Count > 0)
        {
            SkuSelector.SelectedIndex = 0;
        }
        else
        {
            SkuStockText.Text = "暂无可购规格";
            DetailPrice.Text = "¥" + detail.MinPrice.ToString("0.##");
        }
        FavoriteButton.Content = detail.Favorited ? "取消收藏" : "收藏";
    }

    private void SkuSelector_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        _selectedSku = SkuSelector.SelectedItem as MallSkuDto;
        if (_selectedSku is null || _detail is null) return;
        var text = $"库存 {_selectedSku.AvailableStock} · 已售 {_selectedSku.SoldCount}";
        if (_detail.SaleType == 1 && _selectedSku.DepositAmount.HasValue)
        {
            text += $" · 预售定金 ¥{_selectedSku.DepositAmount.Value:0.##}";
            if (_selectedSku.FinalPayStart.HasValue && _selectedSku.FinalPayEnd.HasValue)
            {
                text += $" · 尾款 {_selectedSku.FinalPayStart:MM-dd}~{_selectedSku.FinalPayEnd:MM-dd}";
            }
        }
        SkuStockText.Text = text;
        DetailPrice.Text = "¥" + _selectedSku.Price.ToString("0.##")
            + (_selectedSku.MemberPrice < _selectedSku.Price ? $"（会员 ¥{_selectedSku.MemberPrice:0.##}）" : string.Empty);
    }

    private async void AddCart_Click(object sender, RoutedEventArgs e)
    {
        if (_selectedSku is null)
        {
            StatusText.Text = "请先选择规格";
            return;
        }
        if (!TryReadQuantity(out var quantity)) return;
        try
        {
            await _mall.SaveCartAsync(_selectedSku.Id, quantity);
            StatusText.Text = "已加入购物车";
            await RefreshCartBadgeAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private bool TryReadQuantity(out int quantity)
    {
        quantity = 1;
        if (!int.TryParse(QuantityBox.Text.Trim(), out var parsed) || parsed < 1)
        {
            StatusText.Text = "数量至少为 1";
            return false;
        }
        quantity = Math.Min(parsed, 999);
        return true;
    }

    private async void Favorite_Click(object sender, RoutedEventArgs e)
    {
        if (_detail is null) return;
        try
        {
            var result = await _mall.ToggleFavoriteAsync(_detail.Id);
            _detail.Favorited = result.Active;
            FavoriteButton.Content = result.Active ? "取消收藏" : "收藏";
            if (ProductList.SelectedItem is MallProductRow row && row.Source.Id == _detail.Id)
            {
                row.Source.Favorited = result.Active;
                row.RefreshFavorite();
            }
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void ModeProducts_Click(object sender, RoutedEventArgs e) => UpdateModeUi("products");

    private async void ModeCart_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi("cart");
        await LoadCartAsync();
    }

    private async void ModeOrders_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi("orders");
        await LoadOrdersAsync(reset: true);
    }

    private async void ModeAddresses_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi("addresses");
        await LoadAddressesAsync();
    }

    private async void ModeAfterSales_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi("aftersales");
        await LoadAfterSalesAsync(reset: true);
    }

    private async void ModeFavorites_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi("favorites");
        await LoadFavoritesAsync(reset: true);
    }

    private async void ToggleCart_Click(object sender, RoutedEventArgs e)
    {
        UpdateModeUi(_mode == "cart" ? "products" : "cart");
        if (_mode == "cart") await LoadCartAsync();
    }

    private void UpdateModeUi(string mode)
    {
        _mode = mode;
        ModeProducts.Style = mode == "products" ? null : (Style)FindResource("SecondaryButtonStyle");
        ModeCart.Style = mode == "cart" ? null : (Style)FindResource("SecondaryButtonStyle");
        ModeOrders.Style = mode == "orders" ? null : (Style)FindResource("SecondaryButtonStyle");
        ModeAddresses.Style = mode == "addresses" ? null : (Style)FindResource("SecondaryButtonStyle");
        ModeAfterSales.Style = mode == "aftersales" ? null : (Style)FindResource("SecondaryButtonStyle");
        ModeFavorites.Style = mode == "favorites" ? null : (Style)FindResource("SecondaryButtonStyle");
        ProductsPanel.Visibility = mode == "products" ? Visibility.Visible : Visibility.Collapsed;
        CartPanel.Visibility = mode == "cart" ? Visibility.Visible : Visibility.Collapsed;
        OrdersPanel.Visibility = mode == "orders" ? Visibility.Visible : Visibility.Collapsed;
        AddressesPanel.Visibility = mode == "addresses" ? Visibility.Visible : Visibility.Collapsed;
        AfterSalesPanel.Visibility = mode == "aftersales" ? Visibility.Visible : Visibility.Collapsed;
        FavoritesPanel.Visibility = mode == "favorites" ? Visibility.Visible : Visibility.Collapsed;
        if (mode == "products") StatusText.Text = string.Empty;
    }

    private async Task RefreshCartBadgeAsync()
    {
        try
        {
            var cart = await _mall.GetCartAsync();
            CartToggle.Content = cart.Count == 0 ? "购物车" : $"购物车（{cart.Count}）";
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async Task LoadCartAsync()
    {
        if (_loading) return;
        _loading = true;
        try
        {
            var cart = await _mall.GetCartAsync();
            CartList.ItemsSource = cart.Select(item => new MallCartRow(item)).ToList();
            CartEmptyHint.Visibility = cart.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            CartToggle.Content = cart.Count == 0 ? "购物车" : $"购物车（{cart.Count}）";
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void CartMinus_Click(object sender, RoutedEventArgs e)
    {
        if (sender is FrameworkElement { DataContext: MallCartRow row } && row.Source.Quantity > 1)
        {
            await UpdateCartQuantityAsync(row, row.Source.Quantity - 1);
        }
    }

    private async void CartPlus_Click(object sender, RoutedEventArgs e)
    {
        if (sender is FrameworkElement { DataContext: MallCartRow row } && row.Source.Quantity < row.Source.AvailableStock)
        {
            await UpdateCartQuantityAsync(row, row.Source.Quantity + 1);
        }
    }

    private async Task UpdateCartQuantityAsync(MallCartRow row, int quantity)
    {
        try
        {
            await _mall.SaveCartAsync(row.SkuId, quantity);
            await LoadCartAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void CartRemove_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not FrameworkElement { DataContext: MallCartRow row }) return;
        try
        {
            await _mall.RemoveCartAsync(row.SkuId);
            await LoadCartAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private sealed class MallOrderRow
    {
        public MallOrderRow(MallOrderDto source) => Source = source;

        public MallOrderDto Source { get; }
        public Guid Id => Source.Id;
        public string TitleText => $"订单 {Source.OrderNo}";
        public string StatusText => OrderStatusLabels.GetValueOrDefault(Source.OrderStatus, $"状态 {Source.OrderStatus}");
        public string AmountText => "应付 ¥" + Source.PayableAmount.ToString("0.##");
        public string ItemsText
        {
            get
            {
                var first = Source.Items.FirstOrDefault();
                if (first is null) return string.Empty;
                var text = $"{first.ProductName}（{first.SkuName}） × {first.Quantity}";
                if (Source.Items.Count > 1) text += $" 等 {Source.Items.Count} 件";
                return text;
            }
        }
        public string TimeText => "下单时间 " + Source.CreatedAt.ToString("yyyy-MM-dd HH:mm");
    }

    private async void OrderStatusFilter_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        _orderStatusFilter = OrderStatusFilter.SelectedItem is ComboBoxItem { Tag: string tag } && tag.Length > 0
            ? short.Parse(tag) : null;
        await LoadOrdersAsync(reset: true);
    }

    private async Task LoadOrdersAsync(bool reset)
    {
        if (_loading || !IsLoaded) return;
        _loading = true;
        try
        {
            if (reset)
            {
                _orderPageIndex = 1;
                OrderList.ItemsSource = null;
                OrdersEmptyHint.Visibility = Visibility.Collapsed;
            }
            var page = await _mall.GetOrdersAsync(_orderStatusFilter, _orderPageIndex);
            var rows = page.Items.Select(item => new MallOrderRow(item)).ToList();
            if (reset)
            {
                OrderList.ItemsSource = rows;
            }
            else if (OrderList.ItemsSource is List<MallOrderRow> existing)
            {
                existing.AddRange(rows);
                OrderList.Items.Refresh();
            }
            _hasMoreOrders = page.Items.Count > 0 && OrderList.Items.Count < page.TotalCount;
            _orderPageIndex++;
            OrdersMoreButton.Visibility = _hasMoreOrders ? Visibility.Visible : Visibility.Collapsed;
            if (OrderList.Items.Count == 0) OrdersEmptyHint.Visibility = Visibility.Visible;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void OrdersMore_Click(object sender, RoutedEventArgs e) => await LoadOrdersAsync(reset: false);

    private async void OrderList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (OrderList.SelectedItem is not MallOrderRow row) return;
        OrderList.SelectedIndex = -1;
        var window = new MallOrderDetailWindow(_mall, row.Id)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        window.ShowDialog();
        // 详情内可能取消/支付/收货，回来刷新列表与购物车徽标
        await LoadOrdersAsync(reset: true);
        await RefreshCartBadgeAsync();
    }

    private async void Checkout_Click(object sender, RoutedEventArgs e)
    {
        if (_loading) return;
        List<MallCartDto> cart;
        try
        {
            cart = await _mall.GetCartAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
            return;
        }
        if (cart.Count == 0)
        {
            StatusText.Text = "购物车是空的";
            return;
        }
        await OpenCheckoutAsync(cart.Select(item => new CreateMallOrderItemInput { SkuId = item.SkuId, Quantity = item.Quantity }).ToList());
    }

    private async void BuyNow_Click(object sender, RoutedEventArgs e)
    {
        if (_selectedSku is null)
        {
            StatusText.Text = "请先选择规格";
            return;
        }
        if (!TryReadQuantity(out var quantity)) return;
        await OpenCheckoutAsync([new CreateMallOrderItemInput { SkuId = _selectedSku.Id, Quantity = quantity }]);
    }

    private async Task OpenCheckoutAsync(List<CreateMallOrderItemInput> items)
    {
        var window = new MallCheckoutWindow(_mall, items)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        if (window.ShowDialog() == true)
        {
            StatusText.Text = "下单成功，可在「订单」页查看进度";
            UpdateModeUi("orders");
            await LoadOrdersAsync(reset: true);
            await RefreshCartBadgeAsync();
            await LoadCartAsync();
        }
    }

    private sealed class MallAddressRow
    {
        public MallAddressRow(MallAddressDto source) => Source = source;

        public MallAddressDto Source { get; }
        public string ReceiverName => Source.ReceiverName;
        public string Phone => Source.Phone;
        public string DefaultMark => Source.IsDefault ? "（默认）" : string.Empty;
        public string FullAddress
        {
            get
            {
                var region = $"{Source.Country}{Source.Province}{Source.City}{Source.District}";
                return region + Source.Detail;
            }
        }
    }

    private async Task LoadAddressesAsync()
    {
        if (_loading || !IsLoaded) return;
        _loading = true;
        try
        {
            var addresses = await _mall.GetAddressesAsync();
            AddressList.ItemsSource = addresses.Select(item => new MallAddressRow(item)).ToList();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void AddressAdd_Click(object sender, RoutedEventArgs e) => await OpenAddressEditorAsync(null);

    private async void AddressEdit_Click(object sender, RoutedEventArgs e)
    {
        if (sender is FrameworkElement { DataContext: MallAddressRow row })
        {
            await OpenAddressEditorAsync(row.Source);
        }
    }

    private async Task OpenAddressEditorAsync(MallAddressDto? existing)
    {
        var window = new MallAddressEditWindow(_mall, existing)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        if (window.ShowDialog() == true)
        {
            StatusText.Text = existing is null ? "地址已新增" : "地址已保存";
            await LoadAddressesAsync();
        }
    }

    private async void AddressDefault_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not FrameworkElement { DataContext: MallAddressRow row } || row.Source.IsDefault) return;
        try
        {
            var source = row.Source;
            await _mall.SaveAddressAsync(new SaveMallAddressInput
            {
                Id = source.Id,
                ReceiverName = source.ReceiverName,
                Phone = source.Phone,
                CountryId = source.CountryId,
                ProvinceRegionId = source.ProvinceRegionId,
                CityRegionId = source.CityRegionId,
                DistrictRegionId = source.DistrictRegionId,
                Detail = source.Detail,
                PostalCode = source.PostalCode,
                IsDefault = true
            });
            StatusText.Text = "已设为默认地址";
            await LoadAddressesAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    private async void AddressDelete_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not FrameworkElement { DataContext: MallAddressRow row }) return;
        if (MessageBox.Show($"确定删除 {row.Source.ReceiverName} 的这条收货地址吗？", "删除地址",
                MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        try
        {
            await _mall.DeleteAddressAsync(row.Source.Id);
            StatusText.Text = "地址已删除";
            await LoadAddressesAsync();
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }

    /// <summary>对齐 Core MallAfterSaleStatuses：0 待处理 1 已同意 2 已拒绝 3 已退款 4 已撤销</summary>
    private static readonly Dictionary<short, string> AfterSaleStatusLabels = new()
    {
        [0] = "待处理", [1] = "已同意", [2] = "已拒绝", [3] = "已退款", [4] = "已撤销"
    };

    /// <summary>0=仅退款 1=退货退款（服务端按订单是否已发货自动定）</summary>
    private static string AfterSaleTypeText(short type) => type == 1 ? "退货退款" : "仅退款";

    private sealed class MallAfterSaleRow
    {
        public MallAfterSaleRow(MallAfterSaleDto source) => Source = source;

        public MallAfterSaleDto Source { get; }
        public Guid Id => Source.Id;
        public string TitleText
        {
            get
            {
                var title = $"售后 {Source.AfterSaleNo}（订单 {Source.OrderNo}）";
                if (!string.IsNullOrWhiteSpace(Source.FirstItemName)) title += $" · {Source.FirstItemName}";
                if (Source.ItemCount > 1) title += $" 等 {Source.TotalQuantity} 件";
                return title;
            }
        }
        public string StatusText => AfterSaleStatusLabels.GetValueOrDefault(Source.Status, $"状态 {Source.Status}");
        public string AmountText => "退款 ¥" + Source.RefundAmount.ToString("0.##");
        public string ReasonText => Source.Reason;
        public string TimeText => "申请时间 " + Source.CreatedAt.ToString("yyyy-MM-dd HH:mm");
    }

    private async void AfterSaleStatusFilter_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        _afterSaleStatusFilter = AfterSaleStatusFilter.SelectedItem is ComboBoxItem { Tag: string tag } && tag.Length > 0
            ? short.Parse(tag) : null;
        await LoadAfterSalesAsync(reset: true);
    }

    private async Task LoadAfterSalesAsync(bool reset)
    {
        if (_loading || !IsLoaded) return;
        _loading = true;
        try
        {
            if (reset)
            {
                _afterSalePageIndex = 1;
                AfterSaleList.ItemsSource = null;
                AfterSalesEmptyHint.Visibility = Visibility.Collapsed;
            }
            var page = await _mall.GetAfterSalesAsync(_afterSaleStatusFilter, _afterSalePageIndex);
            var rows = page.Items.Select(item => new MallAfterSaleRow(item)).ToList();
            if (reset)
            {
                AfterSaleList.ItemsSource = rows;
            }
            else if (AfterSaleList.ItemsSource is List<MallAfterSaleRow> existing)
            {
                existing.AddRange(rows);
                AfterSaleList.Items.Refresh();
            }
            _hasMoreAfterSales = page.Items.Count > 0 && AfterSaleList.Items.Count < page.TotalCount;
            _afterSalePageIndex++;
            AfterSalesMoreButton.Visibility = _hasMoreAfterSales ? Visibility.Visible : Visibility.Collapsed;
            if (AfterSaleList.Items.Count == 0) AfterSalesEmptyHint.Visibility = Visibility.Visible;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void AfterSalesMore_Click(object sender, RoutedEventArgs e) => await LoadAfterSalesAsync(reset: false);

    private async void AfterSaleList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (AfterSaleList.SelectedItem is not MallAfterSaleRow row) return;
        AfterSaleList.SelectedIndex = -1;
        var window = new MallAfterSaleDetailWindow(_mall, row.Id)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        window.ShowDialog();
        await LoadAfterSalesAsync(reset: true);
    }

    private sealed class MallFavoriteRow
    {
        public MallFavoriteRow(MallProductDto source) => Source = source;

        public MallProductDto Source { get; }
        public Guid Id => Source.Id;
        public string Name => Source.Name;
        public string SaleTypeText => Source.SaleType == 1 ? "预售" : string.Empty;
        public string PriceText => "¥" + Source.MinPrice.ToString("0.##");
        public string MetaText
        {
            get
            {
                var text = Source.Subtitle;
                return string.IsNullOrWhiteSpace(text) ? Source.CategoryName : text!;
            }
        }
    }

    private async Task LoadFavoritesAsync(bool reset)
    {
        if (_loading || !IsLoaded) return;
        _loading = true;
        try
        {
            if (reset)
            {
                _favoritePageIndex = 1;
                FavoriteList.ItemsSource = null;
                FavoritesEmptyHint.Visibility = Visibility.Collapsed;
            }
            var page = await _mall.GetFavoritesAsync(_favoritePageIndex);
            var rows = page.Items.Select(item => new MallFavoriteRow(item)).ToList();
            if (reset)
            {
                FavoriteList.ItemsSource = rows;
            }
            else if (FavoriteList.ItemsSource is List<MallFavoriteRow> existing)
            {
                existing.AddRange(rows);
                FavoriteList.Items.Refresh();
            }
            _hasMoreFavorites = page.Items.Count > 0 && FavoriteList.Items.Count < page.TotalCount;
            _favoritePageIndex++;
            FavoritesMoreButton.Visibility = _hasMoreFavorites ? Visibility.Visible : Visibility.Collapsed;
            if (FavoriteList.Items.Count == 0) FavoritesEmptyHint.Visibility = Visibility.Visible;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    private async void FavoritesMore_Click(object sender, RoutedEventArgs e) => await LoadFavoritesAsync(reset: false);

    private async void FavoriteRemove_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not FrameworkElement { DataContext: MallFavoriteRow row }) return;
        try
        {
            await _mall.ToggleFavoriteAsync(row.Id);
            StatusText.Text = "已取消收藏";
            await LoadFavoritesAsync(reset: true);
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
        }
    }
}

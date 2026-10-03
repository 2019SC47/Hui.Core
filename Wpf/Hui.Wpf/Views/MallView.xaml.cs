using System.ComponentModel;
using System.Windows;
using System.Windows.Controls;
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

    public MallView(MallApiClient mall)
    {
        _mall = mall;
        InitializeComponent();
        ModeProducts.Content = "商品";
        ModeCart.Content = "购物车";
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
        ProductsPanel.Visibility = mode == "products" ? Visibility.Visible : Visibility.Collapsed;
        CartPanel.Visibility = mode == "cart" ? Visibility.Visible : Visibility.Collapsed;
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
}

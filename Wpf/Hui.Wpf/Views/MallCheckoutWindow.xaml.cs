using System.ComponentModel;
using System.Windows;
using System.Windows.Controls;

namespace Hui.Wpf;

public partial class MallCheckoutWindow : Window
{
    private readonly MallApiClient _mall;
    private readonly IReadOnlyList<CreateMallOrderItemInput> _items;
    private bool _loading;
    private bool _submitting;

    /// <summary>结算并创建订单；成功返回 true，订单 Id 见 CreatedOrderId。</summary>
    public Guid CreatedOrderId { get; private set; }

    public MallCheckoutWindow(MallApiClient mall, IReadOnlyList<CreateMallOrderItemInput> items)
    {
        _mall = mall;
        _items = items;
        InitializeComponent();
        Title = "确认订单";
        Loaded += async (_, _) => await InitializeAsync();
    }

    private sealed class AddressRow(MallAddressDto source)
    {
        public MallAddressDto Source { get; } = source;
        public Guid Id => Source.Id;
        public string ReceiverName => Source.ReceiverName;
        public string Phone => Source.Phone;
        public string DefaultMark => Source.IsDefault ? "(默认)" : string.Empty;
        public string FullAddress => $"{Source.Province}{Source.City}{Source.District}{Source.Detail}";
    }

    private sealed class PreviewItemRow(MallOrderPreviewItemDto source)
    {
        public MallOrderPreviewItemDto Source { get; } = source;
        public string TitleText =>
            $"{Source.ProductName}（{Source.SkuName}） × {Source.Quantity}";
        public string AmountText => "¥" + Source.TotalAmount.ToString("0.##");
    }

    private async Task InitializeAsync()
    {
        if (_loading) return;
        _loading = true;
        try
        {
            var addresses = await _mall.GetAddressesAsync();
            var rows = addresses.Select(item => new AddressRow(item)).ToList();
            AddressSelector.ItemsSource = rows;
            if (rows.Count > 0)
            {
                var defaultIndex = rows.FindIndex(item => item.Source.IsDefault);
                AddressSelector.SelectedIndex = defaultIndex >= 0 ? defaultIndex : 0;
            }
            else
            {
                NoAddressHint.Visibility = Visibility.Visible;
                SubmitButton.IsEnabled = false;
            }
            await LoadPreviewAsync();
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

    private async Task LoadPreviewAsync()
    {
        var preview = await _mall.PreviewOrderAsync(_items);
        PreviewList.ItemsSource = preview.Items.Select(item => new PreviewItemRow(item)).ToList();
        OriginalAmountText.Text = "¥" + preview.OriginalAmount.ToString("0.##");
        if (preview.MemberDiscountAmount > 0)
        {
            MemberDiscountLabel.Visibility = Visibility.Visible;
            MemberDiscountText.Visibility = Visibility.Visible;
            MemberDiscountText.Text = "-¥" + preview.MemberDiscountAmount.ToString("0.##")
                + $"（{preview.MemberLevel} {preview.MemberDiscountRate:0.##}折）";
        }
        else
        {
            MemberDiscountLabel.Visibility = Visibility.Collapsed;
            MemberDiscountText.Visibility = Visibility.Collapsed;
        }
        PayableAmountText.Text = "¥" + preview.PayableAmount.ToString("0.##");
        if (preview.SaleType == 1)
        {
            var text = "预售商品：定金 ";
            var deposit = preview.Items.Sum(item => (item.DepositAmount ?? 0) * item.Quantity);
            text += "¥" + deposit.ToString("0.##");
            if (preview.FinalPayStartAt.HasValue && preview.FinalPayEndAt.HasValue)
            {
                text += $"，尾款支付窗口 {preview.FinalPayStartAt:MM-dd HH:mm} ~ {preview.FinalPayEndAt:MM-dd HH:mm}";
            }
            FinalPayHint.Text = text;
        }
        else
        {
            FinalPayHint.Text = string.Empty;
        }
    }

    private void AddressSelector_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        // 地址切换不影响金额，无需重新预览
        if (NoAddressHint.Visibility == Visibility.Visible && AddressSelector.Items.Count > 0)
        {
            NoAddressHint.Visibility = Visibility.Collapsed;
            SubmitButton.IsEnabled = true;
        }
    }

    private async void Submit_Click(object sender, RoutedEventArgs e)
    {
        if (_submitting) return;
        if (AddressSelector.SelectedItem is not AddressRow address)
        {
            StatusText.Text = "请选择收货地址";
            return;
        }
        _submitting = true;
        SubmitButton.IsEnabled = false;
        try
        {
            CreatedOrderId = await _mall.CreateOrderAsync(address.Id, string.IsNullOrWhiteSpace(RemarkBox.Text) ? null : RemarkBox.Text.Trim(), _items);
            DialogResult = true;
        }
        catch (Exception ex)
        {
            StatusText.Text = ex.Message;
            SubmitButton.IsEnabled = true;
        }
        finally
        {
            _submitting = false;
        }
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}

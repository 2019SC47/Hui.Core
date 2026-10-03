using System.ComponentModel;
using System.Windows;
using Application = System.Windows.Application;
using MessageBox = System.Windows.MessageBox;

namespace Hui.Wpf;

public partial class MallOrderDetailWindow : Window
{
    /// <summary>对齐 Core MallOrderStatuses：0 待付款 1 待尾款 2 待发货 3 已发货 4 已完成 5 已取消 6 已退款</summary>
    private static readonly Dictionary<short, string> OrderStatusLabels = new()
    {
        [0] = "待付款", [1] = "待尾款", [2] = "待发货", [3] = "已发货", [4] = "已完成", [5] = "已取消", [6] = "已退款"
    };

    /// <summary>对齐 Core MallAfterSaleStatuses：0 待处理 1 已同意 2 已拒绝 3 已退款 4 已撤销</summary>
    private static readonly Dictionary<short, string> AfterSaleStatusLabels = new()
    {
        [0] = "待处理", [1] = "已同意", [2] = "已拒绝", [3] = "已退款", [4] = "已撤销"
    };

    private readonly MallApiClient _mall;
    private readonly Guid _orderId;
    private MallOrderDetailDto? _order;
    private bool _loading;
    private bool _acting;

    public MallOrderDetailWindow(MallApiClient mall, Guid orderId)
    {
        _mall = mall;
        _orderId = orderId;
        InitializeComponent();
        Title = "订单详情";
        Loaded += async (_, _) => await LoadOrderAsync();
    }

    private sealed class OrderItemRow(MallOrderItemDto source)
    {
        public MallOrderItemDto Source { get; } = source;
        public string TitleText => $"{Source.ProductName}（{Source.SkuName}） × {Source.Quantity}";
        public string PriceText => "单价 ¥" + Source.PayUnitPrice.ToString("0.##");
        public string AmountText => "¥" + Source.TotalAmount.ToString("0.##");
    }

    private async Task LoadOrderAsync()
    {
        if (_loading) return;
        _loading = true;
        try
        {
            _order = await _mall.GetOrderAsync(_orderId);
            var order = _order;
            OrderNoText.Text = "订单号 " + order.OrderNo;
            StatusText.Text = OrderStatusLabels.GetValueOrDefault(order.OrderStatus, $"状态 {order.OrderStatus}");
            TimeText.Text = "下单时间 " + order.CreatedAt.ToString("yyyy-MM-dd HH:mm");
            AmountText.Text = "应付 ¥" + order.PayableAmount.ToString("0.##");
            ItemList.ItemsSource = order.Items.Select(item => new OrderItemRow(item)).ToList();
            AmountDetailText.Text = $"原价 ¥{order.OriginalAmount:0.##} · 会员优惠 -¥{order.MemberDiscountAmount:0.##}"
                + $" · 合计 ¥{order.TotalAmount:0.##} · 已付 ¥{order.PaidAmount:0.##}";
            ReceiverText.Text = $"收货：{order.ReceiverName} {order.ReceiverPhone}　{order.ReceiverAddress}";
            RemarkText.Text = string.IsNullOrWhiteSpace(order.Remark) ? "无订单留言" : "留言：" + order.Remark;
            DeliveryText.Text = order.Delivery is null
                ? "暂无物流信息"
                : $"物流：{order.Delivery.Company} {order.Delivery.TrackingNo}（{order.Delivery.ShippedAt:MM-dd HH:mm} 发货）";

            if (order.ExpireAt.HasValue && order.OrderStatus == 0)
            {
                ExpireText.Text = $"付款截止 {order.ExpireAt:MM-dd HH:mm}，超时订单自动取消";
                ExpireText.Visibility = Visibility.Visible;
            }
            else if (order.FinalPayStartAt.HasValue && order.FinalPayEndAt.HasValue && order.OrderStatus == 1)
            {
                ExpireText.Text = $"尾款支付窗口 {order.FinalPayStartAt:MM-dd HH:mm} ~ {order.FinalPayEndAt:MM-dd HH:mm}";
                ExpireText.Visibility = Visibility.Visible;
            }
            else
            {
                ExpireText.Visibility = Visibility.Collapsed;
            }

            // 操作口径与 Electron 一致：取消=待付款；支付=待付款或待尾款；确认收货=已发货
            CancelButton.Visibility = order.OrderStatus == 0 ? Visibility.Visible : Visibility.Collapsed;
            var payable = order.OrderStatus is 0 or 1;
            PaySimulatedButton.Visibility = payable ? Visibility.Visible : Visibility.Collapsed;
            PayBalanceButton.Visibility = payable ? Visibility.Visible : Visibility.Collapsed;
            CompleteButton.Visibility = order.OrderStatus == 3 ? Visibility.Visible : Visibility.Collapsed;
            UpdateAfterSaleUi(order);
        }
        catch (Exception ex)
        {
            ActionStatus.Text = ex.Message;
        }
        finally
        {
            _loading = false;
        }
    }

    /// <summary>售后区：可申请=待尾款/待发货/已发货/已完成且无处理中售后（待处理或已同意），口径同 Electron</summary>
    private void UpdateAfterSaleUi(MallOrderDetailDto order)
    {
        var refundable = order.PaidAmount - order.RefundedAmount;
        ViewAfterSaleButton.Visibility = order.AfterSaleId.HasValue ? Visibility.Visible : Visibility.Collapsed;
        if (order.AfterSaleStatus.HasValue)
        {
            var statusLabel = AfterSaleStatusLabels.GetValueOrDefault(order.AfterSaleStatus.Value, $"状态 {order.AfterSaleStatus}");
            AfterSaleStateText.Text = $"售后状态：{statusLabel}，点击下方「查看售后单」了解进度";
        }
        else
        {
            AfterSaleStateText.Text = string.Empty;
        }
        var canApply = order.OrderStatus is 1 or 2 or 3 or 4
            && order.AfterSaleStatus is not (0 or 1);
        if (!canApply)
        {
            AfterSaleCard.Visibility = Visibility.Collapsed;
            return;
        }
        AfterSaleCard.Visibility = Visibility.Visible;
        var typeHint = order.OrderStatus >= 3 ? "退货退款" : "仅退款";
        AfterSaleTip.Text = $"已支付款项可发起退款（{typeHint}），由平台审核处理。可退金额 ¥{refundable:0.##}。";
    }

    private async void SubmitAfterSale_Click(object sender, RoutedEventArgs e)
    {
        if (_order is null || _acting) return;
        var reason = AfterSaleReasonBox.Text.Trim();
        if (reason.Length == 0)
        {
            ActionStatus.Text = "请填写售后原因";
            return;
        }
        _acting = true;
        ActionStatus.Text = string.Empty;
        try
        {
            await _mall.CreateAfterSaleAsync(_order.Id, reason);
            ActionStatus.Text = "售后申请已提交，等待平台审核";
            AfterSaleReasonBox.Text = string.Empty;
            await LoadOrderAsync();
        }
        catch (Exception ex)
        {
            ActionStatus.Text = ex.Message;
        }
        finally
        {
            _acting = false;
        }
    }

    private void ViewAfterSale_Click(object sender, RoutedEventArgs e)
    {
        if (_order?.AfterSaleId is not Guid afterSaleId) return;
        var window = new MallAfterSaleDetailWindow(_mall, afterSaleId)
        {
            Owner = Application.Current.Windows.OfType<Window>().LastOrDefault()
        };
        window.ShowDialog();
        _ = LoadOrderAsync();
    }

    private async void Cancel_Click(object sender, RoutedEventArgs e)
    {
        if (_order is null || _acting) return;
        if (MessageBox.Show("确定取消该订单吗？", "取消订单", MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        await ActAsync(() => _mall.CancelOrderAsync(_order.Id), "订单已取消");
    }

    private async void PaySimulated_Click(object sender, RoutedEventArgs e)
    {
        if (_order is null || _acting) return;
        await ActAsync(() => _mall.PaySimulatedAsync(_order.Id), "支付成功");
    }

    private async void PayBalance_Click(object sender, RoutedEventArgs e)
    {
        if (_order is null || _acting) return;
        if (MessageBox.Show($"使用账户余额支付 ¥{_order.PayableAmount - _order.PaidAmount:0.##}？", "余额支付",
                MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        await ActAsync(() => _mall.PayWithBalanceAsync(_order.Id), "支付成功");
    }

    private async void Complete_Click(object sender, RoutedEventArgs e)
    {
        if (_order is null || _acting) return;
        if (MessageBox.Show("确认已收到全部商品？", "确认收货", MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        await ActAsync(() => _mall.CompleteOrderAsync(_order.Id), "已确认收货");
    }

    private async Task ActAsync(Func<Task> action, string successText)
    {
        if (_acting) return;
        _acting = true;
        ActionStatus.Text = string.Empty;
        try
        {
            await action();
            ActionStatus.Text = successText;
            await LoadOrderAsync();
        }
        catch (Exception ex)
        {
            ActionStatus.Text = ex.Message;
        }
        finally
        {
            _acting = false;
        }
    }
}

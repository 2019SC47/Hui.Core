using System.ComponentModel;
using System.Windows;
using MessageBox = System.Windows.MessageBox;

namespace Hui.Wpf;

public partial class MallAfterSaleDetailWindow : Window
{
    /// <summary>对齐 Core MallAfterSaleStatuses：0 待处理 1 已同意 2 已拒绝 3 已退款 4 已撤销</summary>
    private static readonly Dictionary<short, string> AfterSaleStatusLabels = new()
    {
        [0] = "待处理", [1] = "已同意", [2] = "已拒绝", [3] = "已退款", [4] = "已撤销"
    };

    private readonly MallApiClient _mall;
    private readonly Guid _afterSaleId;
    private MallAfterSaleDetailDto? _detail;
    private bool _loading;
    private bool _acting;

    public MallAfterSaleDetailWindow(MallApiClient mall, Guid afterSaleId)
    {
        _mall = mall;
        _afterSaleId = afterSaleId;
        InitializeComponent();
        Title = "售后详情";
        Loaded += async (_, _) => await LoadDetailAsync();
    }

    private sealed class RefundRow
    {
        public RefundRow(MallRefundDto source) => Source = source;

        public MallRefundDto Source { get; }
        public string Provider => Source.Provider;
        public string TransactionText => string.IsNullOrWhiteSpace(Source.TransactionNo) ? string.Empty : $"流水 {Source.TransactionNo}";
        public string AmountText => "¥" + Source.Amount.ToString("0.##");
    }

    private async Task LoadDetailAsync()
    {
        if (_loading) return;
        _loading = true;
        try
        {
            _detail = await _mall.GetAfterSaleAsync(_afterSaleId);
            var detail = _detail;
            AfterSaleNoText.Text = "售后单 " + detail.AfterSaleNo;
            StatusText.Text = AfterSaleStatusLabels.GetValueOrDefault(detail.Status, $"状态 {detail.Status}");
            TypeText.Text = $"类型：{(detail.Type == 1 ? "退货退款" : "仅退款")}"
                + (detail.HandledAt.HasValue ? $" · 处理时间 {detail.HandledAt:MM-dd HH:mm}" : string.Empty);
            AmountText.Text = "退款金额 ¥" + detail.RefundAmount.ToString("0.##");
            OrderText.Text = $"关联订单 {detail.OrderNo}"
                + (string.IsNullOrWhiteSpace(detail.FirstItemName) ? string.Empty : $" · {detail.FirstItemName}");
            ReasonText.Text = "申请原因：" + detail.Reason;
            AdminRemarkText.Text = string.IsNullOrWhiteSpace(detail.AdminRemark) ? "平台暂无备注" : "平台备注：" + detail.AdminRemark;
            var time = $"申请 {detail.CreatedAt:MM-dd HH:mm}";
            if (detail.RefundedAt.HasValue) time += $" · 退款到账 {detail.RefundedAt:MM-dd HH:mm}";
            if (detail.CanceledAt.HasValue) time += $" · 撤销 {detail.CanceledAt:MM-dd HH:mm}";
            TimeText.Text = time;

            RefundList.ItemsSource = detail.Refunds.Select(item => new RefundRow(item)).ToList();
            RefundHint.Visibility = detail.Refunds.Count == 0 ? Visibility.Visible : Visibility.Collapsed;

            // 仅待处理可撤销
            CancelButton.Visibility = detail.Status == 0 ? Visibility.Visible : Visibility.Collapsed;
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

    private async void Cancel_Click(object sender, RoutedEventArgs e)
    {
        if (_detail is null || _acting) return;
        if (MessageBox.Show("确定撤销该售后申请吗？撤销后可重新申请。", "撤销售后", MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        _acting = true;
        ActionStatus.Text = string.Empty;
        try
        {
            await _mall.CancelAfterSaleAsync(_detail.Id);
            ActionStatus.Text = "已撤销";
            await LoadDetailAsync();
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

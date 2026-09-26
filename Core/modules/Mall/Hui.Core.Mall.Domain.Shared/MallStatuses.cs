namespace Hui.Core.Mall;

public static class MallSaleTypes
{
    public const short Normal = 0;
    public const short Preorder = 1;
}

public static class MallProductStatuses
{
    public const short Draft = 0;
    public const short OnSale = 1;
    public const short OffSale = 2;
}

public static class MallOrderStatuses
{
    public const short PendingPayment = 0;
    public const short PendingFinalPayment = 1;
    public const short PendingShipment = 2;
    public const short Shipped = 3;
    public const short Completed = 4;
    public const short Canceled = 5;
    public const short Refunded = 6;
}

public static class MallPaymentStatuses
{
    public const short Unpaid = 0;
    public const short Partial = 1;
    public const short Paid = 2;
    public const short Refunded = 3;
}

public static class MallPreorderStatuses
{
    public const short None = 0;
    public const short DepositPending = 1;
    public const short WaitingFinal = 2;
    public const short FinalPending = 3;
    public const short Completed = 4;
}

public static class MallPaymentStages
{
    public const string Full = "FULL";
    public const string Deposit = "DEPOSIT";
    public const string Final = "FINAL";
}

public static class MallAfterSaleTypes
{
    public const short Refund = 0;
    public const short ReturnRefund = 1;
}

public static class MallAfterSaleStatuses
{
    public const short Pending = 0;
    public const short Approved = 1;
    public const short Rejected = 2;
    public const short Refunded = 3;
    public const short Canceled = 4;
}


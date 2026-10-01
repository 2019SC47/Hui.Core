using Hui.Core.Workflow;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

// 接口名与实现类名不符合 ABP 默认暴露约定，必须显式 ExposeServices，否则编译器拿不到任何 Contract Provider。
[ExposeServices(typeof(IWorkflowBusinessContractProvider))]
public sealed class ErpProcurementWorkflowContractProvider : IWorkflowBusinessContractProvider, ITransientDependency
{
    public bool CanHandle(string bizType) => bizType is "erp.purchase.request" or "erp.purchase.order";

    public WorkflowBusinessContract GetContract(string bizType) => bizType switch
    {
        "erp.purchase.request" => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("header.projectId", "项目", WorkflowDataTypes.Guid),
                Field("header.reason", "请购原因", WorkflowDataTypes.String),
                Field("items.quantity", "请购数量", WorkflowDataTypes.Decimal, true),
                Field("items.requiredDate", "需求日期", WorkflowDataTypes.Date, true),
                Field("items.remark", "行备注", WorkflowDataTypes.String, true)
            ],
            Variables =
            [
                Variable("projectId", "项目", WorkflowDataTypes.Guid),
                Variable("departmentId", "申请部门", WorkflowDataTypes.Guid),
                Variable("applicantUserId", "申请人", WorkflowDataTypes.Guid),
                Variable("itemCount", "明细行数", WorkflowDataTypes.Number),
                Variable("totalQuantity", "总数量", WorkflowDataTypes.Decimal)
            ],
            SummaryFields =
            [
                Summary("requestNo", "请购单号"),
                Summary("projectName", "项目名称"),
                Summary("applicantName", "申请人"),
                Summary("departmentName", "申请部门"),
                Summary("itemCount", "明细行数")
            ]
        },
        "erp.purchase.order" => new WorkflowBusinessContract
        {
            BizType = bizType,
            ContractVersion = "1",
            Fields =
            [
                Field("header.expectedDate", "预计到货日期", WorkflowDataTypes.Date),
                Field("header.directPurchaseReason", "直采原因", WorkflowDataTypes.String),
                Field("items.orderedQty", "订购数量", WorkflowDataTypes.Decimal, true),
                Field("items.unitPrice", "单价", WorkflowDataTypes.Decimal, true),
                Field("items.expectedDate", "行预计到货日期", WorkflowDataTypes.Date, true),
                Field("items.remark", "行备注", WorkflowDataTypes.String, true)
            ],
            Variables =
            [
                Variable("projectId", "项目", WorkflowDataTypes.Guid),
                Variable("supplierId", "供应商", WorkflowDataTypes.Guid),
                Variable("currencyId", "币种", WorkflowDataTypes.Guid),
                Variable("totalAmount", "订单金额", WorkflowDataTypes.Decimal),
                Variable("isDirectPurchase", "是否直采", WorkflowDataTypes.Boolean),
                Variable("itemCount", "明细行数", WorkflowDataTypes.Number)
            ],
            SummaryFields =
            [
                Summary("orderNo", "采购订单号"),
                Summary("supplierName", "供应商名称"),
                Summary("totalAmount", "订单金额"),
                Summary("expectedDate", "预计到货日期")
            ]
        },
        _ => throw new UserFriendlyException("ERP Workflow Business Contract 不支持该业务类型。")
    };

    private static WorkflowBusinessFieldContract Field(string key, string label, string type, bool collection = false) =>
        new() { Key = key, Label = label, DataType = type, Collection = collection };

    private static WorkflowBusinessVariableContract Variable(string key, string label, string type) =>
        new() { Key = key, Label = label, DataType = type };

    private static WorkflowBusinessSummaryFieldContract Summary(string key, string label) =>
        new() { Key = key, Label = label };
}

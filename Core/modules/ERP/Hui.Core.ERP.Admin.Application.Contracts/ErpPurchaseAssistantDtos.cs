using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Hui.Core.ERP.Admin;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class AskErpPurchaseAssistantInput
{
    [Required, StringLength(500, MinimumLength = 1)]
    public string Question { get; set; } = "";

    [Required, StringLength(64), RegularExpression("^[a-z0-9][a-z0-9._-]{0,63}$")]
    public string ModelCode { get; set; } = "general.fast";
}

public sealed record ErpPurchaseAssistantSourceDto(string SourceId, string BusinessType, Guid BusinessId,
    string OrderNo, int Revision, DateTime ReadAt, string SupplierName, string Status,
    DateTime OrderDate, DateTime? ExpectedDate, IReadOnlyList<ErpPurchaseAssistantItemDto> Items);

public sealed record ErpPurchaseAssistantItemDto(int LineNo, string MaterialName, decimal OrderedQty, DateTime? ExpectedDate);

public sealed record ErpPurchaseAssistantResultDto(string Answer, ErpPurchaseAssistantSourceDto Source,
    string ModelCode, string PromptVersion, long? InputTokens, long? OutputTokens, long DurationMs, Guid RequestId);

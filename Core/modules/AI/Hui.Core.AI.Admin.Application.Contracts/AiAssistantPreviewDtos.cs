using System.ComponentModel.DataAnnotations;

namespace Hui.Core.AI.Admin;

public sealed class PreviewAiAssistantInput
{
    [Required, StringLength(4000, MinimumLength = 1)]
    public string Question { get; set; } = "";
    public bool AllowExternalProcessing { get; set; }
}

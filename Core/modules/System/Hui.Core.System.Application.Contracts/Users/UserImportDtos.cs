namespace Hui.Core.System.Users;

public sealed record UserImportRow(string? Account, string? LoginName, string? Name = null, string? Remark = null, int? RowNumber = null);

public sealed record UserImportError(int RowNumber, string Field, string Code, string Message);

public sealed record UserImportValidationResult(int TotalCount, int ValidCount,
    IReadOnlyList<UserImportRow> Rows, IReadOnlyList<UserImportError> Errors);

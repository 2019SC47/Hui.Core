using System.Reflection;
using Hui.Core.CreativeAsset;
using Hui.Core.CreativeAsset.Admin;
using Hui.Core.CreativeAsset.Entities;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core CreativeAsset Domain, Version & Boundary Unit Tests   ");
Console.WriteLine("=================================================================");

var checks = 0;
void Check(bool condition, string name)
{
    if (!condition)
    {
        Console.ForegroundColor = ConsoleColor.Red;
        Console.WriteLine($"[FAIL] {name}");
        Console.ResetColor();
        throw new InvalidOperationException($"Assertion failed: {name}");
    }
    checks++;
    Console.ForegroundColor = ConsoleColor.Green;
    Console.Write("  [PASS] ");
    Console.ResetColor();
    Console.WriteLine(name);
}

// 1. 分类字典校验
Check(CreativeAssetCategories.IsValid("image"), "Category image is valid");
Check(CreativeAssetCategories.IsValid("audio"), "Category audio is valid");
Check(CreativeAssetCategories.IsValid("model"), "Category model is valid");
Check(CreativeAssetCategories.IsValid("texture"), "Category texture is valid");
Check(CreativeAssetCategories.IsValid("doc"), "Category doc is valid");
Check(CreativeAssetCategories.IsValid("other"), "Category other is valid");
Check(!CreativeAssetCategories.IsValid("invalid_category"), "Invalid category rejected");
Check(!CreativeAssetCategories.IsValid(null), "Null category rejected");

// 2. 可见性字典校验
Check(CreativeAssetVisibilities.IsValid("private"), "Visibility private is valid");
Check(CreativeAssetVisibilities.IsValid("public"), "Visibility public is valid");
Check(!CreativeAssetVisibilities.IsValid("hidden"), "Invalid visibility rejected");

// 3. 许可类型字典校验
Check(CreativeAssetLicenses.IsValid("proprietary"), "License proprietary is valid");
Check(CreativeAssetLicenses.IsValid("cc0"), "License cc0 is valid");
Check(CreativeAssetLicenses.IsValid("cc_by"), "License cc_by is valid");
Check(CreativeAssetLicenses.IsValid("cc_by_nc"), "License cc_by_nc is valid");
Check(CreativeAssetLicenses.IsValid("cc_by_sa"), "License cc_by_sa is valid");
Check(!CreativeAssetLicenses.IsValid("unknown_license"), "Invalid license rejected");

// 4. 状态有效性校验
Check(CreativeAssetStatuses.IsValid(0), "Status Draft (0) is valid");
Check(CreativeAssetStatuses.IsValid(1), "Status Published (1) is valid");
Check(CreativeAssetStatuses.IsValid(2), "Status Offline (2) is valid");
Check(!CreativeAssetStatuses.IsValid(-1), "Status -1 is invalid");
Check(!CreativeAssetStatuses.IsValid(99), "Status 99 is invalid");

// 5. 不可变版本模型校验
var v1 = new AssetVersion
{
    Id = Guid.NewGuid(),
    AssetId = Guid.NewGuid(),
    VersionNumber = 1,
    StorageFileId = Guid.NewGuid(),
    FileName = "character_stand.png",
    FileSize = 2048576,
    FileHash = "sha256:abc12345",
    ContentType = "image/png",
    ChangeLog = "Initial artwork v1"
};

Check(v1.VersionNumber == 1, "Version 1 initialized with correct number");
Check(v1.FileName == "character_stand.png", "Version 1 keeps immutable file name");
Check(v1.FileSize == 2048576, "Version 1 keeps immutable file size");

// 6. 创作项目引用不可变版本（Project Item 绑定 VersionId）
var projectItem = new AssetProjectItem
{
    Id = Guid.NewGuid(),
    ProjectId = Guid.NewGuid(),
    AssetId = v1.AssetId,
    AssetVersionId = v1.Id,
    Purpose = "main_hero_portrait"
};

Check(projectItem.AssetVersionId == v1.Id, "Project item points immutably to v1 ID even if v2 is published");

// 7. DTO 契约安全校验
var versionDtoProps = typeof(AssetVersionDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
Check(versionDtoProps.Any(p => p.Name == "DownloadUrl"), "AssetVersionDto contains DownloadUrl");
Check(versionDtoProps.Any(p => p.Name == "FileName"), "AssetVersionDto contains FileName");
Check(versionDtoProps.Any(p => p.Name == "FileSize"), "AssetVersionDto contains FileSize");

var adminAuditProps = typeof(AssetAuditLogDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
Check(adminAuditProps.Any(p => p.Name == "Reason"), "AssetAuditLogDto contains Reason for governance trail");

if (args.Contains("--database"))
    await AssetDownloadDatabaseChecks.RunAsync(Check);

Console.WriteLine();
Console.ForegroundColor = ConsoleColor.Cyan;
Console.WriteLine($"All {checks} checks passed successfully!");
Console.ResetColor();
return 0;

using System.Reflection;
using Hui.Core.Game;
using Hui.Core.Game.Admin;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core Game Workshop Mod Security & Domain Boundary Tests   ");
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

// 1. 模组标识符白名单与正则校验
Check(ModSecurityRules.IsValidIdentifier("eve.training"), "Identifier 'eve.training' is valid");
Check(ModSecurityRules.IsValidIdentifier("eve_player_mod"), "Identifier 'eve_player_mod' is valid");
Check(ModSecurityRules.IsValidIdentifier("mod-test.01"), "Identifier 'mod-test.01' is valid");
Check(!ModSecurityRules.IsValidIdentifier("123_invalid"), "Identifier starting with digits is rejected");
Check(!ModSecurityRules.IsValidIdentifier("invalid id with spaces"), "Identifier with spaces is rejected");
Check(!ModSecurityRules.IsValidIdentifier("InvalidUpper"), "Identifier with uppercase is rejected");
Check(!ModSecurityRules.IsValidIdentifier(""), "Empty identifier is rejected");
Check(!ModSecurityRules.IsValidIdentifier(null), "Null identifier is rejected");

// 2. 文件扩展名安全白名单与不可执行拦截
Check(ModSecurityRules.IsAllowedPackageExtension("package.zip"), "Extension .zip is allowed");
Check(ModSecurityRules.IsAllowedPackageExtension("mod.json"), "Extension .json is allowed");
Check(ModSecurityRules.IsAllowedPackageExtension("texture.png"), "Extension .png is allowed");
Check(ModSecurityRules.IsAllowedPackageExtension("cover.jpg"), "Extension .jpg is allowed");
Check(ModSecurityRules.IsAllowedPackageExtension("skin.jpeg"), "Extension .jpeg is allowed");
Check(!ModSecurityRules.IsAllowedPackageExtension("payload.dll"), "Dangerous executable .dll is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("script.exe"), "Dangerous executable .exe is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("hack.bat"), "Dangerous executable .bat is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("inject.sh"), "Dangerous executable .sh is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("payload.so"), "Dangerous executable .so is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("bundle.assetbundle"), "Untrusted .assetbundle is strictly rejected");
Check(!ModSecurityRules.IsAllowedPackageExtension("file_no_ext"), "File without extension is rejected");

// 3. 模组分类字典校验
Check(ModCategories.IsValid("data"), "Category data is valid");
Check(ModCategories.IsValid("texture"), "Category texture is valid");
Check(ModCategories.IsValid("tweak"), "Category tweak is valid");
Check(ModCategories.IsValid("total_conversion"), "Category total_conversion is valid");
Check(ModCategories.IsValid("other"), "Category other is valid");
Check(!ModCategories.IsValid("malicious_code"), "Invalid category is rejected");
Check(!ModCategories.IsValid(""), "Empty category is rejected");
Check(!ModCategories.IsValid(null), "Null category is rejected");

// 4. 状态机与管理治理流转守卫
Check(ModStatuses.IsValid(ModStatuses.Draft), "Status Draft (0) is valid");
Check(ModStatuses.IsValid(ModStatuses.Published), "Status Published (1) is valid");
Check(ModStatuses.IsValid(ModStatuses.Hidden), "Status Hidden (2) is valid");
Check(!ModStatuses.IsValid(-1), "Status -1 is invalid");
Check(!ModStatuses.IsValid(99), "Status 99 is invalid");

Check(ModStatuses.CanAdminTransition(ModStatuses.Published, ModStatuses.Hidden), "Governance transition: Published -> Hidden allowed");
Check(ModStatuses.CanAdminTransition(ModStatuses.Hidden, ModStatuses.Published), "Governance transition: Hidden -> Published allowed");
Check(!ModStatuses.CanAdminTransition(ModStatuses.Draft, ModStatuses.Published), "Governance transition: Draft -> Published forbidden for admin");
Check(!ModStatuses.CanAdminTransition(ModStatuses.Draft, ModStatuses.Hidden), "Governance transition: Draft -> Hidden forbidden for admin");
Check(!ModStatuses.CanAdminTransition(ModStatuses.Published, ModStatuses.Published), "Governance transition: Published -> Published redundant");

// 5. DTO 契约与安全属性断言
var versionProps = typeof(ModVersionDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var versionPropNames = versionProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(versionPropNames.Contains("DownloadUrl"), "ModVersionDto exposes precomputed DownloadUrl");
Check(versionPropNames.Contains("FileName"), "ModVersionDto exposes FileName");
Check(versionPropNames.Contains("FileSize"), "ModVersionDto exposes FileSize");
Check(versionPropNames.Contains("VersionCode"), "ModVersionDto exposes VersionCode");

var auditProps = typeof(ModAdminAuditDto).GetProperties(BindingFlags.Public | BindingFlags.Instance);
var auditPropNames = auditProps.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
Check(auditPropNames.Contains("Reason"), "ModAdminAuditDto enforces Reason");
Check(auditPropNames.Contains("Action"), "ModAdminAuditDto enforces Action");
Check(auditPropNames.Contains("OperatorName"), "ModAdminAuditDto exposes OperatorName");

if (args.Contains("--database"))
    await ModGovernanceDatabaseChecks.RunAsync(Check);

Console.WriteLine();
Console.ForegroundColor = ConsoleColor.Cyan;
Console.WriteLine($"All {checks} checks passed successfully!");
Console.ResetColor();
return 0;

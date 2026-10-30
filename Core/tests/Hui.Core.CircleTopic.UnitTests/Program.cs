using System.Reflection;
using Hui.Core.Circle;
using Hui.Core.Topic;

Console.WriteLine("=================================================================");
Console.WriteLine("  Hui.Core Circle / Topic Recount Governance Unit Tests          ");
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

Check(CircleGovernanceActions.Recount == "recount", "Circle governance action code is 'recount'");
Check(TopicGovernanceActions.Recount == "recount", "Topic governance action code is 'recount'");

var circleCount = typeof(CircleRecountInput).GetProperties(BindingFlags.Public | BindingFlags.Instance).Length;
Check(circleCount == 1 && typeof(CircleRecountInput).GetProperty("Reason") != null, "CircleRecountInput carries only Reason");
var topicReason = typeof(TopicRecountInput).GetProperty("Reason");
Check(topicReason != null, "TopicRecountInput requires Reason");

if (args.Contains("--database"))
    await CircleTopicRecountDatabaseChecks.RunAsync(Check);

Console.WriteLine();
Console.ForegroundColor = ConsoleColor.Cyan;
Console.WriteLine($"All {checks} checks passed successfully!");
Console.ResetColor();
return 0;

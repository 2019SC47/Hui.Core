using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Hui.Core.Workflow;

public static class WorkflowValueExpressionTypes
{
    public const string Literal = "literal";
    public const string Ref = "ref";
    public const string Binary = "binary";
    public const string Function = "function";
}

public static class WorkflowValueBinaryOperators
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "add", "subtract", "multiply", "divide"
    };
}

public static class WorkflowValueFunctions
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "sum", "avg", "min", "max", "round", "coalesce", "concat"
    };
}

public static class WorkflowRuleRuntimeEvaluator
{
    public static bool Evaluate(JsonNode rule, JsonElement context)
    {
        if (rule is not JsonObject obj) return false;
        var type = obj["type"]?.GetValue<string>();
        if (string.Equals(type, WorkflowRuleExpressionTypes.Always, StringComparison.OrdinalIgnoreCase)) return true;
        if (string.Equals(type, WorkflowRuleExpressionTypes.Group, StringComparison.OrdinalIgnoreCase))
        {
            var logic = obj["logic"]?.GetValue<string>()?.ToLowerInvariant();
            var children = obj["children"] as JsonArray;
            if (children == null || children.Count == 0) return false;
            return logic == "and"
                ? children.All(x => x != null && Evaluate(x, context))
                : children.Any(x => x != null && Evaluate(x, context));
        }
        if (string.Equals(type, WorkflowRuleExpressionTypes.Not, StringComparison.OrdinalIgnoreCase))
        {
            var children = obj["children"] as JsonArray;
            return children is { Count: 1 } && children[0] != null && !Evaluate(children[0]!, context);
        }
        if (!string.Equals(type, WorkflowRuleExpressionTypes.Condition, StringComparison.OrdinalIgnoreCase)) return false;

        var leftRef = obj["left"]?.GetValue<string>();
        var op = obj["operator"]?.GetValue<string>();
        if (string.IsNullOrWhiteSpace(leftRef) || string.IsNullOrWhiteSpace(op)) return false;
        var left = ResolveSingle(context, leftRef);
        if (op.Equals("isEmpty", StringComparison.OrdinalIgnoreCase)) return IsEmpty(left);
        if (op.Equals("isNotEmpty", StringComparison.OrdinalIgnoreCase)) return !IsEmpty(left);

        if (obj["right"] is not JsonObject right) return false;
        JsonElement? rightValue = null;
        var rightType = right["type"]?.GetValue<string>();
        if (string.Equals(rightType, WorkflowRuleOperandTypes.Ref, StringComparison.OrdinalIgnoreCase))
        {
            var reference = right["ref"]?.GetValue<string>();
            if (!string.IsNullOrWhiteSpace(reference)) rightValue = ResolveSingle(context, reference);
        }
        else if (right["value"] is JsonNode valueNode)
        {
            using var doc = JsonDocument.Parse(valueNode.ToJsonString());
            rightValue = doc.RootElement.Clone();
        }
        return Compare(left, rightValue, op);
    }

    public static JsonElement? ResolveSingle(JsonElement root, string path)
    {
        var current = root;
        foreach (var segment in path.Split('.', StringSplitOptions.RemoveEmptyEntries))
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(segment, out current)) return null;
        }
        return current.Clone();
    }

    private static bool Compare(JsonElement? left, JsonElement? right, string op)
    {
        if (op.Equals("in", StringComparison.OrdinalIgnoreCase) || op.Equals("notIn", StringComparison.OrdinalIgnoreCase))
        {
            var contained = right.HasValue && right.Value.ValueKind == JsonValueKind.Array &&
                            right.Value.EnumerateArray().Any(x => Equal(left, x));
            return op.Equals("in", StringComparison.OrdinalIgnoreCase) ? contained : !contained;
        }
        if (op.Equals("contains", StringComparison.OrdinalIgnoreCase) || op.Equals("notContains", StringComparison.OrdinalIgnoreCase))
        {
            var contains = Contains(left, right);
            return op.Equals("contains", StringComparison.OrdinalIgnoreCase) ? contains : !contains;
        }
        if (op.Equals("between", StringComparison.OrdinalIgnoreCase))
        {
            if (!right.HasValue || right.Value.ValueKind != JsonValueKind.Array) return false;
            var values = right.Value.EnumerateArray().Take(2).ToList();
            return values.Count == 2 && CompareOrder(left, values[0]) >= 0 && CompareOrder(left, values[1]) <= 0;
        }
        return op.ToLowerInvariant() switch
        {
            "eq" => Equal(left, right),
            "ne" => !Equal(left, right),
            "gt" => CompareOrder(left, right) > 0,
            "gte" => CompareOrder(left, right) >= 0,
            "lt" => CompareOrder(left, right) < 0,
            "lte" => CompareOrder(left, right) <= 0,
            _ => false
        };
    }

    private static bool Equal(JsonElement? left, JsonElement? right)
    {
        if (!left.HasValue || !right.HasValue) return !left.HasValue && !right.HasValue;
        if (TryDecimal(left.Value, out var leftNumber) && TryDecimal(right.Value, out var rightNumber))
            return leftNumber == rightNumber;
        return string.Equals(ToScalar(left.Value), ToScalar(right.Value), StringComparison.OrdinalIgnoreCase);
    }

    private static bool Equal(JsonElement? left, JsonElement right) => Equal(left, (JsonElement?)right);

    private static int CompareOrder(JsonElement? left, JsonElement? right)
    {
        if (!left.HasValue || !right.HasValue) return -1;
        if (TryDecimal(left.Value, out var leftNumber) && TryDecimal(right.Value, out var rightNumber))
            return leftNumber.CompareTo(rightNumber);
        if (DateTime.TryParse(ToScalar(left.Value), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var leftDate) &&
            DateTime.TryParse(ToScalar(right.Value), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var rightDate))
            return leftDate.CompareTo(rightDate);
        return string.Compare(ToScalar(left.Value), ToScalar(right.Value), StringComparison.OrdinalIgnoreCase);
    }

    private static int CompareOrder(JsonElement? left, JsonElement right) => CompareOrder(left, (JsonElement?)right);

    private static bool Contains(JsonElement? left, JsonElement? right)
    {
        if (!left.HasValue || !right.HasValue) return false;
        if (left.Value.ValueKind == JsonValueKind.Array)
            return left.Value.EnumerateArray().Any(x => Equal(x, right.Value));
        return ToScalar(left.Value).Contains(ToScalar(right.Value), StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsEmpty(JsonElement? value) =>
        !value.HasValue || value.Value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ||
        (value.Value.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(value.Value.GetString())) ||
        (value.Value.ValueKind == JsonValueKind.Array && !value.Value.EnumerateArray().Any());

    private static bool TryDecimal(JsonElement value, out decimal number)
    {
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out number)) return true;
        return decimal.TryParse(ToScalar(value), NumberStyles.Any, CultureInfo.InvariantCulture, out number);
    }

    private static string ToScalar(JsonElement value) => value.ValueKind == JsonValueKind.String
        ? value.GetString() ?? string.Empty
        : value.ToString();
}

public static class WorkflowValueRuntimeEvaluator
{
    public static JsonNode? Evaluate(JsonNode expression, JsonElement context)
    {
        if (expression is not JsonObject obj) return null;
        var type = obj["type"]?.GetValue<string>()?.Trim();
        if (string.Equals(type, WorkflowValueExpressionTypes.Literal, StringComparison.OrdinalIgnoreCase))
            return obj["value"]?.DeepClone();
        if (string.Equals(type, WorkflowValueExpressionTypes.Ref, StringComparison.OrdinalIgnoreCase))
        {
            var reference = obj["ref"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(reference)) return null;
            var resolved = ResolveMany(context, reference);
            if (resolved.Count == 0) return null;
            if (resolved.Count == 1) return JsonNode.Parse(resolved[0].GetRawText());
            return new JsonArray(resolved.Select(x => JsonNode.Parse(x.GetRawText())).ToArray());
        }
        if (string.Equals(type, WorkflowValueExpressionTypes.Binary, StringComparison.OrdinalIgnoreCase))
        {
            var op = obj["operator"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(op) || !WorkflowValueBinaryOperators.All.Contains(op)) return null;
            var left = obj["left"] == null ? null : Evaluate(obj["left"]!, context);
            var right = obj["right"] == null ? null : Evaluate(obj["right"]!, context);
            return EvaluateBinary(op, left, right);
        }
        if (string.Equals(type, WorkflowValueExpressionTypes.Function, StringComparison.OrdinalIgnoreCase))
        {
            var name = obj["name"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(name) || !WorkflowValueFunctions.All.Contains(name)) return null;
            var args = obj["args"] as JsonArray ?? [];
            return EvaluateFunction(name, args, context);
        }
        return null;
    }

    private static JsonNode? EvaluateBinary(string op, JsonNode? left, JsonNode? right)
    {
        if (op.Equals("add", StringComparison.OrdinalIgnoreCase) &&
            (!TryDecimal(left, out var _) || !TryDecimal(right, out var _)))
            return JsonValue.Create(ToText(left) + ToText(right));
        if (!TryDecimal(left, out var a) || !TryDecimal(right, out var b)) return null;
        return op.ToLowerInvariant() switch
        {
            "add" => JsonValue.Create(a + b),
            "subtract" => JsonValue.Create(a - b),
            "multiply" => JsonValue.Create(a * b),
            "divide" => b == 0 ? null : JsonValue.Create(a / b),
            _ => null
        };
    }

    private static JsonNode? EvaluateFunction(string name, JsonArray args, JsonElement context)
    {
        var values = args.Select(x => x == null ? null : Evaluate(x, context)).ToList();
        if (name.Equals("coalesce", StringComparison.OrdinalIgnoreCase))
            return values.FirstOrDefault(x => !IsNullOrEmpty(x))?.DeepClone();
        if (name.Equals("concat", StringComparison.OrdinalIgnoreCase))
            return JsonValue.Create(string.Concat(values.Select(ToText)));
        if (name.Equals("round", StringComparison.OrdinalIgnoreCase))
        {
            if (values.Count == 0 || !TryDecimal(values[0], out var value)) return null;
            var digits = values.Count > 1 && TryDecimal(values[1], out var rawDigits) ? (int)rawDigits : 2;
            return JsonValue.Create(Math.Round(value, Math.Clamp(digits, 0, 8), MidpointRounding.AwayFromZero));
        }

        var numbers = new List<decimal>();
        foreach (var value in values) CollectNumbers(value, numbers);
        if (numbers.Count == 0) return null;
        return name.ToLowerInvariant() switch
        {
            "sum" => JsonValue.Create(numbers.Sum()),
            "avg" => JsonValue.Create(numbers.Average()),
            "min" => JsonValue.Create(numbers.Min()),
            "max" => JsonValue.Create(numbers.Max()),
            _ => null
        };
    }

    private static List<JsonElement> ResolveMany(JsonElement root, string path)
    {
        var segments = path.Split('.', StringSplitOptions.RemoveEmptyEntries);
        var current = new List<JsonElement> { root.Clone() };
        foreach (var segment in segments)
        {
            var next = new List<JsonElement>();
            foreach (var item in current)
            {
                if (item.ValueKind == JsonValueKind.Array)
                {
                    foreach (var child in item.EnumerateArray())
                        if (child.ValueKind == JsonValueKind.Object && child.TryGetProperty(segment, out var value)) next.Add(value.Clone());
                }
                else if (item.ValueKind == JsonValueKind.Object && item.TryGetProperty(segment, out var value))
                {
                    next.Add(value.Clone());
                }
            }
            current = next;
            if (current.Count == 0) break;
        }
        return current;
    }

    private static void CollectNumbers(JsonNode? node, ICollection<decimal> output)
    {
        if (node is JsonArray array)
        {
            foreach (var child in array) CollectNumbers(child, output);
            return;
        }
        if (TryDecimal(node, out var number)) output.Add(number);
    }

    private static bool TryDecimal(JsonNode? node, out decimal number)
    {
        number = 0;
        if (node == null) return false;
        if (node is JsonValue value && value.TryGetValue<decimal>(out number)) return true;
        return decimal.TryParse(ToText(node), NumberStyles.Any, CultureInfo.InvariantCulture, out number);
    }

    private static bool IsNullOrEmpty(JsonNode? node) => node == null ||
        (node is JsonValue value && value.TryGetValue<string>(out var text) && string.IsNullOrWhiteSpace(text));

    private static string ToText(JsonNode? node)
    {
        if (node == null) return string.Empty;
        if (node is JsonValue value && value.TryGetValue<string>(out var text)) return text ?? string.Empty;
        return node.ToJsonString();
    }
}


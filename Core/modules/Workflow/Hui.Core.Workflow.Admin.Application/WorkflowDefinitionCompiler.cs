using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow.Admin;

public sealed class WorkflowDefinitionCompiler(
    IEnumerable<IWorkflowBusinessContractProvider> businessContractProviders,
    IEnumerable<IWorkflowDataSourceProvider> dataSourceProviders) : ITransientDependency
{
    private readonly IReadOnlyList<IWorkflowBusinessContractProvider> _businessContractProviders = businessContractProviders.ToList();
    private readonly IReadOnlySet<string> _dataSourceCodes = dataSourceProviders
        .SelectMany(x => x.GetDefinitions())
        .Select(x => x.Code)
        .ToHashSet(StringComparer.OrdinalIgnoreCase);

    private static readonly HashSet<string> SupportedNodeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "start",
        "approval",
        "exclusiveGateway",
        "parallelGateway",
        "cc",
        "serviceTask",
        "timer",
        "end"
    };

    // Contract Snapshot 与 Runtime Definition 一样按 camelCase 固化，保持客户端读取口径一致。
    private static readonly JsonSerializerOptions ContractSnapshotSerializerOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public WorkflowCompileResult Compile(
        string applicationType,
        string? bizType,
        string? requestedContractVersion,
        string dataSchema,
        string formSchema,
        string uiSchema,
        string ruleSchema,
        string flowSchema,
        string settings)
    {
        EnsureJsonObject(dataSchema, "Data Schema");
        EnsureJsonObject(formSchema, "Form Schema");
        EnsureJsonObject(uiSchema, "UI Schema");
        EnsureJsonObject(ruleSchema, "Rule Schema");
        EnsureJsonObject(settings, "Settings");

        WorkflowBusinessContract? businessContract = null;
        if (applicationType == WorkflowApplicationTypes.Dynamic)
        {
            EnsureNotEmptyObject(dataSchema, "动态应用必须配置 Data Schema。");
            EnsureNotEmptyObject(formSchema, "动态应用必须配置 Form Schema。");
        }
        else if (applicationType == WorkflowApplicationTypes.Business)
        {
            if (string.IsNullOrWhiteSpace(bizType)) throw new UserFriendlyException("Business Bound 应用缺少 bizType。");
            var normalizedBizType = bizType.Trim().ToLowerInvariant();
            var provider = _businessContractProviders.FirstOrDefault(x => x.CanHandle(normalizedBizType));
            if (provider == null)
                throw new UserFriendlyException($"业务类型 {normalizedBizType} 尚未注册 Workflow Business Contract，不能发布。");
            businessContract = provider.GetContract(normalizedBizType);
            ValidateBusinessContract(businessContract, normalizedBizType);
            if (!string.IsNullOrWhiteSpace(requestedContractVersion) &&
                !businessContract.ContractVersion.Equals(requestedContractVersion.Trim(), StringComparison.OrdinalIgnoreCase))
                throw new UserFriendlyException($"Business Contract 版本不匹配。当前注册版本为 {businessContract.ContractVersion}。");
        }

        var schemaContext = ValidateSchemas(applicationType, dataSchema, formSchema, uiSchema, ruleSchema, businessContract);

        var runtimeDefinition = CompileFlow(flowSchema, schemaContext);
        var checksumSource = string.Join('\n',
            applicationType,
            bizType ?? string.Empty,
            businessContract?.ContractVersion ?? string.Empty,
            dataSchema,
            formSchema,
            uiSchema,
            ruleSchema,
            runtimeDefinition,
            settings);
        var checksum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(checksumSource))).ToLowerInvariant();
        var contractSnapshot = businessContract == null
            ? null
            : JsonSerializer.Serialize(businessContract, ContractSnapshotSerializerOptions);
        return new WorkflowCompileResult(runtimeDefinition, checksum, businessContract?.ContractVersion, contractSnapshot);
    }

    public void ValidateBusinessRouteRule(string bizType, string ruleSchema)
    {
        EnsureJsonObject(ruleSchema, "Workflow Route Rule");
        using var document = JsonDocument.Parse(ruleSchema);
        if (!document.RootElement.EnumerateObject().Any()) return;

        var normalizedBizType = bizType.Trim().ToLowerInvariant();
        var provider = _businessContractProviders.FirstOrDefault(x => x.CanHandle(normalizedBizType));
        if (provider == null)
            throw new UserFriendlyException($"业务类型 {normalizedBizType} 尚未注册 Workflow Business Contract，不能配置流程路由。");
        var contract = provider.GetContract(normalizedBizType);
        ValidateBusinessContract(contract, normalizedBizType);

        var allowedReferences = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "starter.userId",
            "starter.departmentId",
            "starter.organizationId",
            "system.currentDate",
            "system.currentDateTime"
        };
        foreach (var variable in contract.Variables)
        {
            allowedReferences.Add($"business.{variable.Key}");
            allowedReferences.Add($"start.{variable.Key}");
        }
        ValidateRule(JsonNode.Parse(ruleSchema)!, allowedReferences, "Workflow Route Rule");
    }

    private static void ValidateBusinessContract(WorkflowBusinessContract contract, string expectedBizType)
    {
        if (!contract.BizType.Equals(expectedBizType, StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException("Workflow Business Contract 的 bizType 与应用定义不一致。");
        if (string.IsNullOrWhiteSpace(contract.ContractVersion))
            throw new UserFriendlyException("Workflow Business Contract 缺少 contractVersion。");

        EnsureUniqueContractValues(contract.Fields.Select(x => x.Key), "业务字段 key");
        EnsureUniqueContractValues(contract.Variables.Select(x => x.Key), "业务变量 key");
        EnsureUniqueContractValues(contract.Actions.Select(x => x.Code), "业务动作 code");
        EnsureUniqueContractValues(contract.SummaryFields.Select(x => x.Key), "摘要字段 key");
    }

    private static void EnsureUniqueContractValues(IEnumerable<string> values, string name)
    {
        var list = values.Select(x => x?.Trim()).Where(x => !string.IsNullOrWhiteSpace(x)).ToList();
        if (list.Count != list.Distinct(StringComparer.OrdinalIgnoreCase).Count())
            throw new UserFriendlyException($"{name} 存在重复值。");
    }

    private static string CompileFlow(string flowSchema, WorkflowSchemaValidationContext schemaContext)
    {
        using var document = JsonDocument.Parse(flowSchema);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object)
            throw new UserFriendlyException("Flow Schema 必须是 JSON 对象。");
        if (!root.TryGetProperty("nodes", out var nodesElement) || nodesElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("Flow Schema 缺少 nodes 数组。");
        if (!root.TryGetProperty("edges", out var edgesElement) || edgesElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("Flow Schema 缺少 edges 数组。");

        var nodes = new Dictionary<string, WorkflowCompileNode>(StringComparer.OrdinalIgnoreCase);
        foreach (var nodeElement in nodesElement.EnumerateArray())
        {
            var key = GetRequiredString(nodeElement, "key", "流程节点缺少 key。");
            var type = NormalizeNodeType(GetRequiredString(nodeElement, "type", $"流程节点 {key} 缺少 type。"));
            if (!SupportedNodeTypes.Contains(type))
                throw new UserFriendlyException($"流程节点 {key} 使用了不支持的类型 {type}。");
            if (!nodes.TryAdd(key, new WorkflowCompileNode(
                    key,
                    type,
                    GetOptionalString(nodeElement, "name") ?? key,
                    CloneObject(nodeElement, "properties"))))
                throw new UserFriendlyException($"流程节点 key 重复：{key}。");
        }

        if (nodes.Count == 0) throw new UserFriendlyException("流程至少需要一个开始节点和一个结束节点。");
        var startNodes = nodes.Values.Where(x => x.Type.Equals("start", StringComparison.OrdinalIgnoreCase)).ToList();
        if (startNodes.Count != 1) throw new UserFriendlyException("流程必须且只能有一个开始节点。");
        if (!nodes.Values.Any(x => x.Type.Equals("end", StringComparison.OrdinalIgnoreCase)))
            throw new UserFriendlyException("流程至少需要一个结束节点。");

        var edges = new List<WorkflowCompileEdge>();
        var edgeKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var edgePairs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var edgeIndex = 0;
        foreach (var edgeElement in edgesElement.EnumerateArray())
        {
            var source = GetRequiredString(edgeElement, "source", "流程连线缺少 source。");
            var target = GetRequiredString(edgeElement, "target", "流程连线缺少 target。");
            if (!nodes.ContainsKey(source)) throw new UserFriendlyException($"流程连线来源节点不存在：{source}。");
            if (!nodes.ContainsKey(target)) throw new UserFriendlyException($"流程连线目标节点不存在：{target}。");
            if (source.Equals(target, StringComparison.OrdinalIgnoreCase))
                throw new UserFriendlyException($"流程节点 {source} 不能连接到自身。");
            var pairKey = $"{source}->{target}";
            if (!edgePairs.Add(pairKey))
                throw new UserFriendlyException($"流程存在重复连线：{pairKey}。");

            var key = GetOptionalString(edgeElement, "key") ?? $"edge-{++edgeIndex}";
            if (!edgeKeys.Add(key)) throw new UserFriendlyException($"流程连线 key 重复：{key}。");
            var rule = CloneObject(edgeElement, "rule");
            if (rule is JsonObject ruleObject && ruleObject.Count > 0)
                ValidateRule(ruleObject, schemaContext.AllowedRuleReferences, $"连线 {key}");

            edges.Add(new WorkflowCompileEdge(
                key,
                source,
                target,
                rule,
                GetOptionalBool(edgeElement, "isDefault"),
                GetOptionalInt(edgeElement, "priority")));
        }

        ValidateExclusiveGateways(nodes, edges);
        ValidateTopology(nodes, edges, startNodes[0].Key);
        ValidateNodeContracts(nodes.Values, schemaContext);

        var requiredCapabilities = nodes.Values
            .Select(x => x.Type)
            .Where(x => x is "parallelGateway" or "serviceTask" or "timer" or "cc")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
            .Select(x => (JsonNode?)JsonValue.Create(x))
            .ToArray();

        var runtime = new JsonObject
        {
            ["schemaVersion"] = 1,
            ["requiredCapabilities"] = new JsonArray(requiredCapabilities),
            ["nodes"] = new JsonArray(nodes.Values.Select(node =>
            {
                var json = new JsonObject
                {
                    ["key"] = node.Key,
                    ["type"] = node.Type,
                    ["name"] = node.Name,
                    ["properties"] = node.Properties
                };
                return (JsonNode?)json;
            }).ToArray()),
            ["edges"] = new JsonArray(edges.Select(edge =>
            {
                var json = new JsonObject
                {
                    ["key"] = edge.Key,
                    ["source"] = edge.Source,
                    ["target"] = edge.Target,
                    ["rule"] = edge.Rule,
                    ["isDefault"] = edge.IsDefault,
                    ["priority"] = edge.Priority
                };
                return (JsonNode?)json;
            }).ToArray())
        };
        return runtime.ToJsonString(new JsonSerializerOptions { WriteIndented = false });
    }

    private WorkflowSchemaValidationContext ValidateSchemas(
        string applicationType,
        string dataSchema,
        string formSchema,
        string uiSchema,
        string ruleSchema,
        WorkflowBusinessContract? businessContract)
    {
        var fields = applicationType == WorkflowApplicationTypes.Dynamic
            ? ValidateDynamicDataSchema(dataSchema)
            : businessContract!.Fields.ToDictionary(x => x.Key, x => x.DataType, StringComparer.OrdinalIgnoreCase);

        if (applicationType == WorkflowApplicationTypes.Dynamic)
        {
            var componentIds = ValidateFormSchema(formSchema, fields);
            ValidateUiSchema(uiSchema, componentIds);
        }

        var flowReferences = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "starter.userId",
            "starter.departmentId",
            "starter.organizationId",
            "process.priority",
            "process.starterId",
            "system.currentDate",
            "system.currentDateTime"
        };
        var formRuleReferences = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "starter.userId",
            "starter.departmentId",
            "starter.organizationId",
            "system.currentDate",
            "system.currentDateTime"
        };

        if (applicationType == WorkflowApplicationTypes.Dynamic)
        {
            foreach (var key in fields.Keys.Where(x => !x.Contains('.')))
            {
                flowReferences.Add($"form.{key}");
                formRuleReferences.Add($"form.{key}");
            }
        }
        else
        {
            foreach (var variable in businessContract!.Variables)
            {
                flowReferences.Add($"business.{variable.Key}");
                flowReferences.Add($"start.{variable.Key}");
            }
        }

        ValidateRuleSchema(
            ruleSchema,
            applicationType == WorkflowApplicationTypes.Dynamic ? formRuleReferences : flowReferences,
            fields.Keys.ToHashSet(StringComparer.OrdinalIgnoreCase));
        return new WorkflowSchemaValidationContext(
            fields.Keys.ToHashSet(StringComparer.OrdinalIgnoreCase),
            flowReferences,
            businessContract?.Fields
                .Where(x => !x.TaskEditable)
                .Select(x => x.Key)
                .ToHashSet(StringComparer.OrdinalIgnoreCase) ?? new HashSet<string>(StringComparer.OrdinalIgnoreCase),
            businessContract?.Actions.Select(x => x.Code).ToHashSet(StringComparer.OrdinalIgnoreCase) ??
            new HashSet<string>(StringComparer.OrdinalIgnoreCase));
    }

    private static Dictionary<string, string> ValidateDynamicDataSchema(string dataSchema)
    {
        using var document = JsonDocument.Parse(dataSchema);
        var root = document.RootElement;
        if (!root.TryGetProperty("fields", out var fieldsElement) || fieldsElement.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("Dynamic Data Schema 必须包含 fields 数组。");

        var fields = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var ids = new HashSet<Guid>();
        foreach (var field in fieldsElement.EnumerateArray())
            CollectDynamicField(field, null, fields, ids);
        if (fields.Count == 0) throw new UserFriendlyException("Dynamic Data Schema 至少需要一个字段。");
        ValidateComputedFields(fieldsElement, fields);
        return fields;
    }

    private static void CollectDynamicField(
        JsonElement field,
        string? parentKey,
        IDictionary<string, string> fields,
        ISet<Guid> ids)
    {
        var idText = GetRequiredString(field, "id", "动态表单字段缺少稳定 id。");
        if (!Guid.TryParse(idText, out var id)) throw new UserFriendlyException($"动态表单字段 id 不是有效 GUID：{idText}。");
        if (!ids.Add(id)) throw new UserFriendlyException($"动态表单字段 id 重复：{idText}。");
        var key = GetRequiredString(field, "key", "动态表单字段缺少 key。");
        var type = GetRequiredString(field, "type", $"动态表单字段 {key} 缺少 type。").ToLowerInvariant();
        var fullKey = string.IsNullOrWhiteSpace(parentKey) ? key : $"{parentKey}.{key}";
        if (!WorkflowDataTypes.All.Contains(type, StringComparer.OrdinalIgnoreCase))
            throw new UserFriendlyException($"动态表单字段 {fullKey} 使用了不支持的数据类型 {type}。");
        if (!string.IsNullOrWhiteSpace(parentKey) &&
            field.TryGetProperty("computed", out var nestedComputed) &&
            nestedComputed.ValueKind == JsonValueKind.Object)
            throw new UserFriendlyException($"第一版计算字段只支持顶层字段，不能配置在 {fullKey}。请在顶层定义汇总字段。");
        if (!fields.TryAdd(fullKey, type)) throw new UserFriendlyException($"动态表单字段 key 重复：{fullKey}。");

        if (field.TryGetProperty("children", out var children) && children.ValueKind == JsonValueKind.Array)
        {
            foreach (var child in children.EnumerateArray()) CollectDynamicField(child, fullKey, fields, ids);
        }
    }

    private static void ValidateComputedFields(JsonElement fieldsElement, IReadOnlyDictionary<string, string> fields)
    {
        var computed = new Dictionary<string, JsonNode>(StringComparer.OrdinalIgnoreCase);
        foreach (var field in fieldsElement.EnumerateArray())
        {
            var key = GetRequiredString(field, "key", "动态表单字段缺少 key。");
            if (!field.TryGetProperty("computed", out var expression) || expression.ValueKind != JsonValueKind.Object) continue;
            computed[key] = JsonNode.Parse(expression.GetRawText())!;
        }
        if (computed.Count == 0) return;

        var dependencies = computed.Keys.ToDictionary(x => x, _ => new HashSet<string>(StringComparer.OrdinalIgnoreCase), StringComparer.OrdinalIgnoreCase);
        foreach (var item in computed)
            ValidateValueExpression(item.Value, fields, dependencies[item.Key], $"计算字段 {item.Key}");

        var visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var active = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var key in computed.Keys) EnsureComputedAcyclic(key, computed.Keys.ToHashSet(StringComparer.OrdinalIgnoreCase), dependencies, visited, active);
    }

    private static void ValidateValueExpression(
        JsonNode node,
        IReadOnlyDictionary<string, string> fields,
        ISet<string> dependencies,
        string scope)
    {
        if (node is not JsonObject obj) throw new UserFriendlyException($"{scope} 的 Value AST 必须是对象。");
        var type = obj["type"]?.GetValue<string>()?.Trim();
        if (string.Equals(type, WorkflowValueExpressionTypes.Literal, StringComparison.OrdinalIgnoreCase)) return;
        if (string.Equals(type, WorkflowValueExpressionTypes.Ref, StringComparison.OrdinalIgnoreCase))
        {
            var reference = obj["ref"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(reference) || !reference.StartsWith("form.", StringComparison.OrdinalIgnoreCase))
                throw new UserFriendlyException($"{scope} 只允许引用 form.* 字段。");
            var fieldKey = reference[5..];
            if (!fields.ContainsKey(fieldKey)) throw new UserFriendlyException($"{scope} 引用了不存在的字段 {fieldKey}。");
            dependencies.Add(fieldKey.Split('.')[0]);
            return;
        }
        if (string.Equals(type, WorkflowValueExpressionTypes.Binary, StringComparison.OrdinalIgnoreCase))
        {
            var op = obj["operator"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(op) || !WorkflowValueBinaryOperators.All.Contains(op))
                throw new UserFriendlyException($"{scope} 使用了不支持的二元操作 {op ?? "<empty>"}。");
            if (obj["left"] == null || obj["right"] == null) throw new UserFriendlyException($"{scope} 的二元表达式缺少 left / right。");
            ValidateValueExpression(obj["left"]!, fields, dependencies, scope);
            ValidateValueExpression(obj["right"]!, fields, dependencies, scope);
            return;
        }
        if (string.Equals(type, WorkflowValueExpressionTypes.Function, StringComparison.OrdinalIgnoreCase))
        {
            var name = obj["name"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(name) || !WorkflowValueFunctions.All.Contains(name))
                throw new UserFriendlyException($"{scope} 使用了不支持的函数 {name ?? "<empty>"}。");
            if (obj["args"] is not JsonArray args) throw new UserFriendlyException($"{scope} 的函数 args 必须是数组。");
            foreach (var arg in args) if (arg != null) ValidateValueExpression(arg, fields, dependencies, scope);
            return;
        }
        throw new UserFriendlyException($"{scope} 使用了不支持的 Value AST 类型 {type ?? "<empty>"}。");
    }

    private static void EnsureComputedAcyclic(
        string key,
        IReadOnlySet<string> computedKeys,
        IReadOnlyDictionary<string, HashSet<string>> dependencies,
        ISet<string> visited,
        ISet<string> active)
    {
        if (active.Contains(key)) throw new UserFriendlyException($"计算字段存在循环依赖：{key}。");
        if (!visited.Add(key)) return;
        active.Add(key);
        foreach (var dependency in dependencies[key].Where(computedKeys.Contains))
            EnsureComputedAcyclic(dependency, computedKeys, dependencies, visited, active);
        active.Remove(key);
    }

    private HashSet<string> ValidateFormSchema(string formSchema, IReadOnlyDictionary<string, string> fields)
    {
        using var document = JsonDocument.Parse(formSchema);
        var root = document.RootElement;
        if (!root.TryGetProperty("components", out var components) || components.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("Dynamic Form Schema 必须包含 components 数组。");
        var componentIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var component in components.EnumerateArray()) ValidateFormComponent(component, fields, componentIds);
        return componentIds;
    }

    private void ValidateFormComponent(
        JsonElement component,
        IReadOnlyDictionary<string, string> fields,
        ISet<string> componentIds)
    {
        var id = GetRequiredString(component, "id", "表单组件缺少 id。");
        if (!componentIds.Add(id)) throw new UserFriendlyException($"表单组件 id 重复：{id}。");
        var type = GetRequiredString(component, "type", $"表单组件 {id} 缺少 type。");
        var control = WorkflowFormControlTypes.All.FirstOrDefault(x => x.Type.Equals(type, StringComparison.OrdinalIgnoreCase));
        if (control == null) throw new UserFriendlyException($"表单组件 {id} 使用了不支持的控件类型 {type}。");

        if (!type.Equals("description", StringComparison.OrdinalIgnoreCase))
        {
            var fieldKey = GetRequiredString(component, "fieldKey", $"表单组件 {id} 缺少 fieldKey。");
            if (!fields.ContainsKey(fieldKey)) throw new UserFriendlyException($"表单组件 {id} 引用了不存在的数据字段 {fieldKey}。");
            EnsureControlDataType(type, fields[fieldKey], id);
            if (type.Equals("detailGrid", StringComparison.OrdinalIgnoreCase) &&
                !fields[fieldKey].Equals(WorkflowDataTypes.Array, StringComparison.OrdinalIgnoreCase))
                throw new UserFriendlyException($"明细表格 {id} 必须绑定 array 类型字段。");

            if (type.Equals("detailGrid", StringComparison.OrdinalIgnoreCase))
            {
                if (!component.TryGetProperty("columns", out var columns) ||
                    columns.ValueKind != JsonValueKind.Array ||
                    !columns.EnumerateArray().Any())
                    throw new UserFriendlyException($"明细表格 {id} 至少需要一列。");
                var columnKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var column in columns.EnumerateArray())
                {
                    var columnKey = GetRequiredString(column, "fieldKey", $"明细表格 {id} 存在缺少 fieldKey 的列。");
                    if (!columnKeys.Add(columnKey)) throw new UserFriendlyException($"明细表格 {id} 的列 {columnKey} 重复。");
                    var fullKey = columnKey.StartsWith($"{fieldKey}.", StringComparison.OrdinalIgnoreCase)
                        ? columnKey
                        : $"{fieldKey}.{columnKey}";
                    if (!fields.ContainsKey(fullKey))
                        throw new UserFriendlyException($"明细表格 {id} 的列 {columnKey} 未在 Data Schema 中定义。");
                }
            }
        }

        if (component.TryGetProperty("dataSource", out var dataSource) && dataSource.ValueKind != JsonValueKind.Null)
        {
            if (!control.SupportsDataSource) throw new UserFriendlyException($"控件 {type} 不支持 dataSource。");
            var code = dataSource.ValueKind == JsonValueKind.String
                ? dataSource.GetString()
                : dataSource.ValueKind == JsonValueKind.Object && dataSource.TryGetProperty("code", out var codeElement)
                    ? codeElement.GetString()
                    : null;
            if (!string.Equals(code, "static", StringComparison.OrdinalIgnoreCase) &&
                (string.IsNullOrWhiteSpace(code) || !_dataSourceCodes.Contains(code)))
                throw new UserFriendlyException($"表单组件 {id} 使用了未注册的数据源 {code ?? "<empty>"}。");
        }

        if (component.TryGetProperty("children", out _))
            throw new UserFriendlyException($"Form Schema 控件 {id} 不允许包含布局 children，布局请放到 UI Schema。");
    }

    private static void EnsureControlDataType(string controlType, string dataType, string componentId)
    {
        static bool Is(string value, params string[] types) =>
            types.Any(x => x.Equals(value, StringComparison.OrdinalIgnoreCase));

        var valid = controlType.ToLowerInvariant() switch
        {
            "text" or "textarea" or "richtext" or "time" => Is(dataType, WorkflowDataTypes.String),
            "number" => Is(dataType, WorkflowDataTypes.Number, WorkflowDataTypes.Decimal),
            "currency" or "percentage" => Is(dataType, WorkflowDataTypes.Decimal, WorkflowDataTypes.Number),
            "date" => Is(dataType, WorkflowDataTypes.Date),
            "datetime" => Is(dataType, WorkflowDataTypes.DateTime),
            "daterange" or "checkbox" or "attachment" or "image" or "detailgrid" => Is(dataType, WorkflowDataTypes.Array),
            "switch" => Is(dataType, WorkflowDataTypes.Boolean),
            "userpicker" or "departmentpicker" or "organizationpicker" or "entitypicker" => Is(dataType, WorkflowDataTypes.Guid),
            "select" or "radio" => Is(
                dataType,
                WorkflowDataTypes.String,
                WorkflowDataTypes.Guid,
                WorkflowDataTypes.Number,
                WorkflowDataTypes.Decimal),
            _ => true
        };
        if (!valid)
            throw new UserFriendlyException($"表单组件 {componentId} 的控件 {controlType} 与字段类型 {dataType} 不兼容。");
    }

    private static void ValidateUiSchema(string uiSchema, IReadOnlySet<string> componentIds)
    {
        using var document = JsonDocument.Parse(uiSchema);
        var root = document.RootElement;
        if (!root.TryGetProperty("layout", out var layout) || layout.ValueKind != JsonValueKind.Array)
            throw new UserFriendlyException("Dynamic UI Schema 必须包含 layout 数组。");

        var layoutIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var referencedComponents = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var node in layout.EnumerateArray())
            ValidateUiNode(node, layoutIds, componentIds, referencedComponents, null);

        var missing = componentIds.Where(x => !referencedComponents.Contains(x)).ToList();
        if (missing.Count > 0)
            throw new UserFriendlyException($"UI Schema 未布局以下表单组件：{string.Join("、", missing)}。");
    }

    private static void ValidateUiNode(
        JsonElement node,
        ISet<string> layoutIds,
        IReadOnlySet<string> componentIds,
        ISet<string> referencedComponents,
        string? parentType)
    {
        var id = GetRequiredString(node, "id", "UI 布局节点缺少 id。");
        if (!layoutIds.Add(id)) throw new UserFriendlyException($"UI 布局节点 id 重复：{id}。");
        var type = GetRequiredString(node, "type", $"UI 布局节点 {id} 缺少 type。").ToLowerInvariant();
        if (!WorkflowUiLayoutTypes.All.Contains(type))
            throw new UserFriendlyException($"UI 布局节点 {id} 使用了不支持的类型 {type}。");

        if (parentType?.Equals("tabs", StringComparison.OrdinalIgnoreCase) == true &&
            !type.Equals("tab", StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException($"tabs 节点 {id} 的直接子节点必须是 tab。");
        if (type.Equals("tab", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(parentType, "tabs", StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException($"tab 节点 {id} 必须放在 tabs 下。");

        if (node.TryGetProperty("span", out var spanElement) &&
            (!spanElement.TryGetInt32(out var span) || span is < 1 or > 24))
            throw new UserFriendlyException($"UI 布局节点 {id} 的 span 必须在 1～24 之间。");

        if (type.Equals("field", StringComparison.OrdinalIgnoreCase))
        {
            var componentId = GetRequiredString(node, "componentId", $"UI field 节点 {id} 缺少 componentId。");
            if (!componentIds.Contains(componentId))
                throw new UserFriendlyException($"UI field 节点 {id} 引用了不存在的组件 {componentId}。");
            if (!referencedComponents.Add(componentId))
                throw new UserFriendlyException($"表单组件 {componentId} 在 UI Schema 中被重复布局。");
        }

        if (node.TryGetProperty("children", out var children))
        {
            if (type is "field" or "divider")
                throw new UserFriendlyException($"UI 布局节点 {id} 不允许包含 children。");
            if (children.ValueKind != JsonValueKind.Array)
                throw new UserFriendlyException($"UI 布局节点 {id} 的 children 必须是数组。");
            foreach (var child in children.EnumerateArray())
                ValidateUiNode(child, layoutIds, componentIds, referencedComponents, type);
        }
        else if (type is "section" or "group" or "tabs" or "tab")
        {
            throw new UserFriendlyException($"UI 布局节点 {id} 必须包含 children。");
        }
    }

    private static void ValidateRuleSchema(
        string ruleSchema,
        IReadOnlySet<string> allowedReferences,
        IReadOnlySet<string> fieldKeys)
    {
        using var document = JsonDocument.Parse(ruleSchema);
        var root = document.RootElement;
        if (!root.TryGetProperty("rules", out var rules)) return;
        if (rules.ValueKind != JsonValueKind.Array) throw new UserFriendlyException("Rule Schema 的 rules 必须是数组。");
        foreach (var rule in rules.EnumerateArray())
        {
            var id = GetOptionalString(rule, "id") ?? "<unnamed>";
            if (!rule.TryGetProperty("when", out var when) || when.ValueKind != JsonValueKind.Object)
                throw new UserFriendlyException($"表单规则 {id} 缺少 when 条件。");
            ValidateRule(JsonNode.Parse(when.GetRawText())!, allowedReferences, $"表单规则 {id}");

            if (!rule.TryGetProperty("actions", out var actions) || actions.ValueKind != JsonValueKind.Array || !actions.EnumerateArray().Any())
                throw new UserFriendlyException($"表单规则 {id} 至少需要一个 action。");
            foreach (var action in actions.EnumerateArray()) ValidateFormRuleAction(action, fieldKeys, id);
        }
    }

    private static void ValidateFormRuleAction(JsonElement action, IReadOnlySet<string> fieldKeys, string ruleId)
    {
        var type = GetRequiredString(action, "type", $"表单规则 {ruleId} 的 action 缺少 type。");
        if (!WorkflowFormRuleActionTypes.All.Contains(type))
            throw new UserFriendlyException($"表单规则 {ruleId} 使用了不支持的 action {type}。");
        var target = GetRequiredString(action, "target", $"表单规则 {ruleId} 的 action 缺少 target。");
        if (!fieldKeys.Contains(target))
            throw new UserFriendlyException($"表单规则 {ruleId} 的 action 引用了不存在的字段 {target}。");

        if (!type.Equals(WorkflowFormRuleActionTypes.ClearValue, StringComparison.OrdinalIgnoreCase))
        {
            if (!action.TryGetProperty("value", out var value) || value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                throw new UserFriendlyException($"表单规则 {ruleId} 的 {type} action 必须提供 boolean value。");
        }
    }

    private static void ValidateRule(JsonNode node, IReadOnlySet<string> allowedReferences, string scope)
    {
        if (node is not JsonObject obj) throw new UserFriendlyException($"{scope} 的规则必须是对象。");
        var type = obj["type"]?.GetValue<string>()?.Trim();
        if (string.Equals(type, WorkflowRuleExpressionTypes.Always, StringComparison.OrdinalIgnoreCase)) return;

        if (string.Equals(type, WorkflowRuleExpressionTypes.Group, StringComparison.OrdinalIgnoreCase))
        {
            var logic = obj["logic"]?.GetValue<string>()?.Trim().ToLowerInvariant();
            if (logic is not ("and" or "or")) throw new UserFriendlyException($"{scope} 的规则组 logic 只支持 and / or。");
            if (obj["children"] is not JsonArray children || children.Count == 0)
                throw new UserFriendlyException($"{scope} 的规则组不能为空。");
            foreach (var child in children) if (child != null) ValidateRule(child, allowedReferences, scope);
            return;
        }

        if (string.Equals(type, WorkflowRuleExpressionTypes.Not, StringComparison.OrdinalIgnoreCase))
        {
            if (obj["children"] is not JsonArray children || children.Count != 1 || children[0] == null)
                throw new UserFriendlyException($"{scope} 的 not 规则必须且只能有一个子条件。");
            ValidateRule(children[0]!, allowedReferences, scope);
            return;
        }

        if (!string.Equals(type, WorkflowRuleExpressionTypes.Condition, StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException($"{scope} 使用了不支持的规则类型 {type ?? "<empty>"}。");

        var left = obj["left"]?.GetValue<string>()?.Trim();
        if (string.IsNullOrWhiteSpace(left) || !allowedReferences.Contains(left))
            throw new UserFriendlyException($"{scope} 引用了未注册的变量 {left ?? "<empty>"}。");
        var op = obj["operator"]?.GetValue<string>()?.Trim();
        if (string.IsNullOrWhiteSpace(op) || !WorkflowRuleOperators.All.Contains(op))
            throw new UserFriendlyException($"{scope} 使用了不支持的操作符 {op ?? "<empty>"}。");

        if (op.Equals("isEmpty", StringComparison.OrdinalIgnoreCase) ||
            op.Equals("isNotEmpty", StringComparison.OrdinalIgnoreCase)) return;
        if (obj["right"] is not JsonObject right) throw new UserFriendlyException($"{scope} 缺少 right 操作数。");
        var rightType = right["type"]?.GetValue<string>()?.Trim();
        if (string.Equals(rightType, WorkflowRuleOperandTypes.Ref, StringComparison.OrdinalIgnoreCase))
        {
            var reference = right["ref"]?.GetValue<string>()?.Trim();
            if (string.IsNullOrWhiteSpace(reference) || !allowedReferences.Contains(reference))
                throw new UserFriendlyException($"{scope} 右值引用了未注册变量 {reference ?? "<empty>"}。");
        }
        else if (!string.Equals(rightType, WorkflowRuleOperandTypes.Literal, StringComparison.OrdinalIgnoreCase))
        {
            throw new UserFriendlyException($"{scope} 的 right.type 只支持 literal / ref。");
        }
    }

    private static void ValidateNodeContracts(
        IEnumerable<WorkflowCompileNode> nodes,
        WorkflowSchemaValidationContext context)
    {
        foreach (var node in nodes)
        {
            if (node.Type.Equals("approval", StringComparison.OrdinalIgnoreCase))
            {
                var assigneeType = node.Properties["assigneeType"]?.GetValue<string>()?.Trim().ToLowerInvariant();
                var roleId = node.Properties["roleId"]?.GetValue<string>()?.Trim();
                var userIds = node.Properties["userIds"] as JsonArray;
                var hasRole = Guid.TryParse(roleId, out var roleGuid) && roleGuid != Guid.Empty;
                var hasUsers = userIds is { Count: > 0 } && userIds.All(item =>
                    item is JsonValue value && value.TryGetValue<string>(out var text)
                    && Guid.TryParse(text, out var userGuid) && userGuid != Guid.Empty);

                if (assigneeType == "role" && !hasRole)
                    throw new UserFriendlyException($"审批节点 {node.Name} 必须选择审批角色。");
                if (assigneeType == "users" && !hasUsers)
                    throw new UserFriendlyException($"审批节点 {node.Name} 必须至少选择一名审批人。");
                if (string.IsNullOrWhiteSpace(assigneeType) && !hasRole && !hasUsers)
                    throw new UserFriendlyException($"审批节点 {node.Name} 未配置审批人。");
                if (!string.IsNullOrWhiteSpace(assigneeType) && assigneeType is not ("role" or "users"))
                    throw new UserFriendlyException($"审批节点 {node.Name} 的审批人类型暂只支持 role / users。");

                var approvalMode = node.Properties["approvalMode"]?.GetValue<string>()?.Trim().ToLowerInvariant();
                if (!string.IsNullOrWhiteSpace(approvalMode) && approvalMode is not ("any" or "all"))
                    throw new UserFriendlyException($"审批节点 {node.Name} 的多人审批方式暂只支持 any / all。");
            }

            if (node.Properties["fieldPermissions"] is JsonObject permissions)
            {
                foreach (var item in permissions)
                {
                    if (!context.FieldKeys.Contains(item.Key))
                        throw new UserFriendlyException($"节点 {node.Name} 配置了不存在的字段权限 {item.Key}。");
                    var mode = item.Value?.GetValue<string>()?.Trim().ToLowerInvariant();
                    if (mode is not ("edit" or "readonly" or "hidden"))
                        throw new UserFriendlyException($"节点 {node.Name} 字段 {item.Key} 的权限只支持 edit / readonly / hidden。");
                    if (mode == "edit" && context.NonEditableFieldKeys.Contains(item.Key))
                        throw new UserFriendlyException($"节点 {node.Name} 字段 {item.Key} 不允许配置为可编辑。");
                }
            }

            if (node.Properties["businessActions"] is JsonArray actions)
            {
                foreach (var action in actions)
                {
                    var code = action?.GetValue<string>()?.Trim();
                    if (string.IsNullOrWhiteSpace(code) || !context.BusinessActionCodes.Contains(code))
                        throw new UserFriendlyException($"节点 {node.Name} 配置了未注册的业务动作 {code ?? "<empty>"}。");
                }
            }
        }
    }

    private static void ValidateExclusiveGateways(
        IReadOnlyDictionary<string, WorkflowCompileNode> nodes,
        IReadOnlyCollection<WorkflowCompileEdge> edges)
    {
        foreach (var gateway in nodes.Values.Where(x => x.Type.Equals("exclusiveGateway", StringComparison.OrdinalIgnoreCase)))
        {
            var outgoing = edges.Where(x => x.Source.Equals(gateway.Key, StringComparison.OrdinalIgnoreCase)).ToList();
            if (outgoing.Count == 0) continue;

            var defaultEdges = outgoing.Where(x => x.IsDefault).ToList();
            if (defaultEdges.Count != 1)
                throw new UserFriendlyException($"条件网关 {gateway.Name} 必须且只能配置一条兜底分支。");

            if (defaultEdges[0].Rule is JsonObject defaultRule && defaultRule.Count > 0)
                throw new UserFriendlyException($"条件网关 {gateway.Name} 的兜底分支不能再配置条件。");

            var normalEdges = outgoing.Where(x => !x.IsDefault).ToList();
            foreach (var edge in normalEdges)
            {
                if (edge.Rule is not JsonObject rule || rule.Count == 0)
                    throw new UserFriendlyException($"条件网关 {gateway.Name} 的普通分支必须配置条件。");
                if (edge.Priority < 1)
                    throw new UserFriendlyException($"条件网关 {gateway.Name} 的分支优先级必须大于 0。");
            }

            var duplicatePriority = normalEdges
                .GroupBy(x => x.Priority)
                .FirstOrDefault(x => x.Count() > 1);
            if (duplicatePriority != null)
                throw new UserFriendlyException($"条件网关 {gateway.Name} 的普通分支优先级不能重复：{duplicatePriority.Key}。");
        }
    }

    private static void ValidateTopology(
        IReadOnlyDictionary<string, WorkflowCompileNode> nodes,
        IReadOnlyCollection<WorkflowCompileEdge> edges,
        string startKey)
    {
        var incoming = nodes.Keys.ToDictionary(x => x, _ => 0, StringComparer.OrdinalIgnoreCase);
        var outgoing = nodes.Keys.ToDictionary(x => x, _ => new List<string>(), StringComparer.OrdinalIgnoreCase);
        foreach (var edge in edges)
        {
            incoming[edge.Target]++;
            outgoing[edge.Source].Add(edge.Target);
        }

        foreach (var node in nodes.Values)
        {
            if (node.Type.Equals("start", StringComparison.OrdinalIgnoreCase) && incoming[node.Key] != 0)
                throw new UserFriendlyException("开始节点不能有入线。");
            if (node.Type.Equals("start", StringComparison.OrdinalIgnoreCase) && outgoing[node.Key].Count != 1)
                throw new UserFriendlyException("开始节点必须且只能有一条出线。");
            if (node.Type.Equals("end", StringComparison.OrdinalIgnoreCase) && outgoing[node.Key].Count != 0)
                throw new UserFriendlyException($"结束节点 {node.Name} 不能有出线。");
            if (!node.Type.Equals("start", StringComparison.OrdinalIgnoreCase) && incoming[node.Key] == 0)
                throw new UserFriendlyException($"流程节点 {node.Name} 没有入线。");
            if (!node.Type.Equals("end", StringComparison.OrdinalIgnoreCase) && outgoing[node.Key].Count == 0)
                throw new UserFriendlyException($"流程节点 {node.Name} 没有出线。");
            if (node.Type.Equals("exclusiveGateway", StringComparison.OrdinalIgnoreCase) && outgoing[node.Key].Count < 2)
                throw new UserFriendlyException($"条件网关 {node.Name} 至少需要两个出口。");
            if ((node.Type is "approval" or "cc" or "serviceTask" or "timer") && outgoing[node.Key].Count != 1)
                throw new UserFriendlyException($"流程节点 {node.Name} 必须且只能有一条出线，需要分支时请使用网关。");

            if (node.Type.Equals("parallelGateway", StringComparison.OrdinalIgnoreCase))
            {
                var mode = node.Properties["mode"]?.GetValue<string>()?.Trim().ToLowerInvariant();
                if (mode == "split" && (incoming[node.Key] != 1 || outgoing[node.Key].Count < 2))
                    throw new UserFriendlyException($"并行分流节点 {node.Name} 必须一条入线、至少两条出线。");
                if (mode == "join" && (incoming[node.Key] < 2 || outgoing[node.Key].Count != 1))
                    throw new UserFriendlyException($"并行汇聚节点 {node.Name} 必须至少两条入线、一条出线。");
                if (mode is not ("split" or "join"))
                    throw new UserFriendlyException($"并行网关 {node.Name} 必须明确 mode=split 或 join。");
            }
        }

        var visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var queue = new Queue<string>();
        queue.Enqueue(startKey);
        while (queue.Count > 0)
        {
            var current = queue.Dequeue();
            if (!visited.Add(current)) continue;
            foreach (var target in outgoing[current]) queue.Enqueue(target);
        }

        var unreachable = nodes.Values.Where(x => !visited.Contains(x.Key)).Select(x => x.Name).ToList();
        if (unreachable.Count > 0)
            throw new UserFriendlyException($"流程存在从开始节点不可达的节点：{string.Join("、", unreachable)}。");

        EnsureAcyclic(outgoing, startKey, new HashSet<string>(StringComparer.OrdinalIgnoreCase), new HashSet<string>(StringComparer.OrdinalIgnoreCase));

        var reverse = nodes.Keys.ToDictionary(x => x, _ => new List<string>(), StringComparer.OrdinalIgnoreCase);
        foreach (var edge in edges) reverse[edge.Target].Add(edge.Source);
        var canReachEnd = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var reverseQueue = new Queue<string>(nodes.Values
            .Where(x => x.Type.Equals("end", StringComparison.OrdinalIgnoreCase))
            .Select(x => x.Key));
        while (reverseQueue.Count > 0)
        {
            var current = reverseQueue.Dequeue();
            if (!canReachEnd.Add(current)) continue;
            foreach (var source in reverse[current]) reverseQueue.Enqueue(source);
        }

        var deadEnds = nodes.Values.Where(x => !canReachEnd.Contains(x.Key)).Select(x => x.Name).ToList();
        if (deadEnds.Count > 0)
            throw new UserFriendlyException($"流程存在无法抵达结束节点的路径：{string.Join("、", deadEnds)}。");
    }

    private static void EnsureAcyclic(
        IReadOnlyDictionary<string, List<string>> outgoing,
        string node,
        HashSet<string> visited,
        HashSet<string> active)
    {
        if (active.Contains(node))
            throw new UserFriendlyException("流程定义存在循环连线。退回/重开节点应使用运行时动作，不应通过流程图环路表达。");
        if (!visited.Add(node)) return;
        active.Add(node);
        foreach (var target in outgoing[node]) EnsureAcyclic(outgoing, target, visited, active);
        active.Remove(node);
    }

    private static void EnsureJsonObject(string json, string name)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            if (document.RootElement.ValueKind != JsonValueKind.Object)
                throw new UserFriendlyException($"{name} 必须是 JSON 对象。");
        }
        catch (JsonException)
        {
            throw new UserFriendlyException($"{name} 不是有效 JSON。");
        }
    }

    private static void EnsureNotEmptyObject(string json, string message)
    {
        using var document = JsonDocument.Parse(json);
        if (!document.RootElement.EnumerateObject().Any()) throw new UserFriendlyException(message);
    }

    private static string GetRequiredString(JsonElement element, string name, string message) =>
        GetOptionalString(element, name) is { Length: > 0 } value ? value : throw new UserFriendlyException(message);

    private static string? GetOptionalString(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(name, out var value) &&
        value.ValueKind == JsonValueKind.String
            ? value.GetString()?.Trim()
            : null;

    private static bool GetOptionalBool(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(name, out var value) &&
        value.ValueKind == JsonValueKind.True;

    private static int GetOptionalInt(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(name, out var value) &&
        value.TryGetInt32(out var result)
            ? result
            : 0;

    private static JsonNode CloneObject(JsonElement element, string name)
    {
        if (element.ValueKind != JsonValueKind.Object ||
            !element.TryGetProperty(name, out var value) ||
            value.ValueKind != JsonValueKind.Object)
            return new JsonObject();
        return JsonNode.Parse(value.GetRawText()) ?? new JsonObject();
    }

    private static string NormalizeNodeType(string value)
    {
        if (value.Equals("start", StringComparison.OrdinalIgnoreCase)) return "start";
        if (value.Equals("approval", StringComparison.OrdinalIgnoreCase)) return "approval";
        if (value.Equals("exclusiveGateway", StringComparison.OrdinalIgnoreCase)) return "exclusiveGateway";
        if (value.Equals("parallelGateway", StringComparison.OrdinalIgnoreCase)) return "parallelGateway";
        if (value.Equals("cc", StringComparison.OrdinalIgnoreCase)) return "cc";
        if (value.Equals("serviceTask", StringComparison.OrdinalIgnoreCase)) return "serviceTask";
        if (value.Equals("timer", StringComparison.OrdinalIgnoreCase)) return "timer";
        if (value.Equals("end", StringComparison.OrdinalIgnoreCase)) return "end";
        return value;
    }

    private sealed record WorkflowCompileNode(string Key, string Type, string Name, JsonNode Properties);
    private sealed record WorkflowCompileEdge(
        string Key,
        string Source,
        string Target,
        JsonNode Rule,
        bool IsDefault,
        int Priority);

    private sealed record WorkflowSchemaValidationContext(
        IReadOnlySet<string> FieldKeys,
        IReadOnlySet<string> AllowedRuleReferences,
        IReadOnlySet<string> NonEditableFieldKeys,
        IReadOnlySet<string> BusinessActionCodes);
}

public sealed record WorkflowCompileResult(
    string RuntimeDefinition,
    string Checksum,
    string? ContractVersion,
    string? BusinessContractSnapshot);


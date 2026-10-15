using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Storage.Files;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkflowDynamicFormService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    StorageService storageService,
    WorkflowDynamicFormRuntimeValidator validator) : ITransientDependency
{
    public async Task<PageResult<WorkflowDynamicFormApplicationDto>> GetApplicationsAsync(WorkflowDynamicFormApplicationQuery input)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<WorkflowApplication, WorkflowApplicationVersion>((application, version) =>
                application.CurrentVersionId == version.Id)
            .Where((application, version) => application.Enabled &&
                application.ApplicationType == WorkflowApplicationTypes.Dynamic &&
                application.CurrentVersionId != null)
            .WhereIF(!string.IsNullOrWhiteSpace(input.BusinessSystemCode),
                (application, version) => application.BusinessSystemCode == input.BusinessSystemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Category),
                (application, version) => application.Category == input.Category)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword),
                (application, version) => application.ApplicationName.Contains(input.Keyword!) ||
                                          application.ApplicationCode.Contains(input.Keyword!))
            .OrderBy((application, version) => application.Category)
            .OrderBy((application, version) => application.ApplicationName)
            .Select((application, version) => new WorkflowDynamicFormApplicationDto
            {
                Id = application.Id,
                ApplicationCode = application.ApplicationCode,
                ApplicationName = application.ApplicationName,
                BusinessSystemCode = application.BusinessSystemCode,
                Category = application.Category,
                Description = application.Description,
                VersionNo = version.VersionNo
            });
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowDynamicFormApplicationDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WorkflowDynamicFormContextDto> GetApplicationContextAsync(Guid applicationId)
    {
        var application = await GetDynamicApplicationAsync(applicationId);
        if (!application.CurrentVersionId.HasValue)
            throw new UserFriendlyException("动态表单尚未发布。");
        var version = await GetVersionAsync(application.Id, application.CurrentVersionId.Value);
        return ToContext(application, version);
    }

    public async Task<ValidateWorkflowDynamicFormResult> ValidateAsync(
        Guid applicationId,
        ValidateWorkflowDynamicFormInput input,
        Guid userId,
        Guid? organizationId,
        Guid? departmentId)
    {
        var application = await GetDynamicApplicationAsync(applicationId);
        if (!application.CurrentVersionId.HasValue)
            throw new UserFriendlyException("动态表单尚未发布。");
        var version = await GetVersionAsync(application.Id, application.CurrentVersionId.Value);
        var result = validator.Validate(
            version.DataSchema,
            version.FormSchema,
            version.RuleSchema,
            input.Data,
            userId,
            organizationId,
            departmentId,
            input.ValidateRequired);
        return new ValidateWorkflowDynamicFormResult
        {
            Data = ParseJson(result.DataJson),
            FieldStates = result.FieldStates
        };
    }

    public async Task<ValidateWorkflowDynamicFormResult> ValidateRecordAsync(
        Guid recordId,
        ValidateWorkflowDynamicFormInput input,
        Guid userId)
    {
        var record = await db.Queryable<WorkflowFormRecord>()
            .Where(x => x.Id == recordId && x.OwnerUserId == userId && x.Status == WorkflowFormRecordStatuses.Draft)
            .FirstAsync() ?? throw new UserFriendlyException("动态表单草稿不存在。");
        var version = await GetVersionAsync(record.ApplicationId, record.ApplicationVersionId);
        var result = validator.Validate(
            version.DataSchema,
            version.FormSchema,
            version.RuleSchema,
            input.Data,
            record.OwnerUserId,
            record.OrganizationId,
            record.DepartmentId,
            input.ValidateRequired);
        return new ValidateWorkflowDynamicFormResult
        {
            Data = ParseJson(result.DataJson),
            FieldStates = result.FieldStates
        };
    }

    public async Task<Guid> SaveRecordAsync(
        Guid applicationId,
        SaveWorkflowFormRecordInput input,
        Guid userId,
        Guid? organizationId,
        Guid? departmentId)
    {
        WorkflowFormRecord? record = null;
        WorkflowApplicationVersion version;
        if (input.Id.HasValue)
        {
            record = await db.Queryable<WorkflowFormRecord>()
                .Where(x => x.Id == input.Id.Value && x.ApplicationId == applicationId && x.OwnerUserId == userId)
                .FirstAsync();
            if (record == null) throw new UserFriendlyException("动态表单记录不存在。");
            if (record.Status != WorkflowFormRecordStatuses.Draft)
                throw new UserFriendlyException("只有草稿记录可以编辑。");
            version = await GetVersionAsync(applicationId, record.ApplicationVersionId);
        }
        else
        {
            var application = await GetDynamicApplicationAsync(applicationId);
            if (!application.CurrentVersionId.HasValue) throw new UserFriendlyException("动态表单尚未发布。");
            version = await GetVersionAsync(applicationId, application.CurrentVersionId.Value);
        }

        var validated = validator.Validate(
            version.DataSchema,
            version.FormSchema,
            version.RuleSchema,
            input.Data,
            userId,
            record?.OrganizationId ?? organizationId,
            record?.DepartmentId ?? departmentId,
            validateRequired: false);
        var now = DateTime.UtcNow;
        var id = record?.Id ?? IdGenerator.New();

        await unitOfWork.BeginAsync();
        try
        {
            if (record == null)
            {
                await db.Insertable(new WorkflowFormRecord
                {
                    Id = id,
                    ApplicationId = applicationId,
                    ApplicationVersionId = version.Id,
                    OwnerUserId = userId,
                    OrganizationId = organizationId,
                    DepartmentId = departmentId,
                    Status = WorkflowFormRecordStatuses.Draft,
                    Data = validated.DataJson,
                    Revision = 0,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                var affected = await db.Updateable<WorkflowFormRecord>()
                    .SetColumns(x => new WorkflowFormRecord
                    {
                        Data = validated.DataJson,
                        Revision = input.ExpectedRevision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id &&
                                x.OwnerUserId == userId &&
                                x.Status == WorkflowFormRecordStatuses.Draft &&
                                x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (affected != 1)
                    throw new UserFriendlyException("动态表单草稿已被其他位置修改，请重新加载后保存。");
            }

            await storageService.SyncRelationGroupsAsync(
                WorkflowStorageBizTypes.DynamicFormRecord,
                id,
                validated.AttachmentGroups,
                userId);
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<PageResult<WorkflowFormRecordListItemDto>> GetMyDraftsAsync(
        WorkflowFormRecordQuery input,
        Guid userId)
    {
        RefAsync<int> total = 0;
        var query = db.Queryable<WorkflowFormRecord, WorkflowApplication, WorkflowApplicationVersion>(
                (record, application, version) => record.ApplicationId == application.Id &&
                                                  record.ApplicationVersionId == version.Id)
            .Where((record, application, version) =>
                record.OwnerUserId == userId && record.Status == WorkflowFormRecordStatuses.Draft)
            .WhereIF(!string.IsNullOrWhiteSpace(input.BusinessSystemCode),
                (record, application, version) => application.BusinessSystemCode == input.BusinessSystemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword),
                (record, application, version) => application.ApplicationName.Contains(input.Keyword!) ||
                                                  application.ApplicationCode.Contains(input.Keyword!))
            .OrderBy((record, application, version) => record.UpdatedAt ?? record.CreatedAt, OrderByType.Desc)
            .Select((record, application, version) => new WorkflowFormRecordListItemDto
            {
                Id = record.Id,
                ApplicationId = record.ApplicationId,
                ApplicationCode = application.ApplicationCode,
                ApplicationName = application.ApplicationName,
                BusinessSystemCode = application.BusinessSystemCode,
                Category = application.Category,
                VersionNo = version.VersionNo,
                Revision = record.Revision,
                IsReturned = record.WorkflowInstanceId != null,
                CreatedAt = record.CreatedAt,
                UpdatedAt = record.UpdatedAt
            });
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<WorkflowFormRecordListItemDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task CancelRecordAsync(Guid id, CancelWorkflowFormRecordInput input, Guid userId)
    {
        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<WorkflowFormRecord>()
                .SetColumns(x => new WorkflowFormRecord
                {
                    Status = WorkflowFormRecordStatuses.Cancelled,
                    Revision = input.ExpectedRevision + 1,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id &&
                            x.OwnerUserId == userId &&
                            x.Status == WorkflowFormRecordStatuses.Draft &&
                            x.WorkflowInstanceId == null &&
                            x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected != 1)
                throw new UserFriendlyException("只有未发起且未被修改的草稿可以作废。");

            await storageService.RemoveRelationsAsync(WorkflowStorageBizTypes.DynamicFormRecord, id);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<WorkflowFormRecordEditContextDto> GetRecordContextAsync(Guid id, Guid userId)
    {
        var record = await db.Queryable<WorkflowFormRecord>()
            .Where(x => x.Id == id && x.OwnerUserId == userId)
            .FirstAsync();
        if (record == null) throw new UserFriendlyException("动态表单记录不存在。");
        if (record.Status != WorkflowFormRecordStatuses.Draft)
            throw new UserFriendlyException("只有草稿记录可以继续编辑。");
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == record.ApplicationId).FirstAsync();
        if (application == null) throw new UserFriendlyException("动态表单应用不存在。");
        var version = await GetVersionAsync(record.ApplicationId, record.ApplicationVersionId);
        var validated = validator.Validate(
            version.DataSchema,
            version.FormSchema,
            version.RuleSchema,
            ParseJson(record.Data),
            record.OwnerUserId,
            record.OrganizationId,
            record.DepartmentId,
            validateRequired: false);
        var relations = await storageService.GetRelationsAsync(WorkflowStorageBizTypes.DynamicFormRecord, record.Id);
        var attachments = relations
            .Where(x => x.BizSubId.HasValue && validated.FieldKeysById.ContainsKey(x.BizSubId.Value) && x.File != null)
            .GroupBy(x => validated.FieldKeysById[x.BizSubId!.Value], StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                x => x.Key,
                x => (IReadOnlyList<WorkflowFormAttachmentDto>)x.Select(relation => new WorkflowFormAttachmentDto
                {
                    FileId = relation.FileId,
                    FileName = relation.File!.OriginalName,
                    ContentType = relation.File.ContentType,
                    FileSize = relation.File.FileSize,
                    ContentUrl = relation.File.ContentUrl
                }).ToList(),
                StringComparer.OrdinalIgnoreCase);

        return new WorkflowFormRecordEditContextDto
        {
            Record = new WorkflowFormRecordDto
            {
                Id = record.Id,
                ApplicationId = record.ApplicationId,
                ApplicationVersionId = record.ApplicationVersionId,
                VersionNo = version.VersionNo,
                ApplicationName = application.ApplicationName,
                OwnerUserId = record.OwnerUserId,
                OrganizationId = record.OrganizationId,
                DepartmentId = record.DepartmentId,
                Status = record.Status,
                Data = ParseJson(record.Data),
                Revision = record.Revision,
                WorkflowInstanceId = record.WorkflowInstanceId,
                Attachments = attachments,
                CreatedAt = record.CreatedAt,
                UpdatedAt = record.UpdatedAt
            },
            Form = ToContext(application, version)
        };
    }

    public async Task<WorkflowFormRecordEditContextDto> GetWorkflowRecordContextAsync(Guid id, Guid userId)
    {
        var record = await db.Queryable<WorkflowFormRecord>().Where(x => x.Id == id).FirstAsync();
        if (record == null || !record.WorkflowInstanceId.HasValue)
            throw new UserFriendlyException("动态表单记录不存在或尚未发起。");

        if (record.OwnerUserId != userId)
        {
            var involved = await db.Queryable<WorkflowTaskActor, WorkflowTask>((actor, task) => actor.TaskId == task.Id)
                .Where((actor, task) => task.InstanceId == record.WorkflowInstanceId.Value && actor.UserId == userId)
                .AnyAsync();
            if (!involved) throw new UserFriendlyException("你没有查看这份流程表单的权限。");
        }

        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == record.ApplicationId).FirstAsync()
            ?? throw new UserFriendlyException("动态表单应用不存在。");
        var version = await GetVersionAsync(record.ApplicationId, record.ApplicationVersionId);
        return new WorkflowFormRecordEditContextDto
        {
            Record = new WorkflowFormRecordDto
            {
                Id = record.Id,
                ApplicationId = record.ApplicationId,
                ApplicationVersionId = record.ApplicationVersionId,
                VersionNo = version.VersionNo,
                ApplicationName = application.ApplicationName,
                OwnerUserId = record.OwnerUserId,
                OrganizationId = record.OrganizationId,
                DepartmentId = record.DepartmentId,
                Status = record.Status,
                Data = ParseJson(record.Data),
                Revision = record.Revision,
                WorkflowInstanceId = record.WorkflowInstanceId,
                CreatedAt = record.CreatedAt,
                UpdatedAt = record.UpdatedAt
            },
            Form = ToContext(application, version)
        };
    }

    private async Task<WorkflowApplication> GetDynamicApplicationAsync(Guid applicationId)
    {
        var application = await db.Queryable<WorkflowApplication>().Where(x => x.Id == applicationId).FirstAsync();
        if (application == null || !application.Enabled) throw new UserFriendlyException("Workflow Application 不存在或已停用。");
        if (application.ApplicationType != WorkflowApplicationTypes.Dynamic)
            throw new UserFriendlyException("该 Workflow Application 不是动态表单应用。");
        return application;
    }

    private async Task<WorkflowApplicationVersion> GetVersionAsync(Guid applicationId, Guid versionId)
    {
        var version = await db.Queryable<WorkflowApplicationVersion>()
            .Where(x => x.Id == versionId && x.ApplicationId == applicationId)
            .FirstAsync();
        return version ?? throw new UserFriendlyException("动态表单发布版本不存在。");
    }

    private static WorkflowDynamicFormContextDto ToContext(
        WorkflowApplication application,
        WorkflowApplicationVersion version) => new()
    {
        ApplicationId = application.Id,
        ApplicationVersionId = version.Id,
        VersionNo = version.VersionNo,
        ApplicationCode = application.ApplicationCode,
        ApplicationName = application.ApplicationName,
        DataSchema = ParseJson(version.DataSchema),
        FormSchema = ParseJson(version.FormSchema),
        UiSchema = ParseJson(version.UiSchema),
        RuleSchema = ParseJson(version.RuleSchema),
        Settings = ParseJson(version.Settings)
    };

    private static JsonElement ParseJson(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }
}


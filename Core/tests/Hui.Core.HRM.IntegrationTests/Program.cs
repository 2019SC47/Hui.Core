using Hui.Core.HRM;
using Hui.Core.HRM.Admin;
using Hui.Core.HRM.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;
using Volo.Abp;

var databasePath = Path.Combine(Path.GetTempPath(), "aster_hrm_test_" + Guid.NewGuid().ToString("N") + ".db");
var checks = 0;
using var db = new SqlSugarClient(new ConnectionConfig
{
    ConnectionString = "Data Source=" + databasePath,
    DbType = SqlSugar.DbType.Sqlite,
    IsAutoCloseConnection = true,
    InitKeyType = InitKeyType.Attribute
});
try
{
    db.CodeFirst.InitTables(typeof(SEmployee), typeof(SDepartment), typeof(FileStorage),
        typeof(HrmAssignment), typeof(HrmContract), typeof(HrmContractAttachment), typeof(HrmCommand));

    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var hrUserId = Guid.NewGuid();
    var employeeA = Guid.NewGuid();
    var employeeB = Guid.NewGuid();
    var foreignEmployee = Guid.NewGuid();
    var deptA = Guid.NewGuid();
    var deptB = Guid.NewGuid();
    var deptDisabled = Guid.NewGuid();
    var deptForeign = Guid.NewGuid();
    var ownFileId = Guid.NewGuid();
    var publicFileId = Guid.NewGuid();
    var foreignFileId = Guid.NewGuid();

    await db.Insertable(new List<SDepartment>
    {
        Department(deptA, orgId, "D001", "研发部", 1, true),
        Department(deptB, orgId, "D002", "生产部", 2, true),
        Department(deptDisabled, orgId, "D003", "已撤部门", 3, false),
        Department(deptForeign, otherOrgId, "D901", "外组织部门", 1, true)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<SEmployee>
    {
        Employee(employeeA, orgId, hrUserId, "E001", "张三", deptA, "工程师", 1),
        Employee(employeeB, orgId, Guid.NewGuid(), "E002", "李四", deptB, "操作工", 0),
        Employee(foreignEmployee, otherOrgId, Guid.NewGuid(), "E901", "外组织员工", deptForeign, null, 1)
    }).ExecuteCommandAsync();
    await db.Insertable(new List<FileStorage>
    {
        StoredFile(ownFileId, hrUserId, "劳动合同-张三.pdf", 2048, false),
        StoredFile(publicFileId, Guid.NewGuid(), "体检报告.pdf", 512, true),
        StoredFile(foreignFileId, Guid.NewGuid(), "别人的私有件.pdf", 128, false)
    }).ExecuteCommandAsync();

    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new HrmAdminService(db, work);

    var employees = await service.GetEmployeesAsync(orgId, new HrmEmployeeQuery());
    Check(employees.TotalCount == 2 && employees.Items.All(x => x.DeptName != null), "员工档案按组织分页并带部门名");
    Check((await service.GetEmployeesAsync(orgId, new HrmEmployeeQuery { Keyword = "张三" })).TotalCount == 1, "关键字命中姓名");
    Check((await service.GetEmployeesAsync(orgId, new HrmEmployeeQuery { Keyword = "工程师" })).TotalCount == 1, "关键字命中岗位");
    Check((await service.GetEmployeesAsync(orgId, new HrmEmployeeQuery { DeptId = deptB })).TotalCount == 1, "按部门筛选");
    Check((await service.GetEmployeesAsync(orgId, new HrmEmployeeQuery { State = 1 })).TotalCount == 1, "按在职状态筛选");
    Check((await service.GetEmployeesAsync(otherOrgId, new HrmEmployeeQuery { Keyword = "张三" })).TotalCount == 0, "员工列表不跨组织");

    var detail = await service.GetEmployeeAsync(orgId, employeeA);
    Check(detail is { Name: "张三", DeptName: "研发部", JobTitle: "工程师", CurrentAssignment: null, AssignmentCount: 0, ContractCount: 0 },
        "员工详情读主数据且未知部门名");
    Check(await service.GetEmployeeAsync(otherOrgId, employeeA) == null, "员工详情不跨组织");

    var departments = await service.GetDepartmentsAsync(orgId);
    Check(departments.Count == 2 && departments[0].Name == "研发部", "部门选项排除停用");
    var options = await service.GetEmployeeOptionsAsync(orgId, new HrmEmployeeOptionQuery());
    Check(options.TotalCount == 1 && options.Items[0].Name == "张三", "选人默认只看在职");
    Check((await service.GetEmployeeOptionsAsync(orgId, new HrmEmployeeOptionQuery { IncludeLeft = true })).TotalCount == 2, "选人可含离职");

    var createCommand = Guid.NewGuid();
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.Empty, employeeA, deptA)), "命令不能为空", "空命令拒绝");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeB, deptB)), "离职员工不能登记任职", "离职员工拒绝");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), foreignEmployee, deptA)), "员工不存在", "外组织员工拒绝");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptDisabled)), "部门不存在或已停用", "停用部门拒绝");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA, endDate: new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc))),
        "任职结束日期不能早于生效日期", "结束早于生效拒绝");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA, effectiveFrom: DateTime.MinValue)),
        "任职生效日期不能为空", "空生效日期拒绝");
    Check(await db.Queryable<HrmAssignment>().CountAsync() == 0, "拒绝后没有任职记录");

    await work.BeginAsync();
    await service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA));
    await work.RollbackAsync();
    Check(await db.Queryable<HrmAssignment>().CountAsync() == 0, "外层回滚撤销未提交任职");

    var created = await service.SaveAssignmentAsync(orgId, hrUserId, Assignment(createCommand, employeeA, deptA, " 高级工程师 ", " 首次任职 "));
    Check(!created.Replayed && created.Revision == 1 && created.Status == "draft", "新建任职草稿");
    var replay = await service.SaveAssignmentAsync(orgId, hrUserId, Assignment(createCommand, employeeA, deptA, "高级工程师", "首次任职"));
    Check(replay.Replayed && replay.Id == created.Id && replay.Revision == 1, "同命令同内容重放");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(createCommand, employeeA, deptA, "别的岗位")),
        "同一命令不能用于不同内容", "重用命令拒绝");

    var assignmentList = await service.GetAssignmentsAsync(orgId, employeeA, new HrmAssignmentQuery());
    Check(assignmentList.TotalCount == 1 && assignmentList.Items[0] is { DeptName: "研发部", JobTitle: "高级工程师", Status: "draft", CreatedByName: "张三" },
        "任职列表返回部门与登记人");
    await ExpectAsync(() => service.GetAssignmentsAsync(orgId, foreignEmployee, new HrmAssignmentQuery()), "员工不存在", "外组织员工任职不可读");
    await ExpectAsync(() => service.GetAssignmentsAsync(orgId, employeeA, new HrmAssignmentQuery { Status = "closed" }), "状态不正确", "未知任职状态拒绝");

    var edited = await service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptB, "班组长", "调岗", created.Id, 1));
    Check(!edited.Replayed && edited.Revision == 2, "编辑草稿提升乐观锁");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA, "再改", null, created.Id, 1)),
        "请刷新后重试", "旧版本拒绝");

    var activated = await service.ActivateAssignmentAsync(orgId, hrUserId, created.Id, new ActivateHrmAssignmentInput { CommandId = Guid.NewGuid(), ExpectedRevision = 2 });
    Check(!activated.Replayed && activated.Revision == 3 && activated.Status == "active", "草稿任职生效");
    var withCurrent = await service.GetEmployeeAsync(orgId, employeeA);
    Check(withCurrent is { AssignmentCount: 1 } && withCurrent.CurrentAssignment is { DeptName: "生产部", JobTitle: "班组长", Status: "active" },
        "员工详情带现任职");
    await ExpectAsync(() => service.ActivateAssignmentAsync(orgId, hrUserId, created.Id, new ActivateHrmAssignmentInput { CommandId = Guid.NewGuid(), ExpectedRevision = 3 }),
        "只有草稿状态的任职记录可以生效", "已生效不能重复生效");
    await ExpectAsync(() => service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA, "改生效件", null, created.Id, 3)),
        "只有草稿状态的任职记录可以修改", "生效后不可编辑");

    var second = await service.SaveAssignmentAsync(orgId, hrUserId, Assignment(Guid.NewGuid(), employeeA, deptA, "回研发", "再调岗",
        effectiveFrom: new DateTime(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc)));
    var secondActivated = await service.ActivateAssignmentAsync(orgId, hrUserId, second.Id, new ActivateHrmAssignmentInput { CommandId = Guid.NewGuid(), ExpectedRevision = 1 });
    Check(secondActivated.Status == "active", "第二条任职生效");
    var history = await db.Queryable<HrmAssignment>().Where(x => x.Id == created.Id).FirstAsync();
    Check(history is { Status: "history", Revision: 4 } && history.EffectiveTo == new DateTime(2026, 5, 31, 0, 0, 0, DateTimeKind.Utc),
        "旧现任职收进历史并封口");

    var contractCommand = Guid.NewGuid();
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), foreignEmployee, "HT-0001")), "员工不存在", "外组织合同员工拒绝");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, " ")), "合同编号不能为空", "空合同号拒绝");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001", "labor")), "合同类型不正确", "非法合同类型拒绝");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001", attachments: [new HrmAttachmentInput { FileId = foreignFileId }])),
        "没有使用该附件的权限", "他人私有附件拒绝");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001", endDate: new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc))),
        "合同结束日期不能早于开始日期", "合同期间倒挂拒绝");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001",
        attachments: [new HrmAttachmentInput { FileId = ownFileId, SortOrder = 0 }, new HrmAttachmentInput { FileId = publicFileId, SortOrder = 0 }])),
        "附件排序不能重复", "附件排序重复拒绝");
    Check(await db.Queryable<HrmContract>().CountAsync() == 0, "拒绝后没有合同");

    var contract = await service.SaveContractAsync(orgId, hrUserId, Contract(contractCommand, employeeA, " HT-0001 ", null,
        new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), new DateTime(2028, 12, 31, 0, 0, 0, DateTimeKind.Utc),
        [new HrmAttachmentInput { FileId = ownFileId, SortOrder = 0 }, new HrmAttachmentInput { FileId = publicFileId, SortOrder = 1 }]));
    Check(!contract.Replayed && contract.Revision == 1 && contract.Status == "draft", "新建合同草稿");
    var contractDetail = await service.GetContractAsync(orgId, contract.Id);
    Check(contractDetail is { ContractNo: "HT-0001", ContractType: "fixed_term", AttachmentCount: 2, EmployeeName: "张三", EmployeeNo: "E001" }
        && contractDetail.Attachments[0].FileName == "劳动合同-张三.pdf" && contractDetail.Attachments[1].FileSize == 512,
        "合同详情带附件快照与员工信息");
    await db.Updateable<FileStorage>().SetColumns(x => x.OriginalName == "被改名.pdf").Where(x => x.Id == ownFileId).ExecuteCommandAsync();
    Check((await service.GetContractAsync(orgId, contract.Id))!.Attachments[0].FileName == "劳动合同-张三.pdf", "附件名称是登记快照");
    var contractReplay = await service.SaveContractAsync(orgId, hrUserId, Contract(contractCommand, employeeA, "HT-0001", null,
        new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), new DateTime(2028, 12, 31, 0, 0, 0, DateTimeKind.Utc),
        [new HrmAttachmentInput { FileId = ownFileId, SortOrder = 0 }, new HrmAttachmentInput { FileId = publicFileId, SortOrder = 1 }]));
    Check(contractReplay.Replayed && contractReplay.Id == contract.Id && contractReplay.Revision == 1, "合同命令重放");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001")),
        "合同编号已存在", "同组织合同号唯一");
    Check(await service.GetContractAsync(otherOrgId, contract.Id) == null, "合同不跨组织");

    var contractUpdated = await service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001", "open_ended",
        new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), null, [new HrmAttachmentInput { FileId = publicFileId, SortOrder = 0 }],
        contract.Id, 1));
    Check(!contractUpdated.Replayed && contractUpdated.Revision == 2, "编辑合同草稿");
    var updatedContract = await service.GetContractAsync(orgId, contract.Id);
    Check(updatedContract is { ContractType: "open_ended", EndDate: null, AttachmentCount: 1 }
        && updatedContract.Attachments[0].FileId == publicFileId, "编辑合同替换附件并清空结束日");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0002", null, DateTime.MinValue, null, null, contract.Id, 2)),
        "合同开始日期不能为空", "空开始日期拒绝");

    var contractList = await service.GetContractsAsync(orgId, employeeA, new HrmContractQuery { Status = "draft" });
    Check(contractList.TotalCount == 1 && contractList.Items[0].ContractNo == "HT-0001", "合同列表按状态筛选");
    Check((await service.GetContractsAsync(orgId, employeeA, new HrmContractQuery { ContractType = "fixed_term" })).TotalCount == 0, "合同列表按类型筛选");
    Check((await service.GetContractsAsync(orgId, employeeA, new HrmContractQuery { Keyword = "HT-00" })).TotalCount == 1, "合同列表按编号搜索");
    await ExpectAsync(() => service.GetContractsAsync(otherOrgId, employeeA, new HrmContractQuery()), "员工不存在", "外组织合同列表拒绝");

    await ExpectAsync(() => service.TerminateContractAsync(orgId, hrUserId, contract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 2 }),
        "只有生效中的合同可以终止", "草稿不能终止");
    var activateContractCommand = Guid.NewGuid();
    var activatedContract = await service.ActivateContractAsync(orgId, hrUserId, contract.Id,
        new ChangeHrmContractStatusInput { CommandId = activateContractCommand, ExpectedRevision = 2 });
    Check(!activatedContract.Replayed && activatedContract.Revision == 3 && activatedContract.Status == "active", "合同生效提升版本");
    var replayedActivate = await service.ActivateContractAsync(orgId, hrUserId, contract.Id,
        new ChangeHrmContractStatusInput { CommandId = activateContractCommand, ExpectedRevision = 2 });
    Check(replayedActivate.Replayed && replayedActivate.Status == "active" && replayedActivate.Revision == 3, "合同生效命令重放");
    await ExpectAsync(() => service.ActivateContractAsync(orgId, hrUserId, contract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 3 }),
        "只有草稿状态的合同可以生效", "已生效不能重复生效");
    await ExpectAsync(() => service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0001", null, id: contract.Id, expectedRevision: 3)),
        "只有草稿状态的合同可以修改", "生效后不可编辑");
    Check((await service.GetContractsAsync(orgId, employeeA, new HrmContractQuery { Status = "active" })).TotalCount == 1, "合同列表按生效状态筛选");

    var secondContract = await service.SaveContractAsync(orgId, hrUserId, Contract(Guid.NewGuid(), employeeA, "HT-0002"));
    await ExpectAsync(() => service.ActivateContractAsync(orgId, hrUserId, secondContract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 1 }),
        "该员工已有生效中的合同", "同员工只允许一条生效合同");

    var terminated = await service.TerminateContractAsync(orgId, hrUserId, contract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 3 });
    Check(!terminated.Replayed && terminated.Revision == 4 && terminated.Status == "terminated", "合同终止提升版本");
    await ExpectAsync(() => service.TerminateContractAsync(orgId, hrUserId, contract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 4 }),
        "只有生效中的合同可以终止", "已终止不能再终止");
    var secondContractActivated = await service.ActivateContractAsync(orgId, hrUserId, secondContract.Id, new ChangeHrmContractStatusInput { CommandId = Guid.NewGuid(), ExpectedRevision = 1 });
    Check(secondContractActivated.Status == "active" && secondContractActivated.Revision == 2, "原合同终止后另一份可生效");

    var profileService = new HrmProfileService(db);
    var mine = await profileService.GetMyProfileAsync(orgId, hrUserId);
    Check(mine is { Name: "张三", DeptName: "研发部", AssignmentCount: 2, ContractCount: 2 }
        && mine.CurrentAssignment is { DeptName: "研发部", Status: "active" }, "本人档案含现任职与计数");
    Check(await profileService.GetMyProfileAsync(orgId, Guid.NewGuid()) == null, "无员工账号看不到档案");
    Check(await profileService.GetMyProfileAsync(otherOrgId, hrUserId) == null, "跨组织看不到档案");
    Check((await profileService.GetMyAssignmentsAsync(orgId, hrUserId, new PageRequest())).TotalCount == 2, "本人任职只回自己");
    Check((await profileService.GetMyContractsAsync(orgId, hrUserId, new PageRequest())).TotalCount == 2, "本人合同只回自己");
    var myContract = await profileService.GetMyContractAsync(orgId, hrUserId, contract.Id);
    Check(myContract is { ContractNo: "HT-0001", Status: "terminated" } && myContract.Attachments.Count == 1
        && myContract.Attachments[0].FileName == "体检报告.pdf", "本人合同详情含状态与附件快照");
    Check(await profileService.GetMyContractAsync(orgId, Guid.NewGuid(), contract.Id) == null, "他人读不到本人合同");
    Check(await profileService.GetMyContractAsync(otherOrgId, hrUserId, contract.Id) == null, "跨组织读不到合同");

    var afterCount = await db.Queryable<HrmCommand>().CountAsync();
    Check(afterCount == 11, "每个成功命令只留一条幂等记录");

    Console.WriteLine($"PASS HRM SQLite integration: {checks} checks. PostgreSQL/JWT/Host/browser not executed.");
    return 0;
}
finally
{
    db.Dispose();
    Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
    if (File.Exists(databasePath)) File.Delete(databasePath);
}

void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
    checks++;
}

async Task ExpectAsync(Func<Task> action, string contains, string message)
{
    try { await action(); }
    catch (UserFriendlyException ex) when (ex.Message.Contains(contains, StringComparison.Ordinal)) { checks++; return; }
    throw new InvalidOperationException(message);
}

static SaveHrmAssignmentInput Assignment(Guid commandId, Guid employeeId, Guid deptId, string? jobTitle = null, string? changeReason = null,
    Guid? id = null, int expectedRevision = 0, DateTime? effectiveFrom = null, DateTime? endDate = null) => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    EmployeeId = employeeId,
    DeptId = deptId,
    JobTitle = jobTitle ?? "工程师",
    EffectiveFrom = effectiveFrom ?? new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc),
    EffectiveTo = endDate,
    ChangeReason = changeReason
};

static SaveHrmContractInput Contract(Guid commandId, Guid employeeId, string contractNo, string? contractType = null,
    DateTime? startDate = null, DateTime? endDate = null, List<HrmAttachmentInput>? attachments = null,
    Guid? id = null, int expectedRevision = 0) => new()
{
    Id = id,
    CommandId = commandId,
    ExpectedRevision = expectedRevision,
    EmployeeId = employeeId,
    ContractNo = contractNo,
    ContractType = contractType,
    StartDate = startDate ?? new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
    EndDate = endDate,
    SignedDate = null,
    Attachments = attachments
};

static SEmployee Employee(Guid id, Guid orgId, Guid userId, string employeeNo, string name, Guid deptId, string? jobTitle, short state) => new()
{
    Id = id, OrgId = orgId, UserId = userId, TopDeptId = deptId, DeptId = deptId, EmployeeNo = employeeNo,
    Name = name, JobTitle = jobTitle, State = state, CreatedAt = DateTime.UtcNow
};

static SDepartment Department(Guid id, Guid orgId, string code, string name, int sort, bool enabled) => new()
{
    Id = id, OrgId = orgId, Code = code, Name = name, Sort = sort, Enabled = enabled, CreatedAt = DateTime.UtcNow
};

static FileStorage StoredFile(Guid id, Guid createdBy, string name, long size, bool isPublic) => new()
{
    Id = id, OriginalName = name, StoredName = id.ToString("N"), ContentType = "application/pdf", FileSize = size,
    FtpServerCode = "local", FtpPath = "/hrm", IsPublic = isPublic, CreatedBy = createdBy, CreatedAt = DateTime.UtcNow
};

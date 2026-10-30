using Hui.Core.Identifiers;
using Hui.Core.OA;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using SqlSugar;

internal static class UserMeetingChecks
{
    public static async Task RunAsync(SqlSugarClient db)
    {
        db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(OaMeeting), typeof(OaMeetingRoom),
            typeof(OaMeetingMember), typeof(OaSchedule));
        var at = DateTime.UtcNow;
        var viewer = IdGenerator.New();
        var stranger = IdGenerator.New();
        var users = Enumerable.Range(0, 4).Select(index => new SUser
        {
            Id = IdGenerator.New(), Account = "meeting-account-" + index,
            LoginName = index == 3 ? " " : "meeting-login-" + index,
            PasswordHash = "FIXTURE", State = (short)(index == 0 ? 0 : 1), CreatedAt = at
        }).ToArray();
        await db.Insertable(users).ExecuteCommandAsync();
        await db.Insertable(new[]
        {
            new SUserInfo { UserId = users[0].Id, Name = "实名", Nickname = " 昵称 ", CreatedAt = at },
            new SUserInfo { UserId = users[1].Id, Name = " 姓名 ", Nickname = " ", CreatedAt = at }
        }).ExecuteCommandAsync();
        var missingUser = IdGenerator.New();
        Guid[] userIds = [users[0].Id, users[1].Id, users[2].Id, users[3].Id, missingUser];
        string?[] expectedNames = ["昵称", "姓名", users[2].LoginName, users[3].Account, null];
        var meetings = userIds.Select((userId, index) => new OaMeeting
        {
            Id = IdGenerator.New(), OrganizerUserId = userId, Title = "会议" + index,
            StartAt = at.AddHours(index), EndAt = at.AddHours(index + 1), CreatedAt = at
        }).ToArray();
        await db.Insertable(meetings).ExecuteCommandAsync();
        await db.Insertable(meetings.Select(meeting => new OaMeetingMember
        { Id = IdGenerator.New(), MeetingId = meeting.Id, UserId = viewer, MemberType = "PARTICIPANT" }).ToArray()).ExecuteCommandAsync();
        await db.Insertable(userIds.Select(userId => new OaMeetingMember
        { Id = IdGenerator.New(), MeetingId = meetings[0].Id, UserId = userId, MemberType = "PARTICIPANT" }).ToArray()).ExecuteCommandAsync();
        var service = new OaService(db, null!, null!);
        var checks = 0;
        void Check(bool passed, string label)
        {
            if (!passed) throw new InvalidOperationException(label);
            checks++;
        }
        var statements = new List<string>();
        db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
        try
        {
            var page = await service.GetMeetingsAsync(new(), viewer);
            Check(page.TotalCount == 5 && page.Items.Count == 5, "meeting pagination");
            for (var index = 0; index < userIds.Length; index++)
                Check(page.Items.Single(x => x.Id == meetings[index].Id).OrganizerName == expectedNames[index], "organizer fallback " + index);
            Check(statements.Count(sql => sql.Contains("sys_user")) == 1 && statements.Count == 3, "meeting list one name batch");
            Check(!statements.Any(sql => sql.Contains("password_hash")), "list excludes sensitive fields");
            statements.Clear();
            var detail = (await service.GetMeetingAsync(meetings[0].Id, viewer))!;
            Check(detail.OrganizerName == "昵称" && detail.Members.Count == 6, "detail organizer and members");
            for (var index = 0; index < userIds.Length; index++)
                Check(detail.Members.Single(x => x.UserId == userIds[index]).UserName == expectedNames[index], "member fallback " + index);
            Check(statements.Count(sql => sql.Contains("sys_user")) == 1 && statements.Count == 3, "detail combines organizer and member name lookup");
            Check(!statements.Any(sql => sql.Contains("password_hash")), "detail excludes sensitive fields");
            Check(await service.GetMeetingAsync(meetings[0].Id, stranger) == null, "nonmember detail denied");
            Check((await service.GetMeetingsAsync(new(), stranger)).TotalCount == 0, "nonmember list denied");
            Check(await service.GetMeetingAsync(meetings[0].Id, users[0].Id) != null, "organizer can read");
            statements.Clear();
            Check((await service.GetMeetingsAsync(new() { PageIndex = 99 }, viewer)).Items.Count == 0 &&
                !statements.Any(sql => sql.Contains("sys_user")), "empty page skips name query");
            Check((await service.GetMeetingsAsync(new() { PageSize = 1 }, viewer)).Items.Single().Id == meetings[^1].Id, "page sorting preserved");
            Check((await service.GetMeetingsAsync(new() { Status = 2 }, viewer)).TotalCount == 0, "status filter preserved");
            var scheduleId = await service.SaveScheduleAsync(new() { Title = "日程", ScheduleType = " custom-type ", StartAt = at, EndAt = at.AddHours(1) }, viewer);
            Check((await db.Queryable<OaSchedule>().InSingleAsync(scheduleId)).ScheduleType == "CUSTOM-TYPE", "schedule accepts normalized free text");
            await service.SaveScheduleAsync(new() { Id = scheduleId, Title = "修改", ScheduleType = "follow_up", StartAt = at, EndAt = at.AddHours(1) }, viewer);
            Check((await db.Queryable<OaSchedule>().InSingleAsync(scheduleId)).ScheduleType == "FOLLOW_UP", "schedule update normalizes free text");
            Console.WriteLine($"PASS {checks} user meeting and schedule checks.");
        }
        finally { db.Aop.OnLogExecuting = null; }
    }
}

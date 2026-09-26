using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Chat.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/chat")]
public class ChatController(ChatService service) : AbpControllerBase
{
    [HttpGet("sessions")]
    public Task<List<ChatSessionDto>> GetSessionsAsync() => service.GetSessionsAsync(GetUserId());

    [HttpGet("rooms")]
    public Task<PageResult<ChatRoomDto>> GetRoomsAsync([FromQuery] ChatRoomQuery input) => service.GetRoomsAsync(input);

    [HttpPost("private")]
    public Task<Guid> CreatePrivateAsync(CreatePrivateChatInput input) => service.CreatePrivateAsync(GetUserId(), input.UserId);

    [HttpPost("groups")]
    public Task<Guid> CreateGroupAsync(CreateGroupChatInput input) => service.CreateGroupAsync(input, GetUserId());

    [HttpPut("sessions/{sessionId:guid}")]
    public Task UpdateGroupAsync(Guid sessionId, UpdateGroupChatInput input) =>
        service.UpdateGroupAsync(sessionId, input, GetUserId());

    [HttpPost("rooms")]
    public Task<Guid> CreateRoomAsync(CreateRoomInput input) => service.CreateRoomAsync(input, GetUserId());

    [HttpGet("sessions/{sessionId:guid}/members")]
    public Task<List<ChatMemberDto>> GetMembersAsync(Guid sessionId) => service.GetMembersAsync(sessionId, GetUserId());

    [HttpGet("sessions/{sessionId:guid}/settings")]
    public Task<ChatSessionSettingsDto> GetSettingsAsync(Guid sessionId) => service.GetSettingsAsync(sessionId, GetUserId());

    [HttpPut("sessions/{sessionId:guid}/settings")]
    public Task UpdateSettingsAsync(Guid sessionId, UpdateChatSessionSettingsInput input) =>
        service.UpdateSettingsAsync(sessionId, input, GetUserId());

    [HttpDelete("sessions/{sessionId:guid}")]
    public async Task<IActionResult> HideSessionAsync(Guid sessionId)
    {
        await service.HideSessionAsync(sessionId, GetUserId());
        return NoContent();
    }

    [HttpPost("sessions/{sessionId:guid}/members")]
    public Task AddMemberAsync(Guid sessionId, AddChatMemberInput input) => service.AddMemberAsync(sessionId, input.UserId, GetUserId());

    [HttpPost("sessions/{sessionId:guid}/members/batch")]
    public Task<int> AddMembersAsync(Guid sessionId, AddChatMembersInput input) =>
        service.AddMembersAsync(sessionId, input.UserIds, GetUserId());

    [HttpDelete("sessions/{sessionId:guid}/members/{userId:guid}")]
    public async Task<IActionResult> RemoveMemberAsync(Guid sessionId, Guid userId)
    {
        await service.RemoveMemberAsync(sessionId, userId, GetUserId());
        return NoContent();
    }

    [HttpPut("sessions/{sessionId:guid}/members/me/nickname")]
    public Task UpdateMyNicknameAsync(Guid sessionId, UpdateChatMemberNicknameInput input) =>
        service.UpdateMyNicknameAsync(sessionId, input.Nickname, GetUserId());

    [HttpPost("rooms/{sessionId:guid}/join")]
    public Task JoinRoomAsync(Guid sessionId) => service.JoinRoomAsync(sessionId, GetUserId());

    [HttpPost("sessions/{sessionId:guid}/leave")]
    public Task LeaveAsync(Guid sessionId) => service.LeaveAsync(sessionId, GetUserId());

    [HttpGet("sessions/{sessionId:guid}/messages")]
    public Task<PageResult<ChatMessageDto>> GetMessagesAsync(Guid sessionId, [FromQuery] ChatMessageQuery input) =>
        service.GetMessagesAsync(sessionId, input, GetUserId());

    [HttpPost("sessions/{sessionId:guid}/messages")]
    public Task<ChatMessageDto> SendAsync(Guid sessionId, SendChatMessageInput input) => service.SendAsync(sessionId, input, GetUserId());

    [HttpPost("sessions/{sessionId:guid}/messages/{messageId:guid}/recall")]
    public Task<ChatMessageDto> RecallAsync(Guid sessionId, Guid messageId) =>
        service.RecallAsync(sessionId, messageId, GetUserId());

    [HttpGet("sessions/{sessionId:guid}/messages/{messageId:guid}/file")]
    public async Task<IActionResult> DownloadAttachmentAsync(Guid sessionId, Guid messageId)
    {
        var file = await service.OpenAttachmentAsync(sessionId, messageId, GetUserId());
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: false);
    }

    [HttpPut("sessions/{sessionId:guid}/read/{messageId:guid}")]
    public Task MarkReadAsync(Guid sessionId, Guid messageId) => service.MarkReadAsync(sessionId, messageId, GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

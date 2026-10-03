using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Chat.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/chat")]
public class ChatController(ChatService service) : BaseApiController
{
    [HttpGet("sessions")]
    public Task<ApiResponse<List<ChatSessionDto>>> GetSessionsAsync() => SuccessAsync(service.GetSessionsAsync(GetUserId()));

    [HttpGet("rooms")]
    public Task<ApiResponse<PageResult<ChatRoomDto>>> GetRoomsAsync([FromQuery] ChatRoomQuery input) => SuccessAsync(service.GetRoomsAsync(input));

    [HttpPost("private")]
    public Task<ApiResponse<Guid>> CreatePrivateAsync(CreatePrivateChatInput input) => SuccessAsync(service.CreatePrivateAsync(GetUserId(), input.UserId));

    [HttpPost("groups")]
    public Task<ApiResponse<Guid>> CreateGroupAsync(CreateGroupChatInput input) => SuccessAsync(service.CreateGroupAsync(input, GetUserId()));

    [HttpPut("sessions/{sessionId:guid}")]
    public Task<ApiResponse<object?>> UpdateGroupAsync(Guid sessionId, UpdateGroupChatInput input) =>
        SuccessAsync(service.UpdateGroupAsync(sessionId, input, GetUserId()));

    [HttpPost("rooms")]
    public Task<ApiResponse<Guid>> CreateRoomAsync(CreateRoomInput input) => SuccessAsync(service.CreateRoomAsync(input, GetUserId()));

    [HttpGet("sessions/{sessionId:guid}/members")]
    public Task<ApiResponse<List<ChatMemberDto>>> GetMembersAsync(Guid sessionId) => SuccessAsync(service.GetMembersAsync(sessionId, GetUserId()));

    [HttpGet("sessions/{sessionId:guid}/settings")]
    public Task<ApiResponse<ChatSessionSettingsDto>> GetSettingsAsync(Guid sessionId) => SuccessAsync(service.GetSettingsAsync(sessionId, GetUserId()));

    [HttpPut("sessions/{sessionId:guid}/settings")]
    public Task<ApiResponse<object?>> UpdateSettingsAsync(Guid sessionId, UpdateChatSessionSettingsInput input) =>
        SuccessAsync(service.UpdateSettingsAsync(sessionId, input, GetUserId()));

    [HttpDelete("sessions/{sessionId:guid}")]
    public Task<ApiResponse<object?>> HideSessionAsync(Guid sessionId) => SuccessAsync(service.HideSessionAsync(sessionId, GetUserId()));

    [HttpPost("sessions/{sessionId:guid}/members")]
    public Task<ApiResponse<object?>> AddMemberAsync(Guid sessionId, AddChatMemberInput input) => SuccessAsync(service.AddMemberAsync(sessionId, input.UserId, GetUserId()));

    [HttpPost("sessions/{sessionId:guid}/members/batch")]
    public Task<ApiResponse<int>> AddMembersAsync(Guid sessionId, AddChatMembersInput input) =>
        SuccessAsync(service.AddMembersAsync(sessionId, input.UserIds, GetUserId()));

    [HttpDelete("sessions/{sessionId:guid}/members/{userId:guid}")]
    public Task<ApiResponse<object?>> RemoveMemberAsync(Guid sessionId, Guid userId) => SuccessAsync(service.RemoveMemberAsync(sessionId, userId, GetUserId()));

    [HttpPut("sessions/{sessionId:guid}/members/me/nickname")]
    public Task<ApiResponse<object?>> UpdateMyNicknameAsync(Guid sessionId, UpdateChatMemberNicknameInput input) =>
        SuccessAsync(service.UpdateMyNicknameAsync(sessionId, input.Nickname, GetUserId()));

    [HttpPost("rooms/{sessionId:guid}/join")]
    public Task<ApiResponse<object?>> JoinRoomAsync(Guid sessionId) => SuccessAsync(service.JoinRoomAsync(sessionId, GetUserId()));

    [HttpPost("sessions/{sessionId:guid}/leave")]
    public Task<ApiResponse<object?>> LeaveAsync(Guid sessionId) => SuccessAsync(service.LeaveAsync(sessionId, GetUserId()));

    [HttpGet("sessions/{sessionId:guid}/messages")]
    public Task<ApiResponse<PageResult<ChatMessageDto>>> GetMessagesAsync(Guid sessionId, [FromQuery] ChatMessageQuery input) =>
        SuccessAsync(service.GetMessagesAsync(sessionId, input, GetUserId()));

    [HttpGet("sessions/{sessionId:guid}/messages/history")]
    public Task<ApiResponse<ChatMessageHistoryDto>> GetMessageHistoryAsync(Guid sessionId, [FromQuery] ChatMessageHistoryQuery input) =>
        SuccessAsync(service.GetMessageHistoryAsync(sessionId, input, GetUserId()));


    [HttpGet("sessions/{sessionId:guid}/messages/sync")]
    public Task<ApiResponse<ChatMessageSyncDto>> SyncMessagesAsync(Guid sessionId, [FromQuery] ChatMessageSyncQuery input) =>
        SuccessAsync(service.SyncMessagesAsync(sessionId, input, GetUserId()));

    [HttpPost("sessions/{sessionId:guid}/messages")]
    public Task<ApiResponse<ChatMessageDto>> SendAsync(Guid sessionId, SendChatMessageInput input) => SuccessAsync(service.SendAsync(sessionId, input, GetUserId()));

    [HttpPost("sessions/{sessionId:guid}/messages/{messageId:guid}/recall")]
    public Task<ApiResponse<ChatMessageDto>> RecallAsync(Guid sessionId, Guid messageId) =>
        SuccessAsync(service.RecallAsync(sessionId, messageId, GetUserId()));

    [HttpGet("sessions/{sessionId:guid}/messages/{messageId:guid}/file")]
    public async Task<IActionResult> DownloadAttachmentAsync(Guid sessionId, Guid messageId)
    {
        var file = await service.OpenAttachmentAsync(sessionId, messageId, GetUserId());
        return File(file.Stream, file.ContentType, file.FileName, enableRangeProcessing: false);
    }

    [HttpPut("sessions/{sessionId:guid}/read/{messageId:guid}")]
    public Task<ApiResponse<object?>> MarkReadAsync(Guid sessionId, Guid messageId) => SuccessAsync(service.MarkReadAsync(sessionId, messageId, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

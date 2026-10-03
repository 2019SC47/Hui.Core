using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Poll.Controllers;

[ApiController]
[Route("api/v2/polls")]
public class PollController(PollService service) : BaseApiController
{
    [Authorize]
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreatePollInput input) => SuccessAsync(service.CreateAsync(input, GetUserId()));

    [Authorize]
    [HttpPut("{id:guid}")]
    public Task<ApiResponse<object?>> UpdateAsync(Guid id, UpdatePollInput input) => SuccessAsync(service.UpdateAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/publish")]
    public Task<ApiResponse<object?>> PublishAsync(Guid id, PollStateCommandInput input) => SuccessAsync(service.PublishAsync(id, input.ExpectedRevision, GetUserId()));
    [Authorize]
    [HttpPost("{id:guid}/close")]
    public Task<ApiResponse<object?>> CloseAsync(Guid id, PollStateCommandInput input) => SuccessAsync(service.CloseAsync(id, input.ExpectedRevision, GetUserId()));
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<PollDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpPost("{id:guid}/ballots")]
    public Task<ApiResponse<PollBallotDto>> SubmitBallotAsync(Guid id, SubmitPollBallotInput input) =>
        SuccessAsync(service.SubmitBallotAsync(id, input, GetUserId()));

    [Authorize]
    [HttpGet("{id:guid}/my-ballot")]
    public Task<ApiResponse<PollBallotDto?>> GetMyBallotAsync(Guid id) =>
        SuccessAsync(service.GetMyBallotAsync(id, GetUserId()));

    [HttpGet("{id:guid}/result")]
    public async Task<ActionResult<ApiResponse<PollResultDto>>> GetResultAsync(Guid id)
    {
        var result = await service.GetResultAsync(id, TryGetUserId());
        return SuccessOrNotFound(result);
    }

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}

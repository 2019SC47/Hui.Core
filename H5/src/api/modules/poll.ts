import http, { isNotFound } from '@/api/http';

import type {
  CreatePollInput,
  PollBallotDto,
  PollDto,
  PollResultDto,
  SubmitPollBallotInput,
} from '@/types/poll';

/** 对齐 Core PollController（/api/v2/polls）与论坛/空间的绑定端点。 */

/** 论坛主题绑定的投票：Core 回 ApiResponse<Guid?>，取出的 data 就是 pollId，未绑定为 null */
export async function getForumTopicPollId(topicId: string): Promise<string | null> {
  const result = await http.get<string | null, string | null>(`/v2/forum/topics/${topicId}/poll`);
  return result ?? null;
}

/** 空间帖子绑定的投票：同上 */
export async function getSpacePostPollId(postId: string): Promise<string | null> {
  const result = await http.get<string | null, string | null>(`/v2/space/posts/${postId}/poll`);
  return result ?? null;
}

/** 不存在 / 已取消的投票走 SuccessOrNotFound，直接 404 */
export async function getPoll(id: string): Promise<PollDto> {
  return await http.get<PollDto, PollDto>(`/v2/polls/${id}`);
}

/** 未投票时 Core 返回空体 404，按"没有我的票"处理，不当失败 */
export async function getMyBallot(id: string): Promise<PollBallotDto | null> {
  try {
    return await http.get<PollBallotDto, PollBallotDto>(`/v2/polls/${id}/my-ballot`);
  } catch (error) {
    if (isNotFound(error)) {
      return null;
    }
    throw error;
  }
}

/** 结果可见性由服务端按 resultPolicy 裁决（visible=false 时不算票数） */
export async function getPollResult(id: string): Promise<PollResultDto> {
  return await http.get<PollResultDto, PollResultDto>(`/v2/polls/${id}/result`);
}

/** 投票：single 一票、multiple 按 min/max；allowChange 时重复提交替换旧票 */
export async function submitPollBallot(id: string, input: SubmitPollBallotInput): Promise<void> {
  await http.post(`/v2/polls/${id}/ballots`, input);
}

/** 新建即草稿（Core 固定 draft + revision 0），返回 pollId */
export async function createPoll(input: CreatePollInput): Promise<string> {
  return await http.post<string, string>('/v2/polls', input);
}

export async function bindForumTopicPoll(topicId: string, pollId: string): Promise<void> {
  await http.post(`/v2/forum/topics/${topicId}/polls/${pollId}`);
}

export async function bindSpacePostPoll(postId: string, pollId: string): Promise<void> {
  await http.post(`/v2/space/posts/${postId}/polls/${pollId}`);
}

export async function publishPoll(id: string, expectedRevision: number): Promise<void> {
  await http.post(`/v2/polls/${id}/publish`, { expectedRevision });
}

export async function closePoll(id: string, expectedRevision: number): Promise<void> {
  await http.post(`/v2/polls/${id}/close`, { expectedRevision });
}

/**
 * 发帖带投票的固定三步：建草稿 → 发布 → 绑定。
 * 绑定放在最后：它最可能因授权失败，若先绑定后发布失败，会留下「他人取到 pollId 却 404」的坏态。
 * 新建草稿 revision 恒为 0，所以 publish 的 expectedRevision 直接传 0。
 */
export async function createAndBindPoll(
  input: CreatePollInput,
  bind: (pollId: string) => Promise<void>,
): Promise<string> {
  const pollId = await createPoll(input);
  await publishPoll(pollId, 0);
  await bind(pollId);
  return pollId;
}

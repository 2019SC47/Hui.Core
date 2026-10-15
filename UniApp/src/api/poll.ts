import { API_PATHS } from '@/config';
import { ApiError } from '@/api/types';
import { get, post } from '@/utils/request';

/**
 * 对齐 Core PollController（/api/v2/polls，PollDtos.cs）与论坛/空间的绑定端点。
 * 绑定端点 GET 回 Guid? pollId（未绑定 null），再取投票详情；my-ballot 未投票是空体 404。
 */

export type PollStatus = 'draft' | 'published' | 'closed' | 'cancelled';

export interface PollOption {
  id: string;
  optionNo: number;
  text: string;
  description?: string | null;
  enabled: boolean;
  sort: number;
}

export interface Poll {
  id: string;
  creatorUserId: string;
  title: string;
  description?: string | null;
  status: PollStatus;
  /** single / multiple */
  choiceMode: string;
  minChoices: number;
  maxChoices: number;
  allowChange: boolean;
  anonymousMode: string;
  resultPolicy: string;
  voterPolicy: string;
  startsAt?: string | null;
  endsAt?: string | null;
  closedAt?: string | null;
  revision: number;
  resultRevision: number;
  createdAt: string;
  updatedAt?: string | null;
  options: PollOption[];
}

export interface SubmitPollBallotInput {
  optionIds: string[];
  clientCommandId: string;
  expectedRevision?: number | null;
}

export interface CreatePollOptionInput {
  text: string;
  description?: string | null;
}

/** 对齐 Core SavePollInput：single 要求 min/max 都为 1，multiple 要求 1 ≤ min ≤ max ≤ 选项数 */
export interface CreatePollInput {
  title: string;
  description?: string | null;
  /** single / multiple */
  choiceMode: string;
  minChoices: number;
  maxChoices: number;
  allowChange: boolean;
  /** always / after_vote / after_end / admin_only */
  resultPolicy: string;
  startsAt?: string | null;
  endsAt?: string | null;
  options: CreatePollOptionInput[];
}

export interface PollBallot {
  id: string;
  pollId: string;
  status: string;
  revision: number;
  submittedAt: string;
  optionIds: string[];
  replayed: boolean;
}

export interface PollResultOption {
  id: string;
  optionNo: number;
  text: string;
  enabled: boolean;
  voteCount?: number | null;
  sort: number;
}

export interface PollResult {
  pollId: string;
  status: PollStatus;
  /** 服务端按 resultPolicy 裁决：false 时客户端只显示"结果未公布"，不算票数 */
  visible: boolean;
  resultRevision: number;
  totalBallots?: number | null;
  totalChoices?: number | null;
  options: PollResultOption[];
}

export function getPoll(id: string): Promise<Poll> {
  return get<Poll>(API_PATHS.poll.detail(id));
}

/** 未投票时 Core 返回空体 404，按"没有我的票"处理，不当失败 */
export async function getMyBallot(id: string): Promise<PollBallot | null> {
  try {
    return await get<PollBallot>(API_PATHS.poll.myBallot(id));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** 结果可见性由服务端按 resultPolicy 裁决（visible=false 时不算票数） */
export function getPollResult(id: string): Promise<PollResult> {
  return get<PollResult>(API_PATHS.poll.result(id));
}

/** 投票：single 一票、multiple 按 min/max；allowChange 时重复提交替换旧票 */
export function submitPollBallot(id: string, input: SubmitPollBallotInput): Promise<void> {
  return post<void>(API_PATHS.poll.ballots(id), { ...input });
}

/** 主题绑定的投票：Core 回 ApiResponse<Guid?>，取出的 data 就是 pollId，未绑定为 null */
export async function getForumTopicPollId(topicId: string): Promise<string | null> {
  const result = await get<string | null>(API_PATHS.forum.poll(topicId));
  return result ?? null;
}

/** 空间帖子绑定的投票：同上 */
export async function getSpacePostPollId(postId: string): Promise<string | null> {
  const result = await get<string | null>(API_PATHS.space.poll(postId));
  return result ?? null;
}

/** 新建即草稿（Core 固定 draft + revision 0），返回 pollId */
export function createPoll(input: CreatePollInput): Promise<string> {
  return post<string>(API_PATHS.poll.create, { ...input });
}

export function bindForumTopicPoll(topicId: string, pollId: string): Promise<void> {
  return post<void>(API_PATHS.forum.bindPoll(topicId, pollId));
}

export function bindSpacePostPoll(postId: string, pollId: string): Promise<void> {
  return post<void>(API_PATHS.space.bindPoll(postId, pollId));
}

export function publishPoll(id: string, expectedRevision: number): Promise<void> {
  return post<void>(API_PATHS.poll.publish(id), { expectedRevision });
}

export function closePoll(id: string, expectedRevision: number): Promise<void> {
  return post<void>(API_PATHS.poll.close(id), { expectedRevision });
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

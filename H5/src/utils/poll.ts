import type { CreatePollInput } from '@/types/poll';

/** Core 允许 100，但发布页按人手可维护的规模收敛到 10 个选项 */
export const POLL_MAX_OPTIONS = 10;
export const POLL_MIN_OPTIONS = 2;
export const POLL_TITLE_MAX_LENGTH = 300;
export const POLL_OPTION_MAX_LENGTH = 500;

/** 发布页里的投票草稿：选项先按纯文本收集，提交时才转成 Core 的 CreatePollInput */
export interface PollDraft {
  title: string;
  description: string;
  choiceMode: 'single' | 'multiple';
  minChoices: number;
  maxChoices: number;
  allowChange: boolean;
  options: string[];
}

export function createEmptyPollDraft(): PollDraft {
  return {
    title: '',
    description: '',
    choiceMode: 'single',
    minChoices: 1,
    maxChoices: 1,
    allowChange: false,
    options: ['', ''],
  };
}

/**
 * 与服务端 SavePollInput 对齐的前置校验，返回给用户看的错误文案；合法返回 null。
 * 服务端发布时还会要求至少两个可用选项，这里按同样口径卡住，避免发帖成功但投票发布失败。
 */
export function validatePollDraft(draft: PollDraft): string | null {
  const title = draft.title.trim();
  if (!title) {
    return '请填写投票标题';
  }
  if (title.length > POLL_TITLE_MAX_LENGTH) {
    return `投票标题最多 ${POLL_TITLE_MAX_LENGTH} 个字符`;
  }
  if (draft.description.trim().length > 2000) {
    return '投票说明最多 2000 个字符';
  }

  const options = draft.options.map((option) => option.trim()).filter(Boolean);
  if (options.length < POLL_MIN_OPTIONS) {
    return `投票至少需要 ${POLL_MIN_OPTIONS} 个选项`;
  }
  if (options.length > POLL_MAX_OPTIONS) {
    return `投票最多 ${POLL_MAX_OPTIONS} 个选项`;
  }
  if (options.some((option) => option.length > POLL_OPTION_MAX_LENGTH)) {
    return `单个选项最多 ${POLL_OPTION_MAX_LENGTH} 个字符`;
  }

  if (draft.choiceMode === 'multiple') {
    if (draft.minChoices < 1) {
      return '最少选择数不能小于 1';
    }
    if (draft.maxChoices < draft.minChoices) {
      return '最多选择数不能小于最少选择数';
    }
    if (draft.maxChoices > options.length) {
      return '最多选择数不能超过选项数';
    }
  }

  return null;
}

/** 单选固定 1 选 1；多选按草稿的 min/max */
export function toCreatePollInput(draft: PollDraft): CreatePollInput {  const multiple = draft.choiceMode === 'multiple';
  const options = draft.options.map((option) => option.trim()).filter(Boolean);

  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    choiceMode: draft.choiceMode,
    minChoices: multiple ? draft.minChoices : 1,
    maxChoices: multiple ? draft.maxChoices : 1,
    allowChange: draft.allowChange,
    resultPolicy: 'always',
    options: options.map((text) => ({ text })),
  };
}

/** 投票窗口的时间态：页面用定时器推进 now，避免停留期间跨过起止时间而状态不更新 */
export interface PollWindowState {
  opened: boolean;
  notStarted: boolean;
}

export function resolvePollWindow(
  poll: { status: string; startsAt?: string | null; endsAt?: string | null },
  now: number,
): PollWindowState {
  if (poll.status !== 'published') {
    return { opened: false, notStarted: false };
  }

  const startsAt = poll.startsAt ? new Date(poll.startsAt).getTime() : Number.NaN;
  const endsAt = poll.endsAt ? new Date(poll.endsAt).getTime() : Number.NaN;
  const notStarted = Number.isFinite(startsAt) && startsAt > now;
  const ended = Number.isFinite(endsAt) && endsAt < now;

  return { opened: !notStarted && !ended, notStarted };
}

/**
 * 结果未展示时的提示，与 Core PollResultPolicies 四个取值对齐。
 * 不能统一写「暂时未公布」：admin_only 是永远不给看，after_vote 是投票后就能看，
 * 两者告诉用户「暂时」都会让人一直等。
 */
export function pollResultHint(resultPolicy: string | null | undefined, hasVoted: boolean): string {
  switch (resultPolicy) {
    case 'after_vote':
      return hasVoted ? '投票结果暂不可见' : '投票后可查看结果';
    case 'after_end':
      return '结果将在投票截止后公布';
    case 'admin_only':
      return '结果仅管理员可见';
    default:
      return '结果暂时未公布';
  }
}

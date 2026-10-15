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
export function toCreatePollInput(draft: PollDraft): CreatePollInput {
  const multiple = draft.choiceMode === 'multiple';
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

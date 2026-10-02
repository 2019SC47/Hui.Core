import type { ChatMessageDto } from '@/types/chat';

/**
 * 消息引用与历史筛选的纯逻辑。数值与文案来源：
 * - 发送引用只校验「存在且同会话」，不校验被引用消息是否撤回（ChatService.cs:492-496）
 * - 历史分页 messageType 小写匹配、from/to 为 UTC 且闭区间（ChatService.cs:462-469）
 * - pageSize 上限 1000、pageIndex ≥ 1（framework/Hui.Core.Domain.Shared/Paging/PageRequest.cs）
 * - 被引用消息的发送人/类型/文本正文由 FillMessageUsersAsync 随历史分页、sync 与发送回包内联
 *   （ChatService.cs:988-996），命中不了内联字段时才退回「已加载集合内查找」，找不到给固定占位。
 */

/** 引用摘要里文本正文的截断长度：气泡上方的引用条一行放不下一整段 */
const QUOTE_TEXT_MAX = 40;

/** 被引用的非文本消息只报类型不报地址：fileUrl 是受权代理的输入，不应出现在摘要里 */
const QUOTE_TYPE_LABELS: Record<string, string> = {
  image: '图片',
  file: '文件',
  voice: '语音消息',
};

/** 筛选可选的消息类型；'' 代表不过滤，与服务端「空参数整个省略」的口径一致 */
export const messageTypeFilterOptions: { text: string; value: string }[] = [
  { text: '全部', value: '' },
  { text: '文本', value: 'text' },
  { text: '图片', value: 'image' },
  { text: '文件', value: 'file' },
  { text: '语音', value: 'voice' },
];

/** 历史分页的可选筛选条件；from / to 为 UTC ISO 串 */
export interface ChatMessageFilter {
  messageType?: string;
  from?: string;
  to?: string;
}

/** 已应用筛选的界面态：UTC 用于请求与实时判定，本地日用于回显 */
export interface AppliedFilter extends ChatMessageFilter {
  startDay?: string;
  endDay?: string;
}

export function quoteDisplayName(message: ChatMessageDto | null | undefined): string {
  return message?.senderName?.trim() || '用户';
}

/**
 * 引用入口只对可发送类型开放。服务端只校验引用目标「存在且同会话」，
 * 但撤回后正文已被清空、system 是服务端写入的提示，引用它们只会得到一句占位，不如不给入口。
 */
export function isQuotable(message: ChatMessageDto): boolean {
  return message.messageType !== 'recalled' && message.messageType !== 'system';
}

function truncateQuote(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) {
    return '消息';
  }
  return trimmed.length > QUOTE_TEXT_MAX ? `${trimmed.slice(0, QUOTE_TEXT_MAX)}…` : trimmed;
}

/**
 * 引用条的一行文案，命中 / 未命中 / 已撤回三态：
 * - 未命中（引用目标不在当前已加载消息集合）只给固定占位，不猜测发送人与内容；
 * - 被引用消息已撤回时按撤回文案显示（服务端撤回后正文已清空，senderName 仍在）；
 * - 命中时文本取截断正文，图片/文件/语音按类型文案，发送人由调用方传入以复用页面已有的昵称兜底链。
 */
export function quoteSummaryOf(target: ChatMessageDto | null | undefined, senderName = ''): string {
  if (!target) {
    return '引用了一条消息';
  }
  const name = senderName.trim() || quoteDisplayName(target);
  if (target.messageType === 'recalled') {
    return `${name}：撤回了一条消息`;
  }
  const summary = QUOTE_TYPE_LABELS[target.messageType] ?? truncateQuote(target.content ?? '');
  return `${name}：${summary}`;
}

/** 内联摘要里的非文本类型只报类型不报地址；方括号区分于引用条命中的原文文案 */
const INLINE_REPLY_TYPE_LABELS: Record<string, string> = {
  recalled: '[消息已撤回]',
  image: '[图片]',
  file: '[文件]',
  voice: '[语音]',
  system: '[系统消息]',
};

/**
 * 服务端内联的引用摘要（replySenderName / replyMessageType / replyContent / replyIsRecalled）。
 * 有值时不再要求被引用那条正好落在已加载分页里，跨页与跨会话的引用都能直接展示。
 * 缺 replyMessageType 表示服务端没给摘要（目标不在本会话或历史数据），返回空串交给本地查找兜底。
 */
export function inlineQuoteLineOf(message: ChatMessageDto): string {
  const type = message.replyMessageType;
  if (!type) {
    return '';
  }
  const summary = message.replyIsRecalled
    ? INLINE_REPLY_TYPE_LABELS.recalled
    : type === 'text'
      ? (message.replyContent ?? '').trim()
      : INLINE_REPLY_TYPE_LABELS[type] ?? '';
  if (!summary) {
    return '';
  }
  const sender = (message.replySenderName ?? '').trim();
  return sender ? `${sender}：${summary}` : summary;
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;function dayParts(day: string): [number, number, number] | null {
  if (!DAY_PATTERN.test(day)) {
    return null;
  }
  const [year, month, date] = day.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(date)) {
    return null;
  }
  if (month < 1 || month > 12 || date < 1 || date > 31) {
    return null;
  }
  const probe = new Date(year, month - 1, date);
  // 非法日期（如 2 月 31 日）会被 Date 顺延到别的月份，回读校验拦掉
  if (probe.getMonth() !== month - 1 || probe.getDate() !== date) {
    return null;
  }
  return [year, month, date];
}

/**
 * 起止本地日（YYYY-MM-DD）→ 服务端 UTC ISO 区间。
 * 单日按整天覆盖：起点取本地 00:00:00.000，终点取本地 23:59:59.999 再转 UTC；
 * 只填一边就只出一边；起止倒置自动交换，非法或空白忽略。
 */
export function toUtcRange(startDay?: string, endDay?: string): { from?: string; to?: string } {
  let start = startDay ?? '';
  let end = endDay ?? '';
  if (start && end && start > end) {
    [start, end] = [end, start];
  }
  const result: { from?: string; to?: string } = {};
  const startParts = start ? dayParts(start) : null;
  if (startParts) {
    result.from = new Date(startParts[0], startParts[1] - 1, startParts[2], 0, 0, 0, 0).toISOString();
  }
  const endParts = end ? dayParts(end) : null;
  if (endParts) {
    result.to = new Date(endParts[0], endParts[1] - 1, endParts[2], 23, 59, 59, 999).toISOString();
  }
  return result;
}

/** 与 toUtcRange 同款交换规则的本地日回显：界面显示的起止必须与实际提交的区间一致 */
export function normalizeDayRange(
  startDay?: string,
  endDay?: string,
): { startDay: string; endDay: string } {
  const start = startDay && DAY_PATTERN.test(startDay) ? startDay : '';
  const end = endDay && DAY_PATTERN.test(endDay) ? endDay : '';
  if (start && end && start > end) {
    return { startDay: end, endDay: start };
  }
  return { startDay: start, endDay: end };
}

/**
 * 组装历史分页 query：空筛选整个省略，messageType 统一小写，
 * pageIndex 夹到 ≥1、pageSize 夹到 1-1000（服务端 PageRequest 的 Range 就是这条边界）。
 */
export function buildMessageQuery(
  input: { pageIndex: number; pageSize?: number } & ChatMessageFilter,
): Record<string, string | number> {
  const pageIndex = Math.max(1, Math.floor(input.pageIndex || 1));
  const pageSize = Math.min(1000, Math.max(1, Math.floor(input.pageSize ?? 20)));
  const params: Record<string, string | number> = { pageIndex, pageSize };
  const type = (input.messageType ?? '').trim().toLowerCase();
  if (type) {
    params.messageType = type;
  }
  if (input.from) {
    params.from = input.from;
  }
  if (input.to) {
    params.to = input.to;
  }
  return params;
}

/**
 * 实时消息是否符合当前筛选：类型不符或消息时间落在 UTC 区间外都不入列。
 * 时间比较用服务端同款口径（≥from、≤to），推送与分页列表因此不会给出两套答案。
 */
export function matchesMessageFilter(message: ChatMessageDto, filter: ChatMessageFilter): boolean {
  const type = (filter.messageType ?? '').trim().toLowerCase();
  if (type && message.messageType !== type) {
    return false;
  }
  const time = new Date(message.createdAt).getTime();
  if (filter.from && time < new Date(filter.from).getTime()) {
    return false;
  }
  if (filter.to && time > new Date(filter.to).getTime()) {
    return false;
  }
  return true;
}

/** 生效筛选的可见文案：类型 + 本地日范围，单边只显示一边；界面按消息时间口径标注 */
export function filterSummaryOf(filter: AppliedFilter): string {
  const parts: string[] = [];
  const option = messageTypeFilterOptions.find((item) => item.value === (filter.messageType ?? ''));
  if (option && option.value) {
    parts.push(option.text);
  }
  if (filter.startDay && filter.endDay) {
    parts.push(`${filter.startDay} 至 ${filter.endDay}`);
  } else if (filter.startDay) {
    parts.push(`${filter.startDay} 起`);
  } else if (filter.endDay) {
    parts.push(`${filter.endDay} 止`);
  }
  return parts.join(' · ');
}

/** 是否存在生效筛选；空类型 + 空区间等同于全部消息 */
export function isFilterActive(filter: ChatMessageFilter | null | undefined): boolean {
  if (!filter) {
    return false;
  }
  return !!(
    (filter.messageType ?? '').trim()
    || (filter.from ?? '').trim()
    || (filter.to ?? '').trim()
  );
}
